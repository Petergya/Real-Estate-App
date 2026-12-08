import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { requireSupabase } from '../lib/supabase';

const Contact: React.FC = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      setIsSubmitting(true);
      try {
        const { error } = await requireSupabase().from('support_tickets').insert({
          user_id: user.id,
          subject: formData.subject.trim(),
          message: formData.message.trim(),
        });
        if (error) {
          toast.error(`Could not submit your support request: ${error.message}`);
          return;
        }
        toast.success('Your support request has been sent.');
        setFormData({ name: user.name, email: user.email, subject: '', message: '' });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Could not submit your support request.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const body = [
      `Name: ${formData.name}`,
      `Email: ${formData.email}`,
      '',
      formData.message,
    ].join('\n');
    window.location.href = `mailto:support@habixaproperties.com?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent(body)}`;
    toast('Your email app should open with this message. Send it there to contact us.');
  };

  return (
    <div className="min-h-screen bg-light">
      <section className="bg-navy text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">Contact Us</h1>
          <p className="text-white/80">Have questions? We&apos;d love to hear from you.</p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-2 gap-12">
          <div>
            <h2 className="text-2xl font-bold text-ink mb-6">Get in Touch</h2>
            <div className="space-y-6">
              <div className="flex items-start">
                <Mail className="h-6 w-6 text-gold mr-4 mt-1 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-ink">Email</h3>
                  <a href="mailto:support@habixaproperties.com" className="text-gray-600 hover:text-gold">support@habixaproperties.com</a>
                </div>
              </div>
              <div className="flex items-start">
                <Phone className="h-6 w-6 text-gold mr-4 mt-1 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-ink">Phone</h3>
                  <a href="tel:+2341234567890" className="text-gray-600 hover:text-gold">+234 123 456 7890</a>
                </div>
              </div>
              <div className="flex items-start">
                <MapPin className="h-6 w-6 text-gold mr-4 mt-1 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-ink">Office</h3>
                  <p className="text-gray-600">Jos, Nigeria. Mon–Fri, 9AM–6PM WAT</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6 md:p-8">
            <h2 className="text-2xl font-bold text-ink mb-6">Send a Message</h2>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">Your Name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-gold focus:border-transparent"
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-gold focus:border-transparent"
                />
              </div>
              <div>
                <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                <input
                  id="subject"
                  name="subject"
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-gold focus:border-transparent"
                />
              </div>
              <div>
                <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  id="message"
                  name="message"
                  rows={4}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-gold focus:border-transparent"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center bg-navy text-white px-6 py-3 rounded-md hover:bg-secondary transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4 mr-2" />
                {isSubmitting ? 'Submitting...' : user ? 'Submit Support Request' : 'Open Email App'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Contact;
