import React from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';

const Messages: React.FC = () => (
  <div className="min-h-[calc(100vh-4rem)] bg-light py-12">
    <div className="mx-auto max-w-xl rounded-xl bg-white p-8 text-center shadow-sm">
      <MessageSquare className="mx-auto mb-4 h-12 w-12 text-gray-300" />
      <h1 className="mb-3 text-2xl font-bold text-ink">Messaging is unavailable in demo mode</h1>
      <p className="mb-6 text-gray-600">Conversations are not stored or sent from this frontend demo.</p>
      <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
        Browse Properties
      </Link>
    </div>
  </div>
);

export default Messages;
