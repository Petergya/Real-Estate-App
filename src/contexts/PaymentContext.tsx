import React, { createContext, useContext } from 'react';

export interface Transaction {
  id: string;
  amount: {
    usd: number;
    ngn: number;
  };
  status: 'pending' | 'completed' | 'failed';
}

interface CheckoutSession {
  authorizationUrl: string;
  reference: string;
  transactionId: string;
}

interface PaymentContextType {
  processPayment: (propertyId: string) => Promise<CheckoutSession>;
  verifyPayment: (reference: string) => Promise<'pending' | 'completed' | 'failed'>;
  getTransactionHistory: (userId: string) => Transaction[];
  getAllTransactions: () => Transaction[];
  getTransaction: (id: string) => Transaction | undefined;
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);
const paymentUnavailable = async (): Promise<never> => {
  throw new Error('Payments are disabled in this demo.');
};

export const usePayment = () => {
  const context = useContext(PaymentContext);
  if (!context) throw new Error('usePayment must be used within a PaymentProvider');
  return context;
};

export const PaymentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PaymentContext.Provider value={{
    processPayment: paymentUnavailable,
    verifyPayment: paymentUnavailable,
    getTransactionHistory: () => [],
    getAllTransactions: () => [],
    getTransaction: () => undefined,
  }}>
    {children}
  </PaymentContext.Provider>
);
