import React, { createContext, useContext, useState } from 'react';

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

type NewNotification = Omit<Notification, 'id' | 'timestamp' | 'read' | 'recipientId'>;

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: NewNotification) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotification must be used within a NotificationProvider');
  return context;
};

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = async (notification: NewNotification) => {
    setNotifications((previous) => [{
      ...notification,
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      timestamp: new Date().toISOString(),
      read: false,
      recipientId: 'demo',
    }, ...previous]);
  };

  const markAsRead = async (id: string) => {
    setNotifications((previous) => previous.map((notification) => notification.id === id
      ? { ...notification, read: true }
      : notification));
  };

  const markAllAsRead = async () => {
    setNotifications((previous) => previous.map((notification) => ({ ...notification, read: true })));
  };

  const deleteNotification = async (id: string) => {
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
