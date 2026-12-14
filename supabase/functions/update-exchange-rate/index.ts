import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { jsonResponse, requiredEnv } from '../_shared/http.ts';

const PROVIDER_URL = 'https://api.example.com/v1/latest?base=USD&symbols=NGN';
const PROVIDER_SOURCE = 'example-rate-provider';
const MAX_RATE_CHANGE = 0.05;
const RATE_RETENTION_DAYS = 30;

function failureResponse(message: string, status: number) {
  console.error(`[update-exchange-rate] ${message}`);
  return jsonResponse({ error: message }, status);
}

function hasMatchingSecret(provided: string, expected: string) {
  if (provided.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < provided.length; index += 1) {
    difference |= provided.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return failureResponse('Method not allowed.', 405);

  try {
    const cronSecret = requiredEnv('CRON_SECRET');
    const suppliedSecret = request.headers.get('x-cron-secret') || '';
    if (!hasMatchingSecret(suppliedSecret, cronSecret)) {
      return failureResponse('Invalid cron secret.', 401);
    }

    const apiKey = requiredEnv('EXCHANGE_RATE_API_KEY');
    const supabase = createClient(
      requiredEnv('SUPABASE_URL'),
      requiredEnv('SUPABASE_SERVICE_ROLE_KEY'),
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const response = await fetch(PROVIDER_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const message = response.status === 429
        ? 'Rate provider API limit reached; keeping the last good rate.'
        : `Rate provider returned HTTP ${response.status}; keeping the last good rate.`;
      return failureResponse(message, 502);
    }

    const payload = await response.json() as { rates?: { NGN?: unknown } } | null;
    const rawRate = payload?.rates?.NGN;
    const rate = typeof rawRate === 'number'
      ? rawRate
      : typeof rawRate === 'string' && rawRate.trim() !== ''
        ? Number(rawRate)
        : Number.NaN;
    if (!Number.isFinite(rate) || rate <= 0) {
      return failureResponse('Rate provider returned an invalid USD/NGN rate; keeping the last good rate.', 502);
    }

    const { data: previousRateRow, error: previousRateError } = await supabase
      .from('exchange_rates')
      .select('rate')
      .eq('base_currency', 'USD')
      .eq('target_currency', 'NGN')
      .order('fetched_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (previousRateError) throw previousRateError;

    if (previousRateRow) {
      const previousRate = Number(previousRateRow.rate);
      if (!Number.isFinite(previousRate) || previousRate <= 0) {
        return failureResponse('Stored USD/NGN rate is invalid; keeping the last good rate.', 500);
      }
      if (Math.abs(rate - previousRate) / previousRate > MAX_RATE_CHANGE) {
        return failureResponse('Rate change exceeds 5%; keeping the last good rate.', 422);
      }
    }

    const fetchedAt = new Date().toISOString();
    const { error: insertError } = await supabase
      .from('exchange_rates')
      .insert({
        base_currency: 'USD',
        target_currency: 'NGN',
        rate,
        source: PROVIDER_SOURCE,
        fetched_at: fetchedAt,
      });
    if (insertError) throw insertError;

    const retentionCutoff = new Date(
      Date.now() - RATE_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { error: cleanupError } = await supabase
      .from('exchange_rates')
      .delete()
      .lt('fetched_at', retentionCutoff);
    if (cleanupError) {
      console.error('[update-exchange-rate] New rate saved, but old-rate cleanup failed.', cleanupError);
      return jsonResponse({ error: 'Rate saved, but old-rate cleanup failed.' }, 500);
    }

    return jsonResponse({ ok: true, base_currency: 'USD', target_currency: 'NGN', rate, source: PROVIDER_SOURCE, fetched_at: fetchedAt });
  } catch (error) {
    console.error('[update-exchange-rate] Rate update failed; keeping the last good rate.', error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : 'Rate update failed; keeping the last good rate.' },
      500,
    );
  }
});
