import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse, requiredEnv } from '../_shared/http.ts';

function toHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);

  try {
    const secret = requiredEnv('PAYSTACK_SECRET_KEY');
    const signature = request.headers.get('x-paystack-signature');
    if (!signature) return jsonResponse({ error: 'Missing Paystack signature.' }, 401);

    const rawBody = await request.text();
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-512' },
      false,
      ['sign'],
    );
    const expectedSignature = toHex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)));
    if (signature.length !== expectedSignature.length) {
      return jsonResponse({ error: 'Invalid Paystack signature.' }, 401);
    }
    const signatureBytes = new TextEncoder().encode(signature);
    const expectedBytes = new TextEncoder().encode(expectedSignature);
    let signatureDifference = 0;
    for (let index = 0; index < signatureBytes.length; index += 1) {
      signatureDifference |= signatureBytes[index] ^ expectedBytes[index];
    }
    if (signatureDifference !== 0) return jsonResponse({ error: 'Invalid Paystack signature.' }, 401);

    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: { reference?: string; status?: string; amount?: number; currency?: string };
    };
    if (!['charge.success', 'charge.failed'].includes(event.event || '') || !event.data?.reference) {
      return jsonResponse({ received: true });
    }

    const admin = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const { data: transaction, error: transactionError } = await admin
      .from('payments')
      .select('id,amount,status')
      .eq('reference', event.data.reference)
      .single();
    if (transactionError || !transaction) {
      console.error('Paystack webhook referenced an unknown transaction', event.data.reference);
      return jsonResponse({ error: 'Transaction not found.' }, 404);
    }

    const amountIsCorrect = event.data.amount === Number(transaction.amount) * 100;
    const currencyIsCorrect = event.data.currency === 'NGN';
    const status = event.event === 'charge.success'
      && event.data.status === 'success'
      && amountIsCorrect
      && currencyIsCorrect
      ? 'completed'
      : 'failed';
    if (transaction.status !== 'completed') {
      const { error } = await admin.from('payments').update({ status }).eq('id', transaction.id);
      if (error) return jsonResponse({ error: 'Could not update the transaction.' }, 500);
    }
    return jsonResponse({ received: true });
  } catch (error) {
    console.error('Paystack webhook processing failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Webhook processing failed.' }, 500);
  }
});
