import { useEffect, useState } from 'react';
import { requireSupabase } from '../lib/supabase';
import {
  EXCHANGE_RATE_REFRESH_INTERVAL_MS,
  FALLBACK_USD_TO_NGN_RATE,
} from '../lib/exchangeRate';

interface ExchangeRateState {
  rate: number;
  fetchedAt: string | null;
  available: boolean;
  isLoading: boolean;
}

export function useExchangeRate(): ExchangeRateState {
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateState>({
    rate: FALLBACK_USD_TO_NGN_RATE,
    fetchedAt: null,
    available: false,
    isLoading: true,
  });

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    const fetchLatestRate = async () => {
      if (requestInFlight) return;
      requestInFlight = true;

      try {
        const { data, error } = await requireSupabase()
          .from('exchange_rates')
          .select('rate,fetched_at')
          .eq('base_currency', 'USD')
          .eq('target_currency', 'NGN')
          .order('fetched_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;

        if (!data) {
          if (active) {
            setExchangeRate({
              rate: FALLBACK_USD_TO_NGN_RATE,
              fetchedAt: null,
              available: false,
              isLoading: false,
            });
          }
          return;
        }

        const rate = Number(data.rate);
        const fetchedAt = data.fetched_at;
        if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(Date.parse(fetchedAt))) {
          throw new Error('Supabase returned an invalid USD/NGN exchange rate.');
        }

        if (active) setExchangeRate({ rate, fetchedAt, available: true, isLoading: false });
      } catch (error) {
        console.error('Failed to fetch the latest USD/NGN exchange rate.', error);
      } finally {
        requestInFlight = false;
        if (active) {
          setExchangeRate((previous) => previous.isLoading
            ? { ...previous, isLoading: false }
            : previous);
        }
      }
    };

    void fetchLatestRate();
    const intervalId = window.setInterval(
      () => void fetchLatestRate(),
      EXCHANGE_RATE_REFRESH_INTERVAL_MS,
    );

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return exchangeRate;
}
