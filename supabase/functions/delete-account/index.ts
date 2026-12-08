import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, getBearerToken, jsonResponse, requiredEnv } from '../_shared/http.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);

  try {
    const token = getBearerToken(request);
    if (!token) return jsonResponse({ error: 'Authentication is required.' }, 401);
    const admin = createClient(requiredEnv('SUPABASE_URL'), requiredEnv('SUPABASE_SERVICE_ROLE_KEY'));
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ error: 'Invalid or expired session.' }, 401);

    const body = await request.json() as { userId?: unknown };
    if (typeof body.userId !== 'string') return jsonResponse({ error: 'A user ID is required.' }, 400);
    const { data: actor } = await admin.from('profiles').select('role,account_status').eq('id', authData.user.id).single();
    if (body.userId !== authData.user.id && (actor?.role !== 'admin' || actor.account_status !== 'active')) {
      return jsonResponse({ error: 'You are not allowed to delete this account.' }, 403);
    }

    const { data: target } = await admin.from('profiles').select('role,account_status').eq('id', body.userId).single();
    if (!target) return jsonResponse({ error: 'Account not found.' }, 404);
    if (target.role === 'admin' && target.account_status === 'active') {
      const { count, error } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
        .eq('account_status', 'active');
      if (error) return jsonResponse({ error: 'Could not verify administrator accounts.' }, 500);
      if ((count || 0) <= 1) return jsonResponse({ error: 'The last administrator account cannot be deleted.' }, 409);
    }

    const { error } = await admin.auth.admin.deleteUser(body.userId);
    if (error) return jsonResponse({ error: error.message }, 500);
    return jsonResponse({ deleted: true });
  } catch (error) {
    console.error('Account deletion failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Account deletion failed.' }, 500);
  }
});
