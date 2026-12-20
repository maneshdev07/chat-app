import React from 'react';
import '../styles/animations.css';

const ConversationListItem = ({ conversation, isOnline = false, onClick = null }) => {
  const formatTime = (ts) => {
    if (!ts) return '';
    const time = new Date(ts);
    const now = new Date();
    const diffMs = now - time;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h`;
    return time.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const lastMsg = conversation.lastMessage || {};
  const lastMsgText = lastMsg.text || lastMsg.content || 'No messages yet';
  const lastMsgTime = formatTime(lastMsg.timestamp || lastMsg.createdAt);

  return (
    <div className="conversation-item" onClick={onClick}>
      <div className="convo-avatar">
        <img
          src={conversation.avatar || 'https://via.placeholder.com/48'}
          alt={conversation.name || 'User'}
        />
        {isOnline && <span className="presence-dot" title="Online"></span>}
      </div>
      <div className="convo-content">
        <div className="convo-header">
          <h3 className="convo-name">{conversation.name || 'Unknown'}</h3>
          <span className="convo-time">{lastMsgTime}</span>
        </div>
        <p className="convo-last-msg">{lastMsgText}</p>
      </div>
    </div>
  );
};

export default ConversationListItem;
