import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';

const ScheduleViewing: React.FC = () => (
  <div className="min-h-screen bg-light p-4">
    <div className="mx-auto mt-12 max-w-xl rounded-lg bg-white p-8 text-center shadow-md">
      <Calendar className="mx-auto mb-4 h-12 w-12 text-gray-300" />
      <h1 className="mb-3 text-2xl font-bold text-ink">Viewing requests are unavailable in demo mode</h1>
      <p className="mb-6 text-gray-600">Requests cannot be saved or sent from this frontend demo.</p>
      <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
        Browse Properties
      </Link>
    </div>
  </div>
);

export default ScheduleViewing;
