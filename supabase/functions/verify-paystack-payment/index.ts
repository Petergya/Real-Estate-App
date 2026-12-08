import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, getBearerToken, jsonResponse, requiredEnv } from '../_shared/http.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);

  try {
    const token = getBearerToken(request);
    if (!token) return jsonResponse({ error: 'Authentication is required.' }, 401);

    const supabaseUrl = requiredEnv('SUPABASE_URL');
    const serviceKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
    const paystackSecret = requiredEnv('PAYSTACK_SECRET_KEY');
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ error: 'Invalid or expired session.' }, 401);

    const body = await request.json() as { reference?: unknown };
    if (typeof body.reference !== 'string' || !body.reference.trim()) {
      return jsonResponse({ error: 'A payment reference is required.' }, 400);
    }
    const reference = body.reference.trim();

    const { data: transaction, error: transactionError } = await admin
      .from('payments')
      .select('id,user_id,amount,status')
      .eq('reference', reference)
      .single();
    if (transactionError || !transaction) return jsonResponse({ error: 'Payment record not found.' }, 404);

    const { data: profile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .single();
    if (transaction.user_id !== authData.user.id && profile?.role !== 'admin') {
      return jsonResponse({ error: 'You are not allowed to verify this payment.' }, 403);
    }

    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${paystackSecret}` },
    });
    const result = await response.json() as {
      status?: boolean;
      message?: string;
      data?: { status?: string; amount?: number; currency?: string };
    };
    if (!response.ok || !result.status || !result.data) {
      return jsonResponse({ error: result.message || 'Paystack could not verify the payment.' }, 502);
    }

    let status: 'pending' | 'completed' | 'failed';
    if (result.data.status === 'success') {
      const expectedKobo = Number(transaction.amount) * 100;
      status = result.data.amount === expectedKobo && result.data.currency === 'NGN' ? 'completed' : 'failed';
    } else if (result.data.status === 'pending' || result.data.status === 'ongoing') {
      status = 'pending';
    } else {
      status = 'failed';
    }

    if (transaction.status !== 'completed' || status === 'completed') {
      const { error } = await admin.from('payments').update({ status }).eq('id', transaction.id);
      if (error) return jsonResponse({ error: 'Payment was verified but the transaction record could not be updated.' }, 500);
    } else {
      status = transaction.status;
    }

    return jsonResponse({ status });
  } catch (error) {
    console.error('Paystack payment verification failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Payment verification failed.' }, 500);
  }
});
