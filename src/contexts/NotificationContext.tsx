import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { requireSupabase, supabase } from '../lib/supabase';

export interface Notification {
  id: string;
  type: 'payment' | 'property' | 'system' | 'message';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
  targetRole?: 'all' | 'admin' | 'user';
  recipientId: string;
}

type NewNotification = Omit<Notification, 'id' | 'timestamp' | 'read' | 'recipientId'> & {
  recipientId?: string;
};

interface NotificationRow {
  id: string;
  type: Notification['type'];
  title: string;
  message: string;
  action_url: string | null;
  recipient_id: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: NewNotification) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

function mapNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    actionUrl: row.action_url || undefined,
    recipientId: row.recipient_id,
    read: row.is_read,
    timestamp: row.created_at,
  };
}

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within a NotificationProvider');
  return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const userId = user?.id;

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) {
      setNotifications([]);
      return undefined;
    }

    let active = true;
    const loadNotifications = async () => {
      const { data, error } = await client
        .from('notifications')
        .select('id,type,title,message,action_url,recipient_id,is_read,created_at')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Could not load notifications', error.message);
        return;
      }
      if (active) setNotifications((data || []).map((row) => mapNotification(row as NotificationRow)));
    };

    void loadNotifications();
    const channel = client
      .channel(`notifications-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void loadNotifications();
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') console.error('Notification updates could not be subscribed to.');
      });

    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [userId]);

  const addNotification = async (notification: NewNotification) => {
    if (!user) throw new Error('Sign in before creating a notification.');
    const client = requireSupabase();
    let recipientIds: string[];

    if (notification.recipientId) {
      recipientIds = [notification.recipientId];
    } else if (notification.targetRole) {
      if (user.role !== 'admin') throw new Error('Only administrators can send broadcast notifications.');
      const { data, error } = await client.from('profiles').select('id,role');
      if (error) throw new Error(`Could not find notification recipients: ${error.message}`);
      recipientIds = (data || [])
        .filter((profile) => notification.targetRole === 'all'
          || (notification.targetRole === 'admin' && profile.role === 'admin')
          || (notification.targetRole === 'user' && profile.role !== 'admin'))
        .map((profile) => profile.id);
    } else {
      recipientIds = [user.id];
    }

    if (recipientIds.length === 0) return;
    const basePayload = {
      type: notification.type,
      title: notification.title,
      message: notification.message,
      action_url: notification.actionUrl || null,
      created_by: user.id,
    };
    for (let offset = 0; offset < recipientIds.length; offset += 500) {
      const batch = recipientIds.slice(offset, offset + 500).map((recipientId) => ({
        ...basePayload,
        recipient_id: recipientId,
      }));
      const { error } = await client.from('notifications').insert(batch);
      if (error) throw new Error(`Could not send notifications: ${error.message}`);
    }
  };

  const markAsRead = async (id: string) => {
    const { error } = await requireSupabase()
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);
    if (error) throw new Error(`Could not mark the notification as read: ${error.message}`);
    setNotifications((previous) => previous.map((notification) => notification.id === id
      ? { ...notification, read: true }
      : notification));
  };

  const markAllAsRead = async () => {
    if (!user) throw new Error('Sign in before updating notifications.');
    const { error } = await requireSupabase()
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false);
    if (error) throw new Error(`Could not mark notifications as read: ${error.message}`);
    setNotifications((previous) => previous.map((notification) => ({ ...notification, read: true })));
  };

  const deleteNotification = async (id: string) => {
    const { error } = await requireSupabase().from('notifications').delete().eq('id', id);
    if (error) throw new Error(`Could not delete the notification: ${error.message}`);
    setNotifications((previous) => previous.filter((notification) => notification.id !== id));
  };

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount: notifications.filter((notification) => !notification.read).length,
      addNotification,
      markAsRead,
      markAllAsRead,
      deleteNotification,
    }}>
      {children}
    </NotificationContext.Provider>
  );
};
