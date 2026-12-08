import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { requireSupabase, supabase } from '../lib/supabase';

export interface Transaction {
  id: string;
  userId: string;
  propertyId?: string;
  reference: string;
  amount: {
    usd: number;
    ngn: number;
  };
  status: 'pending' | 'completed' | 'failed';
  createdAt: string;
}

interface CheckoutSession {
  reference: string;
  paymentId: string;
  amountKobo: number;
}

interface TransactionRow {
  id: string;
  user_id: string | null;
  property_id: string | null;
  paystack_reference: string;
  amount_usd: number;
  amount_ngn: number;
  status: Transaction['status'];
  created_at: string;
}

interface PaymentRow {
  id: string;
  user_id: string | null;
  property_id: string | null;
  reference: string;
  amount: number;
  status: Transaction['status'];
  created_at: string;
}

interface PaymentContextType {
  processPayment: (propertyId: string) => Promise<CheckoutSession>;
  verifyPayment: (reference: string) => Promise<Transaction['status']>;
  getTransactionHistory: (userId: string) => Transaction[];
  getAllTransactions: () => Transaction[];
  getTransaction: (id: string) => Transaction | undefined;
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

function mapTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    userId: row.user_id || '',
    propertyId: row.property_id || undefined,
    reference: row.paystack_reference,
    amount: {
      usd: Number(row.amount_usd),
      ngn: Number(row.amount_ngn),
    },
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapPayment(row: PaymentRow): Transaction {
  return {
    id: row.id,
    userId: row.user_id || '',
    propertyId: row.property_id || undefined,
    reference: row.reference,
    amount: {
      usd: 0,
      ngn: Number(row.amount),
    },
    status: row.status,
    createdAt: row.created_at,
  };
}

export const usePayment = () => {
  const context = useContext(PaymentContext);
  if (!context) throw new Error('usePayment must be used within a PaymentProvider');
  return context;
};

export const PaymentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const userId = user?.id;

  const loadTransactions = useCallback(async () => {
    if (!supabase || !userId) {
      setTransactions([]);
      return;
    }

    const client = requireSupabase();
    const [legacyResult, paymentsResult] = await Promise.all([
      client
        .from('transactions')
        .select('id,user_id,property_id,paystack_reference,amount_usd,amount_ngn,status,created_at')
        .order('created_at', { ascending: false }),
      client
        .from('payments')
        .select('id,user_id,property_id,reference,amount,status,created_at')
        .order('created_at', { ascending: false }),
    ]);

    if (legacyResult.error) console.error('Could not load legacy transaction history', legacyResult.error.message);
    if (paymentsResult.error) console.error('Could not load payment history', paymentsResult.error.message);
    if (legacyResult.error && paymentsResult.error) {
      setTransactions([]);
      return;
    }

    setTransactions([
      ...(legacyResult.data || []).map((row) => mapTransaction(row as TransactionRow)),
      ...(paymentsResult.data || []).map((row) => mapPayment(row as PaymentRow)),
    ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)));
  }, [userId]);

  useEffect(() => {
    void loadTransactions();
    if (!supabase || !userId) return undefined;

    const channel = supabase
      .channel(`payments-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'payments',
        filter: `user_id=eq.${userId}`,
      }, () => {
        void loadTransactions();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') console.error('Live payment updates could not be subscribed to.');
      });

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [loadTransactions, userId]);

  const processPayment = useCallback(async (propertyId: string): Promise<CheckoutSession> => {
    const { data, error } = await requireSupabase()
      .functions
      .invoke<CheckoutSession>('create-paystack-checkout', { body: { propertyId } });
    if (error) throw new Error(`Could not start Paystack checkout: ${error.message}`);
    if (!data?.reference || !data.paymentId || !Number.isSafeInteger(data.amountKobo) || data.amountKobo <= 0) {
      throw new Error('The payment service returned an invalid checkout response.');
    }
    return data;
  }, []);

  const verifyPayment = useCallback(async (reference: string): Promise<Transaction['status']> => {
    const { data, error } = await requireSupabase()
      .functions
      .invoke<{ status: Transaction['status'] }>('verify-paystack-payment', { body: { reference } });
    if (error) throw new Error(`Could not verify the payment: ${error.message}`);
    if (!data || !['pending', 'completed', 'failed'].includes(data.status)) {
      throw new Error('The payment service returned an invalid verification response.');
    }
    await loadTransactions();
    return data.status;
  }, [loadTransactions]);

  return (
    <PaymentContext.Provider value={{
      processPayment,
      verifyPayment,
      getTransactionHistory: (userId) => transactions.filter((transaction) => transaction.userId === userId),
      getAllTransactions: () => transactions,
      getTransaction: (id) => transactions.find((transaction) => transaction.id === id || transaction.reference === id),
    }}>
      {children}
    </PaymentContext.Provider>
  );
};
