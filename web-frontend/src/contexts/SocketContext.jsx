import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_BASE } from '../utils/media';

const SocketContext = createContext(undefined);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const { user, token, updateUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Map());
  const [banner, setBanner] = useState(null);
  const [call, setCall] = useState({ status: 'idle', callId: null, incomingFrom: null, type: 'voice' });
  const [profileVersion, setProfileVersion] = useState(0);

  useEffect(() => {
    if (user && token) {
      const newSocket = io(API_BASE, {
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
      newSocket.on('messageReceived', (data) => {
        setMessages(prev => [...prev, data.message]);
        // Banner preview
        setBanner({
          title: `New message from ${data.message?.sender?.username || 'Someone'}`,
          preview: (data.message?.translatedMessages?.[0]?.text) || data.message?.content,
          sender: data.message?.sender,
          at: Date.now(),
        });
        // Auto-mark as delivered
        newSocket.emit('messageDelivered', { messageId: data.message._id });
      });

      // Handle message sent confirmation
      newSocket.on('messageSent', (data) => {
        setMessages(prev => [...prev, data.message]);
      });

      // Handle message delivery status
      newSocket.on('messageDelivered', (data) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId 
            ? { ...msg, status: 'delivered', deliveredAt: data.deliveredAt }
            : msg
        ));
      });

      // Handle message read status
      newSocket.on('messageRead', (data) => {
        setMessages(prev => prev.map(msg => 
          msg._id === data.messageId 
            ? { ...msg, status: 'read', readAt: data.readAt }
            : msg
        ));
      });

      // Handle user online status
      newSocket.on('userOnline', (data) => {
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.add(data.userId);
          return newSet;
        });
      });

      newSocket.on('userOffline', (data) => {
        setOnlineUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(data.userId);
          return newSet;
        });
      });

      // Handle typing indicators
      newSocket.on('userTyping', (data) => {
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

      // Initial online users list
      newSocket.on('onlineUsers', ({ userIds }) => {
        setOnlineUsers(new Set(userIds || []));
      });

      // Handle reaction updates
      newSocket.on('reactionUpdated', (data) => {
        const { messageId, reactions } = data;
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? { ...m, reactions } : m))
        );
      });

      // External delivery status
      newSocket.on('externalDelivery', (data) => {
        const { messageId, channel, status } = data;
        setMessages((prev) => prev.map((m) => (m._id === messageId ? { ...m, deliveryChannel: channel, routingStatus: status } : m)));
      });

      // Outreach credit earned
      newSocket.on('outreachCreditEarned', ({ amount }) => {
        if (updateUser) {
          updateUser({ outreachCredits: (user?.outreachCredits || 0) + (amount || 0) });
        }
        setBanner({ title: 'Outreach Credit +1', preview: 'Thanks for reaching out ✦', at: Date.now(), credit: true });
      });

      // Message deleted (for everyone)
      newSocket.on('messageDeleted', ({ messageId }) => {
        setMessages(prev => prev.filter(m => m._id !== messageId));
      });

      // Current user cleared this conversation — wipe local copies
      newSocket.on('chatCleared', ({ userId }) => {
        setMessages(prev => prev.filter(m =>
          !((m.sender?._id === userId && m.receiver?._id === user?._id) ||
            (m.sender?._id === user?._id && m.receiver?._id === userId))
        ));
      });

      // Another user's avatar changed — refresh avatars inside messages
      newSocket.on('userAvatarUpdated', ({ userId, avatar }) => {
        setProfileVersion(v => v + 1);
        setMessages(prev => prev.map(m => ({
          ...m,
          sender: m.sender?._id === userId ? { ...m.sender, avatar } : m.sender,
          receiver: m.receiver?._id === userId ? { ...m.receiver, avatar } : m.receiver
        })));
        if (userId === user?._id && updateUser) {
          updateUser({ avatar });
        }
      });

      // Profile banner changed — update own profile state if it's ours
      newSocket.on('userBannerUpdated', ({ userId, banner }) => {
        if (userId === user?._id && updateUser) {
          updateUser({ banner });
        }
      });

      // Calls
      newSocket.on('incomingCall', ({ callId, type, from }) => {
        setCall({ status: 'incoming', callId, type, incomingFrom: from });
      });
      newSocket.on('callStatus', ({ callId, status }) => {
        setCall((c) => ({ ...c, callId, status }));
      });

      // Handle errors
      newSocket.on('error', (error) => {
        console.error('Socket error:', error.message);
      });

      return () => {
        newSocket.close();
      };
    }
  }, [user, token]);

  const sendMessage = (receiverId, content, messageType = 'text', extra = {}) => {
    if (socket) {
      socket.emit('sendMessage', {
        receiverId,
        content,
        messageType,
        ...extra
      });
    }
  };

  const startCall = (calleeId, type = 'voice') => {
    if (socket) socket.emit('startCall', { calleeId, type });
    setCall({ status: 'connecting', callId: null, incomingFrom: null, type });
  };
  const acceptCall = (callId) => {
    if (socket) socket.emit('acceptCall', { callId });
  };
  const endCall = (callId, reason = 'ended') => {
    if (socket) socket.emit('endCall', { callId, reason });
    setCall({ status: 'idle', callId: null, incomingFrom: null, type: 'voice' });
  };

  const addReaction = (messageId, emoji) => {
    if (socket) {
      socket.emit('addReaction', { messageId, emoji });
    }
  };

  const removeReaction = (messageId) => {
    if (socket) {
      socket.emit('removeReaction', { messageId });
    }
  };

  const markMessageAsRead = (messageId) => {
    if (socket) {
      socket.emit('messageRead', { messageId });
    }
  };

  const markMessageAsDelivered = (messageId) => {
    if (socket) {
      socket.emit('messageDelivered', { messageId });
    }
  };

  const sendTyping = (receiverId, isTyping) => {
    if (socket) {
      socket.emit('typing', { receiverId, isTyping });
    }
  };

  const value = {
    socket,
    onlineUsers,
    sendMessage,
    addReaction,
    removeReaction,
    markMessageAsRead,
    markMessageAsDelivered,
    sendTyping,
    messages,
    setMessages,
    typingUsers,
    banner,
    setBanner,
    call,
    startCall,
    acceptCall,
    endCall,
    profileVersion
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
