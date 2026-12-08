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

    const { data: actor } = await admin.from('profiles').select('role,account_status').eq('id', authData.user.id).single();
    if (actor?.role !== 'admin' || actor.account_status !== 'active') {
      return jsonResponse({ error: 'Active administrator access is required.' }, 403);
    }

    const body = await request.json() as { email?: unknown; name?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: 'Enter a valid email address.' }, 400);
    }

    const frontendUrl = requiredEnv('FRONTEND_URL');
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { name },
      redirectTo: `${frontendUrl}/reset-password`,
    });
    if (error || !data.user) return jsonResponse({ error: error?.message || 'Admin invitation failed.' }, 502);

    const { error: roleError } = await admin
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', data.user.id);
    if (roleError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return jsonResponse({ error: 'Could not assign administrator access to the invited account.' }, 500);
    }

    return jsonResponse({ invited: true });
  } catch (error) {
    console.error('Admin invitation failed', error);
    return jsonResponse({ error: error instanceof Error ? error.message : 'Admin invitation failed.' }, 500);
  }
});
