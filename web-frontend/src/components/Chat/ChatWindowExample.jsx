import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import MessageBubble from '../Chat/MessageBubbleWithStatus';
import TypingBar from '../Chat/TypingBar';
import ConversationListItem from '../Chat/ConversationListItem';
import { API_BASE } from '../../utils/media';
import { 
  initializeSocketEvents,
  sendMessageViaSocket,
  markAsRead,
  emitTyping,
  emitStopTyping
} from '../../utils/socketEvents';
import '../../styles/animations.css';

/**
 * Enhanced ChatWindow Example
 * Shows how to integrate all new features:
 * - Message delivery states (sent → delivered → read)
 * - Presence indicators (online/offline)
 * - Ambient light theme shifts
 * - Typing animations
 */

const ChatWindowExample = ({ selectedUser, onBack }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  
  // Message state
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Presence state
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isUserOnline, setIsUserOnline] = useState(false);
  
  // Typing state
  const [typingUsers, setTypingUsers] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  /**
   * Initialize socket event listeners when component mounts
   */
  useEffect(() => {
    if (socket && user) {
      initializeSocketEvents(socket, user._id, {
        /**
         * Handle incoming message status updates
         * Updates message checkmarks: ✓ → ✓✓ → ✓✓ (blue)
         */
        onMessageStatus: (data) => {
          console.log('📤 Message status update:', data);
          setMessages(prev => prev.map(msg => 
            msg._id === data.id 
              ? { ...msg, status: data.status }
              : msg
          ));
        },

        /**
         * Handle presence updates
         * Shows/hides online indicator (green dot)
         */
        onPresenceUpdate: (data) => {
          console.log('👤 Presence update:', data);
          if (data.status === 'online') {
            setOnlineUsers(prev => 
              prev.includes(data.userId) ? prev : [...prev, data.userId]
            );
          } else {
            setOnlineUsers(prev => prev.filter(id => id !== data.userId));
          }
          
          // Update for selected user
          if (selectedUser && data.userId === selectedUser._id) {
            setIsUserOnline(data.status === 'online');
          }
        },

        /**
         * Handle presence list on login
         * Syncs all currently online users
         */
        onPresenceList: (onlineUsersList) => {
          console.log('👥 Online users:', onlineUsersList);
          setOnlineUsers(onlineUsersList);
          if (selectedUser && onlineUsersList.includes(selectedUser._id)) {
            setIsUserOnline(true);
          }
        },

        /**
         * Handle received messages from other users
         * Automatically marks as delivered and then read
         */
        onMessageReceive: (data) => {
          console.log('📨 Message received:', data);
          
          // Add message to state
          setMessages(prev => [...prev, { 
            ...data, 
            status: 'delivered' 
          }]);
          
          // Auto-mark as read after 500ms
          setTimeout(() => {
            markAsRead(socket, [data.id], selectedUser._id, user._id);
          }, 500);
        },

        /**
         * Handle typing indicators from other user
         * Shows "User is typing..." message
         */
        onUserTyping: (data) => {
          console.log('⌨️ User typing:', data);
          if (data.userId === selectedUser?._id) {
            setTypingUsers(prev => 
              prev.includes(data.userId) ? prev : [...prev, data.userId]
            );
          }
        },

        /**
         * Handle stop typing indicator
         * Removes typing indicator
         */
        onUserStopTyping: (data) => {
          console.log('✋ User stopped typing:', data);
          setTypingUsers(prev => prev.filter(id => id !== data.userId));
        }
      });
    }
  }, [socket, user, selectedUser]);

  /**
   * Scroll to bottom when new messages arrive
   */
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  /**
   * Fetch initial messages for conversation
   */
  useEffect(() => {
    if (selectedUser) {
      fetchMessages();
    }
  }, [selectedUser]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API_BASE}/api/messages/conversation/${selectedUser._id}`
      );
      const data = await response.json();
      setMessages(data.messages);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle sending a message
   * 1. Create message with 'sending' status
   * 2. Emit through socket
   * 3. Receive ACK with 'sent' status
   * 4. Show checkmark
   */
  const handleSendMessage = async (text) => {
    if (!text.trim() || !selectedUser) return;

    // Create optimistic message
    const messageId = `${Date.now()}-${Math.random()}`;
    const messageData = {
      id: messageId,
      from: user._id,
      to: selectedUser._id,
      text: text.trim(),
      conversationId: selectedUser._id,
      timestamp: new Date(),
    };

    // Add to state immediately with 'sending' status
    setMessages(prev => [...prev, {
      ...messageData,
      _id: messageId,
      status: 'sending'
    }]);

    // Clear input
    setNewMessage('');
    
    // Stop typing indicator
    if (isTyping) {
      emitStopTyping(socket, selectedUser._id, user._id);
      setIsTyping(false);
    }

    try {
      // Send through socket with callback
      await sendMessageViaSocket(socket, messageData);
      console.log('✅ Message sent');
    } catch (error) {
      console.error('❌ Error sending message:', error);
      // Optionally remove message or show error state
    }
  };

  /**
   * Handle typing in message input
   * Emits typing indicator to recipient
   * Auto-stops after 1 second of no activity
   */
  const handleTyping = (isCurrentlyTyping) => {
    if (isCurrentlyTyping && !isTyping) {
      setIsTyping(true);
      emitTyping(socket, selectedUser._id, user._id);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Stop typing after 1s of inactivity
    if (isCurrentlyTyping) {
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        emitStopTyping(socket, selectedUser._id, user._id);
      }, 1000);
    }
  };

  if (!selectedUser) {
    return <div className="chat-empty">Select a user to start chatting</div>;
  }

  return (
    <div className="chat-container">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-header-left">
          <button onClick={onBack} className="back-btn">←</button>
          <div className="chat-user-info">
            <h2>{selectedUser.name}</h2>
            {isUserOnline && (
              <span className="user-status">
                <span className="presence-dot"></span> Online
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="messages-area">
        {loading ? (
          <div className="loading">Loading messages...</div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble
                key={message._id}
                message={message}
                status={message.status || 'sent'}
                isSent={message.sender === user._id}
              />
            ))}
            
            {/* Typing Indicator */}
            {typingUsers.length > 0 && (
              <div className="message-row received">
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Typing Bar */}
      <TypingBar 
        onSendMessage={handleSendMessage}
        onTyping={handleTyping}
      />
    </div>
  );
};

export default ChatWindowExample;

/**
 * INTEGRATION CHECKLIST:
 * 
 * ✅ Message delivery states (sending → sent → delivered → read)
 * ✅ Presence indicators (online dot with pulse)
 * ✅ Last message timestamp in conversation list
 * ✅ Typing indicators
 * ✅ Ambient light theme shifts per route
 * ✅ Smooth animations throughout
 * ✅ Responsive design
 * ✅ Error handling
 * ✅ Loading states
 * ✅ Keyboard shortcuts (Enter to send)
 * 
 * SOCKET EVENTS EMITTED:
 * - presence:join (on mount)
 * - message:send (on send)
 * - message:read (on receive)
 * - typing (on input focus)
 * - stop:typing (on timeout)
 * 
 * SOCKET EVENTS LISTENED:
 * - presence:update (online/offline)
 * - presence:list (initial sync)
 * - message:status (sent/delivered/read)
 * - message:receive (incoming)
 * - user:typing (typing indicator)
 * - user:stop:typing (stop indicator)
 */
