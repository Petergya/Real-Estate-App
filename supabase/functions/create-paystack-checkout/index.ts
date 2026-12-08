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
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ error: 'Invalid or expired session.' }, 401);
    if (!authData.user.email || !authData.user.email_confirmed_at) {
      return jsonResponse({ error: 'Verify your email address before starting checkout.' }, 403);
    }
    const { data: profile } = await admin
      .from('profiles')
      .select('account_status')
      .eq('id', authData.user.id)
      .single();
    if (profile?.account_status !== 'active') return jsonResponse({ error: 'This account is not active.' }, 403);

    const body = await request.json() as { propertyId?: unknown };
    if (typeof body.propertyId !== 'string' || !body.propertyId.trim()) {
      return jsonResponse({ error: 'A property ID is required.' }, 400);
    }

    const { data: property, error: propertyError } = await admin
      .from('properties')
      .select('id,title,payment_amount_ngn,created_by,availability_status,approval_status')
      .eq('id', body.propertyId)
      .single();
    if (propertyError || !property) return jsonResponse({ error: 'Property not found.' }, 404);
    if (property.availability_status !== 'available') {
      return jsonResponse({ error: 'This property is no longer available.' }, 409);
    }
    if (property.approval_status !== 'approved') {
      return jsonResponse({ error: 'This listing has not been approved for public booking.' }, 409);
    }
    if (property.created_by === authData.user.id) {
      return jsonResponse({ error: 'You cannot make a payment for your own listing.' }, 400);
    }

    const amountNgn = Number(property.payment_amount_ngn);
    const amountKobo = Math.round(amountNgn * 100);
    if (!Number.isSafeInteger(amountNgn) || amountNgn <= 0 || !Number.isSafeInteger(amountKobo)) {
      return jsonResponse({ error: 'This listing has no valid booking or deposit amount configured.' }, 400);
    }

    const reference = `HABIXA_${crypto.randomUUID().replaceAll('-', '')}`;
    const { data: transaction, error: transactionError } = await admin
      .from('payments')
      .insert({
        property_id: property.id,
        user_id: authData.user.id,
        amount: amountNgn,
        currency: 'NGN',
        status: 'pending',
        reference,
      })
      .select('id')
      .single();
    if (transactionError || !transaction) {
      return jsonResponse({ error: 'Could not create the payment record.' }, 500);
    }

    return jsonResponse({
      reference,
      paymentId: transaction.id,
      amountKobo,
    });
  } catch (error) {
    console.error('Paystack payment preparation failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Payment preparation failed.' }, 500);
  }
});
