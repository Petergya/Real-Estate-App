import { useEffect, useState } from 'react';
import { requireSupabase } from '../lib/supabase';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  published_at: string;
}

export interface NewsListing {
  id: string;
  title: string;
  location: { city?: string; state?: string } | null;
  price: { usd?: number; ngn?: number } | null;
  property_type: string;
  images: string[];
  created_at: string;
}

export function useNewsUpdates() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [listings, setListings] = useState<NewsListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadUpdates = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const client = requireSupabase();
        const [announcementResult, listingResult] = await Promise.all([
          client
            .from('announcements')
            .select('id,title,body,published_at,updated_at')
            .eq('status', 'published')
            .order('published_at', { ascending: false })
            .limit(20),
          client
            .from('properties')
            .select('id,title,location,price,property_type,images,created_at')
            .eq('approval_status', 'approved')
            .order('created_at', { ascending: false })
            .limit(20),
        ]);

        if (announcementResult.error) throw new Error(announcementResult.error.message);
        if (listingResult.error) throw new Error(listingResult.error.message);
        if (active) {
          setAnnouncements((announcementResult.data || []) as Announcement[]);
          setListings((listingResult.data || []) as NewsListing[]);
        }
      } catch (error) {
        console.error('Could not load News & Updates.', error);
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load News & Updates.');
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadUpdates();
    return () => {
      active = false;
    };
  }, []);

  return { announcements, listings, isLoading, loadError };
}
