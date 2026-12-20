import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface Message {
  _id: string;
  sender: {
    _id: string;
    username: string;
    avatar: string;
  };
  receiver: {
    _id: string;
    username: string;
    avatar: string;
  };
  content: string;
  messageType: 'text' | 'image' | 'document' | 'audio' | 'video';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  status: 'sent' | 'delivered' | 'read';
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
}

interface SocketContextType {
  socket: Socket | null;
  onlineUsers: Set<string>;
  sendMessage: (receiverId: string, content: string, messageType?: string) => void;
  markMessageAsRead: (messageId: string) => void;
  markMessageAsDelivered: (messageId: string) => void;
  sendTyping: (receiverId: string, isTyping: boolean) => void;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  typingUsers: Map<string, boolean>;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const { user, token } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUsers, setTypingUsers] = useState<Map<string, boolean>>(new Map());

  useEffect(() => {
    if (user && token) {
      const newSocket = io('http://localhost:5000', {
        auth: {
          token: token
        }
      });

      newSocket.on('connect', () => {
        console.log('Connected to server');
        setSocket(newSocket);
      });

      newSocket.on('disconnect', () => {
        console.log('Disconnected from server');
        setSocket(null);
      });

      // Handle incoming messages
      newSocket.on('messageReceived', (data: { message: Message }) => {
        setMessages(prev => [...prev, data.message]);
        
        // Auto-mark as delivered
        newSocket.emit('messageDelivered', { messageId: data.message._id });
      });

      // Handle message sent confirmation
      newSocket.on('messageSent', (data: { message: Message }) => {
        setMessages(prev => [...prev, data.message]);
      });

      // Handle message delivery status
      newSocket.on('messageDelivered', (data: { messageId: string; deliveredAt: string }) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId 
            ? { ...msg, status: 'delivered', deliveredAt: data.deliveredAt }
            : msg
        ));
      });

      // Handle message read status
      newSocket.on('messageRead', (data: { messageId: string; readAt: string }) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId 
            ? { ...msg, status: 'read', readAt: data.readAt }
            : msg
        ));
      });

      // Handle user online status
      newSocket.on('userOnline', (data: { userId: string; username: string; onlineStatus: string }) => {
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.add(data.userId);
          return newSet;
        });
      });

      newSocket.on('userOffline', (data: { userId: string; username: string; onlineStatus: string }) => {
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(data.userId);
          return newSet;
        });
      });

      // Handle typing indicators
      newSocket.on('userTyping', (data: { userId: string; username: string; isTyping: boolean }) => {
        setTypingUsers(prev => {
          const newMap = new Map(prev);
          if (data.isTyping) {
            newMap.set(data.userId, true);
          } else {
            newMap.delete(data.userId);
          }
          return newMap;
        });
      });

      // Handle errors
      newSocket.on('error', (error: { message: string }) => {
        console.error('Socket error:', error.message);
      });

      return () => {
        newSocket.close();
      };
    }
  }, [user, token]);

  const sendMessage = (receiverId: string, content: string, messageType: string = 'text') => {
    if (socket) {
      socket.emit('sendMessage', {
        receiverId,
        content,
        messageType
      });
    }
  };

  const markMessageAsRead = (messageId: string) => {
    if (socket) {
      socket.emit('messageRead', { messageId });
    }
  };

  const markMessageAsDelivered = (messageId: string) => {
    if (socket) {
      socket.emit('messageDelivered', { messageId });
    }
  };

  const sendTyping = (receiverId: string, isTyping: boolean) => {
    if (socket) {
      socket.emit('typing', { receiverId, isTyping });
    }
  };

  const value: SocketContextType = {
    socket,
    onlineUsers,
    sendMessage,
    markMessageAsRead,
    markMessageAsDelivered,
    sendTyping,
    messages,
    setMessages,
    typingUsers
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
