import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle, CreditCard, Loader2, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { usePayment } from '../contexts/PaymentContext';
import { supabase } from '../lib/supabase';

type PaymentStatus = 'idle' | 'verifying' | 'pending' | 'completed' | 'failed' | 'error';

interface PaystackInlineOptions {
  key: string;
  email: string;
  amount: number;
  ref: string;
  currency: 'NGN';
  callback: () => void;
  onClose: () => void;
}

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: PaystackInlineOptions) => { openIframe: () => void };
    };
  }
}

const Payment: React.FC = () => {
  const { propertyId = '' } = useParams<{ propertyId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const reference = searchParams.get('reference');
  const { getProperty, isLoading } = useProperty();
  const { processPayment, verifyPayment } = usePayment();
  const property = getProperty(propertyId);
  const [status, setStatus] = useState<PaymentStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPaystackReady, setIsPaystackReady] = useState(Boolean(window.PaystackPop));
  const paystackPublicKey = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY?.trim() || '';

  useEffect(() => {
    if (!paystackPublicKey) return undefined;
    if (window.PaystackPop) {
      setIsPaystackReady(true);
      return undefined;
    }

    let active = true;
    let script = document.querySelector<HTMLScriptElement>('#paystack-inline-script');
    const shouldAppend = !script;
    if (!script) {
      script = document.createElement('script');
      script.id = 'paystack-inline-script';
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.async = true;
    }

    const handleLoad = () => {
      if (!active) return;
      if (window.PaystackPop) setIsPaystackReady(true);
      else setErrorMessage('Paystack Inline could not be loaded. Check your connection and try again.');
    };
    const handleError = () => {
      if (active) setErrorMessage('Paystack Inline could not be loaded. Check your connection and try again.');
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);
    if (shouldAppend) document.head.appendChild(script);
    if (window.PaystackPop) handleLoad();

    return () => {
      active = false;
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
    };
  }, [paystackPublicKey]);

  useEffect(() => {
    if (!reference || !supabase) return;
    let active = true;
    setStatus('verifying');
    verifyPayment(reference).then((result) => {
      if (active) setStatus(result);
    }).catch((error: unknown) => {
      if (active) {
        setStatus('error');
        setErrorMessage(error instanceof Error ? error.message : 'Payment verification failed.');
      }
    });
    return () => {
      active = false;
    };
  }, [reference, verifyPayment]);

  const handlePayment = async () => {
    if (!paystackPublicKey || !window.PaystackPop || !user?.email) {
      setErrorMessage('Paystack is not ready. Check the public key and your account email, then try again.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const session = await processPayment(propertyId);
      const checkout = window.PaystackPop.setup({
        key: paystackPublicKey,
        email: user.email,
        amount: session.amountKobo,
        ref: session.reference,
        currency: 'NGN',
        callback: () => {
          navigate(`/payment/result?reference=${encodeURIComponent(session.reference)}`);
        },
        onClose: () => {
          setIsSubmitting(false);
          navigate(`/payment/result?reference=${encodeURIComponent(session.reference)}`);
        },
      });
      checkout.openIframe();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not start payment.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light py-12">
      <div className="mx-auto max-w-xl rounded-xl bg-white p-8 shadow-sm">
        <h1 className="mb-3 text-2xl font-bold text-ink">Secure booking / deposit payment</h1>
        {isLoading ? (
          <div className="flex items-center gap-2 text-gray-600">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading property details...
          </div>
        ) : !property ? (
          <>
            <p className="mb-6 text-gray-600">This property could not be found.</p>
            <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
              Browse Properties
            </Link>
          </>
        ) : (
          <>
            <p className="mb-5 text-gray-600">{property.title}</p>
            {property.paymentAmountNgn ? (
              <div className="mb-6 rounded-lg border border-gray-200 bg-light p-4">
                <div className="text-sm text-gray-600">Exact amount due</div>
                <div className="mt-1 text-2xl font-bold text-ink">₦{property.paymentAmountNgn.toLocaleString()}</div>
                <p className="mt-2 text-sm text-gray-600">
                  This booking / deposit amount was set by the property owner and will be charged in NGN.
                </p>
              </div>
            ) : (
              <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                The owner has not configured a booking or deposit amount for this listing. No payment can be started.
              </p>
            )}

            {status !== 'idle' && (
              <div className={`mb-6 flex items-start gap-3 rounded-lg p-4 text-sm ${
                status === 'completed' ? 'bg-green-50 text-green-800'
                  : status === 'failed' || status === 'error' ? 'bg-red-50 text-red-800'
                    : 'bg-amber-50 text-amber-900'
              }`}>
                {status === 'completed' ? <CheckCircle className="h-5 w-5 shrink-0" />
                  : status === 'failed' || status === 'error' ? <XCircle className="h-5 w-5 shrink-0" />
                    : <Loader2 className="h-5 w-5 shrink-0 animate-spin" />}
                <div>
                  <p className="font-semibold">
                    {status === 'verifying' ? 'Verifying payment...'
                      : status === 'completed' ? 'Payment confirmed'
                        : status === 'pending' ? 'Payment is still pending'
                          : status === 'failed' ? 'Payment was not completed'
                            : 'Payment verification failed'}
                  </p>
                  {errorMessage && <p className="mt-1">{errorMessage}</p>}
                </div>
              </div>
            )}

            {!supabase && (
              <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Payments are unavailable until the payment service is configured.
              </p>
            )}
            {supabase && !paystackPublicKey && (
              <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Add VITE_PAYSTACK_PUBLIC_KEY to .env.local to enable Paystack Inline checkout.
              </p>
            )}
            {errorMessage && status === 'idle' && (
              <p role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {errorMessage}
              </p>
            )}

            {status !== 'completed' && (
              <button
                type="button"
                onClick={handlePayment}
                disabled={!supabase || !paystackPublicKey || !isPaystackReady || !user?.email || !property.paymentAmountNgn || isSubmitting || status === 'verifying'}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-navy px-5 py-3 font-medium text-white transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <CreditCard className="h-5 w-5" />}
                {isSubmitting ? 'Opening secure checkout...' : 'Pay securely with Paystack'}
              </button>
            )}
            {status === 'completed' && (
              <Link to={`/property/${property.id}`} className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
                Return to property
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Payment;
