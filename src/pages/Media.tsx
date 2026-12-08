import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image, Loader2, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { requireSupabase, supabase } from '../lib/supabase';

interface PropertyMediaRow {
  id: string;
  property_id: string;
  media_type: 'image' | 'video';
  public_url: string;
  position: number;
  created_at: string;
}

const Media: React.FC = () => {
  const { user } = useAuth();
  const { getProperty } = useProperty();
  const userId = user?.id;
  const [mediaItems, setMediaItems] = useState<PropertyMediaRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!supabase || !userId) {
      setMediaItems([]);
      setErrorMessage('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.');
      setIsLoading(false);
      return undefined;
    }

    let active = true;
    const loadMedia = async () => {
      setIsLoading(true);
      setErrorMessage('');
      const { data, error } = await requireSupabase()
        .from('media')
        .select('id,property_id,media_type,public_url,position,created_at')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        if (active) {
          setMediaItems([]);
          setErrorMessage(`Could not load property media: ${error.message}`);
          setIsLoading(false);
        }
        return;
      }

      if (active) {
        setMediaItems((data || []) as PropertyMediaRow[]);
        setIsLoading(false);
      }
    };

    void loadMedia();
    const channel = supabase
      .channel(`media-${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'media',
        filter: `owner_id=eq.${userId}`,
      }, () => {
        void loadMedia();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') console.error('Live property media updates could not be subscribed to.');
      });

    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, [userId]);

  return (
    <section className="min-h-screen bg-light py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-ink">My Property Media</h1>
            <p className="mt-2 text-gray-600">Photos and videos attached to your property listings.</p>
          </div>
          <Link to="/add-property" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-medium text-white hover:bg-dark-green">
            <Plus className="h-4 w-4" />
            Add property
          </Link>
        </div>

        {errorMessage && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-16 text-gray-600" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading your media...
          </div>
        ) : mediaItems.length === 0 && !errorMessage ? (
          <div className="rounded-xl bg-white px-6 py-16 text-center shadow-sm">
            <Image className="mx-auto mb-4 h-12 w-12 text-gray-400" />
            <h2 className="text-xl font-semibold text-ink">No property media yet</h2>
            <p className="mt-2 text-gray-600">Media uploaded to your listings will appear here.</p>
          </div>
        ) : mediaItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {mediaItems.map((media) => {
              const property = getProperty(media.property_id);
              return (
              <article
                key={media.id}
                className="group overflow-hidden rounded-xl bg-white shadow-sm transition hover:shadow-lg"
              >
                {media.media_type === 'image' ? (
                  <img src={media.public_url} alt={property?.title || 'Property media'} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                ) : (
                  <video src={media.public_url} controls className="aspect-square w-full object-cover" aria-label={`${property?.title || 'Property'} video`} />
                )}
                {property ? (
                  <Link to={`/property/${property.id}`} className="block truncate px-3 py-2 text-sm font-medium text-ink hover:text-primary">
                    {property.title}
                  </Link>
                ) : (
                  <p className="truncate px-3 py-2 text-sm font-medium text-ink">Property listing unavailable</p>
                )}
              </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
};

export default Media;
