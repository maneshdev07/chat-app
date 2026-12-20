import React, { useState, useEffect } from 'react';
import '../styles/animations.css';

const MessageBubble = ({ message, status = 'sent', isSent = true }) => {
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (status === 'sent') {
      const timer = setTimeout(() => setIsLocked(true), 480);
      return () => clearTimeout(timer);
    }
  }, [status]);

  const getStatusIcon = () => {
    switch (status) {
      case 'sending':
        return <span className="delivery-check">⏱</span>;
      case 'sent':
        return <span className="delivery-check">✓</span>;
      case 'delivered':
        return <span className="delivery-check">✓✓</span>;
      case 'read':
        return <span className="delivery-check read">✓✓</span>;
      default:
        return null;
    }
  };

  const getTimestamp = () => {
    if (!message.timestamp && !message.createdAt) return '';
    const time = new Date(message.timestamp || message.createdAt);
    return time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className={`message-row ${isSent ? 'sent' : 'received'}`}>
      <div className={`message-bubble ${isLocked ? 'locked' : ''}`}>
        <p>{message.text || message.content}</p>
        <div className="message-meta">
          <span className="timestamp">{getTimestamp()}</span>
          {isSent && getStatusIcon()}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
