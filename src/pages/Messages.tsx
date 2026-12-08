import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProperty } from '../contexts/PropertyContext';
import { requireSupabase, supabase } from '../lib/supabase';

interface ConversationRow {
  id: string;
  property_id: string | null;
  buyer_id: string;
  owner_id: string;
  last_message_at: string;
}

interface Conversation extends ConversationRow {
  contactName: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

const Messages: React.FC = () => {
  const { user } = useAuth();
  const { properties, getProperty, isLoading: propertiesLoading } = useProperty();
  const [searchParams] = useSearchParams();
  const propertyId = searchParams.get('propertyId');
  const requestedConversationId = searchParams.get('conversationId');
  const userId = user?.id;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId),
    [activeConversationId, conversations],
  );
  const activeProperty = activeConversation?.property_id
    ? getProperty(activeConversation.property_id)
    : undefined;

  useEffect(() => {
    if (!supabase || !userId) {
      setConversations([]);
      setIsLoading(false);
      return undefined;
    }
    if (propertyId && propertiesLoading) return undefined;

    let active = true;
    const loadConversations = async () => {
      setIsLoading(true);
      setErrorMessage('');
      const client = requireSupabase();
      const { data: rows, error } = await client
        .from('conversations')
        .select('id,property_id,buyer_id,owner_id,last_message_at')
        .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`)
        .order('last_message_at', { ascending: false });
      if (error) {
        if (active) {
          setErrorMessage(`Could not load messages: ${error.message}`);
          setIsLoading(false);
        }
        return;
      }

      let allRows = (rows || []) as ConversationRow[];
      if (propertyId) {
        const property = properties.find((item) => item.id === propertyId);
        if (!property) {
          if (active) {
            setErrorMessage('The requested property could not be found.');
            setIsLoading(false);
          }
          return;
        }
        let selected = allRows.find((conversation) => conversation.property_id === propertyId);
        if (!selected && property.owner.id !== userId) {
          const { data: created, error: createError } = await client
            .from('conversations')
            .insert({
              property_id: property.id,
              buyer_id: userId,
              owner_id: property.owner.id,
            })
            .select('id,property_id,buyer_id,owner_id,last_message_at')
            .single();
          if (createError) {
            const { data: existing } = await client
              .from('conversations')
              .select('id,property_id,buyer_id,owner_id,last_message_at')
              .eq('property_id', property.id)
              .eq('buyer_id', userId)
              .eq('owner_id', property.owner.id)
              .maybeSingle();
            if (!existing) {
              if (active) {
                setErrorMessage(`Could not start this conversation: ${createError.message}`);
                setIsLoading(false);
              }
              return;
            }
            selected = existing as ConversationRow;
          } else if (created) {
            selected = created as ConversationRow;
          }
          if (selected) allRows = [selected, ...allRows];
        } else if (!selected && property.owner.id === userId) {
          if (active) {
            setErrorMessage('There are no conversations for this listing yet.');
            setIsLoading(false);
          }
          return;
        }
        if (selected) setActiveConversationId(selected.id);
      }

      const requested = requestedConversationId
        ? allRows.find((conversation) => conversation.id === requestedConversationId)
        : undefined;
      if (requested) setActiveConversationId(requested.id);

      const otherUserIds = Array.from(new Set(allRows.map((conversation) =>
        conversation.buyer_id === userId ? conversation.owner_id : conversation.buyer_id)));
      const { data: profiles, error: profileError } = otherUserIds.length
        ? await client.from('public_profiles').select('id,full_name').in('id', otherUserIds)
        : { data: [], error: null };
      if (profileError) {
        if (active) {
          setErrorMessage(`Could not load conversation contacts: ${profileError.message}`);
          setIsLoading(false);
        }
        return;
      }
      const names = new Map((profiles || []).map((profile) => [profile.id, profile.full_name]));
      const mapped = allRows.map((conversation) => {
        const otherUserId = conversation.buyer_id === userId ? conversation.owner_id : conversation.buyer_id;
        return { ...conversation, contactName: names.get(otherUserId) || 'Habixa member' };
      });
      if (!active) return;
      setConversations(mapped);
      if (!propertyId && !requested && mapped[0]) {
        setActiveConversationId((current) => current || mapped[0].id);
      }
      setIsLoading(false);
    };

    void loadConversations();
    return () => {
      active = false;
    };
  }, [userId, propertyId, requestedConversationId, propertiesLoading, properties]);

  useEffect(() => {
    if (!supabase || !activeConversationId) {
      setMessages([]);
      return undefined;
    }

    let active = true;
    const loadMessages = async () => {
      const { data, error } = await requireSupabase()
        .from('messages')
        .select('id,conversation_id,sender_id,content,created_at')
        .eq('conversation_id', activeConversationId)
        .order('created_at', { ascending: true });
      if (error) {
        if (active) setErrorMessage(`Could not load conversation messages: ${error.message}`);
        return;
      }
      if (active) setMessages((data || []) as MessageRow[]);
    };

    void loadMessages();
    const channel = supabase
      .channel(`messages-${activeConversationId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeConversationId}`,
      }, () => {
        void loadMessages();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') console.error('Live message updates could not be subscribed to.');
      });

    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, [activeConversationId]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !user || !activeConversationId) return;
    setIsSending(true);
    setErrorMessage('');
    try {
      const { error } = await requireSupabase()
        .from('messages')
        .insert({ conversation_id: activeConversationId, sender_id: user.id, content });
      if (error) setErrorMessage(`Could not send your message: ${error.message}`);
      else setDraft('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not send your message.');
    } finally {
      setIsSending(false);
    }
  };

  if (!supabase) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-light py-12">
        <div className="mx-auto max-w-xl rounded-xl bg-white p-8 text-center shadow-sm">
          <MessageSquare className="mx-auto mb-4 h-12 w-12 text-gray-300" />
          <h1 className="mb-3 text-2xl font-bold text-ink">Messaging needs a connected account service</h1>
          <p className="mb-6 text-gray-600">Messaging is unavailable until the account and database services are configured.</p>
          <Link to="/properties" className="inline-flex rounded-md bg-navy px-5 py-3 font-medium text-white hover:bg-secondary">
            Browse Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-light px-4 py-8">
      <div className="mx-auto flex h-[min(760px,calc(100vh-9rem))] max-w-6xl overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <aside className="w-full max-w-sm border-r border-gray-200">
          <div className="border-b border-gray-200 p-5">
            <h1 className="text-xl font-bold text-ink">Messages</h1>
            <p className="mt-1 text-sm text-gray-500">Conversations with property contacts</p>
          </div>
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-8 text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading...
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">No conversations yet. Open a listing and message its contact.</div>
          ) : (
            <div className="max-h-full overflow-y-auto">
              {conversations.map((conversation) => {
                const conversationProperty = conversation.property_id ? getProperty(conversation.property_id) : undefined;
                return (
                  <button
                    type="button"
                    key={conversation.id}
                    onClick={() => setActiveConversationId(conversation.id)}
                    className={`w-full border-b border-gray-100 p-4 text-left transition-colors hover:bg-light ${
                      activeConversationId === conversation.id ? 'bg-light' : ''
                    }`}
                  >
                    <span className="block font-semibold text-ink">{conversation.contactName}</span>
                    <span className="mt-1 block truncate text-sm text-gray-500">
                      {conversationProperty?.title || 'Property conversation'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          {activeConversation ? (
            <>
              <header className="border-b border-gray-200 px-5 py-4">
                <h2 className="font-semibold text-ink">{activeConversation.contactName}</h2>
                <p className="mt-1 truncate text-sm text-gray-500">{activeProperty?.title || 'Property conversation'}</p>
              </header>
              {errorMessage && <p role="alert" className="mx-5 mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                      message.sender_id === user?.id ? 'bg-navy text-white' : 'bg-light text-ink'
                    }`}>
                      <p className="whitespace-pre-wrap break-words text-sm">{message.content}</p>
                      <time className={`mt-1 block text-right text-xs ${
                        message.sender_id === user?.id ? 'text-white/70' : 'text-gray-500'
                      }`}>
                        {new Date(message.created_at).toLocaleString()}
                      </time>
                    </div>
                  </div>
                ))}
                {messages.length === 0 && <p className="text-center text-sm text-gray-500">Start the conversation.</p>}
              </div>
              <form onSubmit={sendMessage} className="flex items-end gap-3 border-t border-gray-200 p-4">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={2}
                  maxLength={5000}
                  aria-label="Message"
                  placeholder="Write a message..."
                  className="min-h-12 flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || isSending}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy px-4 py-3 font-medium text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="sr-only sm:not-sr-only">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="mb-4 h-12 w-12 text-gray-300" />
              <h2 className="font-semibold text-ink">Select a conversation</h2>
              <p className="mt-2 text-sm text-gray-500">Your property messages will appear here.</p>
            </div>
          )}
        </section>
      </div>
      {errorMessage && !activeConversation && (
        <p role="alert" className="mx-auto mt-4 max-w-6xl rounded-md bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>
      )}
    </div>
  );
};

export default Messages;
