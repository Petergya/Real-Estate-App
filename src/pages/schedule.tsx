import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { requireSupabase, supabase } from '../lib/supabase';

interface ScheduleLocationState {
  propertyId?: string;
  propertyTitle?: string;
}

const ScheduleViewing: React.FC = () => {
  const { user } = useAuth();
  const { getProperty, isLoading } = useProperty();
  const location = useLocation();
  const state = location.state as ScheduleLocationState | null;
  const propertyId = state?.propertyId || '';
  const property = getProperty(propertyId);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !property || !date || !time) return;
    if (property.owner.id === user.id) {
      setErrorMessage('You cannot request a viewing for your own listing.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const { error } = await requireSupabase().from('viewing_requests').insert({
        property_id: property.id,
        buyer_id: user.id,
        owner_id: property.owner.id,
        requested_at: new Date(`${date}T${time}`).toISOString(),
        note: note.trim(),
      });
      if (error) setErrorMessage(`Could not submit the viewing request: ${error.message}`);
      else setSubmitted(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not submit the viewing request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!supabase) {
    return (
      <div className="min-h-screen bg-light p-4">
        <div className="mx-auto mt-12 max-w-xl rounded-lg bg-white p-8 text-center shadow-md">
          <Calendar className="mx-auto mb-4 h-12 w-12 text-gray-300" />
          <h1 className="mb-3 text-2xl font-bold text-ink">Viewing requests need a connected account service</h1>
          <p className="mb-6 text-gray-600">Viewing requests are unavailable until the account and database services are configured.</p>
          <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
            Browse Properties
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return <div className="min-h-screen bg-light p-8 text-center text-gray-600">Loading property details...</div>;
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-light p-4">
        <div className="mx-auto mt-12 max-w-xl rounded-lg bg-white p-8 text-center shadow-md">
          <h1 className="mb-3 text-2xl font-bold text-ink">Select a property first</h1>
          <p className="mb-6 text-gray-600">Open a property listing and choose Schedule Viewing to request a visit.</p>
          <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
            Browse Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-light px-4 py-12">
      <div className="mx-auto max-w-xl rounded-xl bg-white p-8 shadow-sm">
        {submitted ? (
          <div className="text-center">
            <CheckCircle className="mx-auto mb-4 h-12 w-12 text-green-700" />
            <h1 className="mb-3 text-2xl font-bold text-ink">Viewing request sent</h1>
            <p className="mb-6 text-gray-600">The property contact will receive your requested date and time.</p>
            <Link to={`/property/${property.id}`} className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
              Return to property
            </Link>
          </div>
        ) : (
          <>
            <Calendar className="mb-4 h-10 w-10 text-primary" />
            <h1 className="text-2xl font-bold text-ink">Schedule a viewing</h1>
            <p className="mb-6 mt-2 text-gray-600">{property.title}</p>
            {errorMessage && <p role="alert" className="mb-5 rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
            <form onSubmit={submitRequest} className="space-y-5">
              <div>
                <label htmlFor="viewing-date" className="mb-1 block text-sm font-medium text-gray-700">Preferred date</label>
                <input
                  id="viewing-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                  required
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label htmlFor="viewing-time" className="mb-1 block text-sm font-medium text-gray-700">Preferred time</label>
                <input
                  id="viewing-time"
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  required
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label htmlFor="viewing-note" className="mb-1 block text-sm font-medium text-gray-700">Message (optional)</label>
                <textarea
                  id="viewing-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={1000}
                  rows={4}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="Share any details for the property contact..."
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? 'Sending request...' : 'Send Viewing Request'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default ScheduleViewing;
