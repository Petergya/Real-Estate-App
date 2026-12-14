import React, { useCallback, useEffect, useState } from 'react';
import { Edit, Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { requireSupabase } from '../lib/supabase';

type AnnouncementStatus = 'draft' | 'published';

interface ManagedAnnouncement {
  id: string;
  title: string;
  body: string;
  published_at: string | null;
  status: AnnouncementStatus;
  created_at: string;
}

const AnnouncementManager: React.FC = () => {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState<ManagedAnnouncement[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAnnouncements = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await requireSupabase()
        .from('announcements')
        .select('id,title,body,published_at,status,created_at,updated_at')
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      setAnnouncements((data || []) as ManagedAnnouncement[]);
    } catch (error) {
      console.error('Could not load announcements.', error);
      setLoadError(error instanceof Error ? error.message : 'Could not load announcements.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
  };

  const editAnnouncement = (announcement: ManagedAnnouncement) => {
    setEditingId(announcement.id);
    setTitle(announcement.title);
    setBody(announcement.body);
  };

  const saveAnnouncement = async (status: AnnouncementStatus) => {
    if (!user) {
      toast.error('Sign in as an active administrator to manage announcements.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      toast.error('Enter both a title and announcement text.');
      return;
    }

    const existing = announcements.find((announcement) => announcement.id === editingId);
    const publishedAt = status === 'published'
      ? existing?.status === 'published' && existing.published_at
        ? existing.published_at
        : new Date().toISOString()
      : null;

    setIsSaving(true);
    try {
      const values = {
        title: title.trim(),
        body: body.trim(),
        status,
        published_at: publishedAt,
      };
      const client = requireSupabase();
      const { error } = editingId
        ? await client.from('announcements').update(values).eq('id', editingId)
        : await client.from('announcements').insert({ ...values, created_by: user.id });
      if (error) throw new Error(error.message);

      toast.success(status === 'published' ? 'Announcement published.' : 'Draft saved.');
      resetForm();
      await loadAnnouncements();
    } catch (error) {
      console.error('Could not save announcement.', error);
      toast.error(error instanceof Error ? error.message : 'Could not save announcement.');
    } finally {
      setIsSaving(false);
    }
  };

  const changeStatus = async (announcement: ManagedAnnouncement, status: AnnouncementStatus) => {
    try {
      const publishedAt = status === 'published' ? new Date().toISOString() : null;
      const { error } = await requireSupabase()
        .from('announcements')
        .update({ status, published_at: publishedAt })
        .eq('id', announcement.id);
      if (error) throw new Error(error.message);
      toast.success(status === 'published' ? 'Announcement published.' : 'Announcement moved to drafts.');
      await loadAnnouncements();
    } catch (error) {
      console.error('Could not update announcement status.', error);
      toast.error(error instanceof Error ? error.message : 'Could not update announcement.');
    }
  };

  const deleteAnnouncement = async (announcement: ManagedAnnouncement) => {
    if (!window.confirm(`Delete "${announcement.title}"?`)) return;
    try {
      const { error } = await requireSupabase()
        .from('announcements')
        .delete()
        .eq('id', announcement.id);
      if (error) throw new Error(error.message);
      toast.success('Announcement deleted.');
      if (editingId === announcement.id) resetForm();
      await loadAnnouncements();
    } catch (error) {
      console.error('Could not delete announcement.', error);
      toast.error(error instanceof Error ? error.message : 'Could not delete announcement.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-slate-800 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Megaphone className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-xl font-semibold text-ink">{editingId ? 'Edit announcement' : 'New announcement'}</h2>
              <p className="text-sm text-slate-500">Announcement text is plain text; HTML is not rendered.</p>
            </div>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-sm font-medium text-slate-600 hover:text-primary">
              Cancel edit
            </button>
          )}
        </div>

        <form onSubmit={(event) => { event.preventDefault(); void saveAnnouncement('draft'); }} className="space-y-4">
          <div>
            <label htmlFor="announcement-title" className="mb-1 block text-sm font-medium text-slate-700">Title</label>
            <input
              id="announcement-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={180}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              required
            />
          </div>
          <div>
            <label htmlFor="announcement-body" className="mb-1 block text-sm font-medium text-slate-700">Announcement</label>
            <textarea
              id="announcement-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={5}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              required
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-4 py-2 font-medium text-white hover:bg-slate-800 disabled:opacity-60">
              <Plus className="h-4 w-4" /> Save draft
            </button>
            <button type="button" onClick={() => void saveAnnouncement('published')} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-medium text-white hover:bg-dark-green disabled:opacity-60">
              <Send className="h-4 w-4" /> Publish
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-800 p-5">
        <h2 className="mb-4 text-xl font-semibold text-white">Announcements</h2>
        {loadError && <p role="alert" className="mb-4 rounded-lg bg-red-950/50 p-3 text-sm text-red-200">{loadError}</p>}
        {isLoading ? (
          <p className="text-sm text-slate-400">Loading announcements…</p>
        ) : announcements.length ? (
          <div className="space-y-3">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="rounded-lg border border-slate-700 bg-slate-900/50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-white">{announcement.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${announcement.status === 'published' ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-700 text-slate-300'}`}>
                        {announcement.status}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{announcement.body}</p>
                    {announcement.published_at && (
                      <time className="mt-2 block text-xs text-slate-500" dateTime={announcement.published_at}>
                        Published {new Date(announcement.published_at).toLocaleString()}
                      </time>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => editAnnouncement(announcement)} className="inline-flex items-center gap-1 rounded-md bg-slate-700 px-3 py-1.5 text-sm text-white hover:bg-slate-600">
                      <Edit className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void changeStatus(announcement, announcement.status === 'published' ? 'draft' : 'published')}
                      className="rounded-md bg-primary px-3 py-1.5 text-sm text-white hover:bg-dark-green"
                    >
                      {announcement.status === 'published' ? 'Move to draft' : 'Publish'}
                    </button>
                    <button type="button" onClick={() => void deleteAnnouncement(announcement)} className="inline-flex items-center gap-1 rounded-md bg-red-950/60 px-3 py-1.5 text-sm text-red-200 hover:bg-red-900">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">No announcements yet. Create a draft or publish an update above.</p>
        )}
      </div>
    </div>
  );
};

export default AnnouncementManager;
