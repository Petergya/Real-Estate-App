import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, Clock3, CreditCard, Loader2, XCircle } from 'lucide-react';
import { usePayment } from '../contexts/PaymentContext';

type ResultStatus = 'verifying' | 'pending' | 'completed' | 'failed' | 'error';

const PaymentResult: React.FC = () => {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get('reference')?.trim() || '';
  const { verifyPayment } = usePayment();
  const [status, setStatus] = useState<ResultStatus>('verifying');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (!reference) {
      setStatus('failed');
      setErrorMessage('No payment reference was provided.');
      return () => {
        active = false;
      };
    }

    setStatus('verifying');
    setErrorMessage('');
    void verifyPayment(reference).then((verifiedStatus) => {
      if (active) setStatus(verifiedStatus);
    }).catch((error: unknown) => {
      if (active) {
        setStatus('error');
        setErrorMessage(error instanceof Error ? error.message : 'The payment could not be verified.');
      }
    });

    return () => {
      active = false;
    };
  }, [reference, verifyPayment]);

  const retryVerification = async () => {
    if (!reference) return;
    setStatus('verifying');
    setErrorMessage('');
    try {
      setStatus(await verifyPayment(reference));
    } catch (error) {
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'The payment could not be verified.');
    }
  };

  const isPositive = status === 'completed';
  const isFailed = status === 'failed' || status === 'error';

  return (
    <section className="min-h-[65vh] bg-light px-4 py-16">
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-center shadow-sm">
        {status === 'verifying' ? (
          <Loader2 className="mx-auto mb-5 h-12 w-12 animate-spin text-gold" />
        ) : isPositive ? (
          <CheckCircle className="mx-auto mb-5 h-12 w-12 text-green-600" />
        ) : isFailed ? (
          <XCircle className="mx-auto mb-5 h-12 w-12 text-red-600" />
        ) : (
          <Clock3 className="mx-auto mb-5 h-12 w-12 text-amber-600" />
        )}

        <h1 className="text-2xl font-bold text-ink">
          {status === 'verifying' ? 'Verifying your payment'
            : status === 'completed' ? 'Payment successful'
              : status === 'pending' ? 'Payment is still processing'
                : status === 'failed' ? 'Payment failed'
                  : 'Payment verification unavailable'}
        </h1>
        <p className="mt-3 text-gray-600">
          {status === 'verifying' ? 'We are confirming the transaction directly with Paystack.'
            : status === 'completed' ? 'Paystack confirmed your Naira payment.'
              : status === 'pending' ? 'Paystack has not confirmed the payment yet. Check your history again shortly.'
                : 'No payment will be marked successful unless the server verifies it with Paystack.'}
        </p>
        {reference && (
          <p className="mt-4 break-all text-sm text-gray-500">Reference: {reference}</p>
        )}
        {errorMessage && <p role="alert" className="mt-4 text-sm text-red-700">{errorMessage}</p>}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {(status === 'error' || status === 'pending') && (
            <button
              type="button"
              onClick={retryVerification}
              className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 font-medium text-white hover:bg-secondary"
            >
              <CreditCard className="h-4 w-4" />
              Verify again
            </button>
          )}
          <Link to="/dashboard?tab=transactions" className="inline-flex items-center rounded-lg border border-gray-300 px-5 py-3 font-medium text-ink hover:bg-gray-50">
            Payment history
          </Link>
          <Link to="/properties" className="inline-flex items-center rounded-lg border border-gray-300 px-5 py-3 font-medium text-ink hover:bg-gray-50">
            Browse properties
          </Link>
        </div>
      </div>
    </section>
  );
};

export default PaymentResult;
