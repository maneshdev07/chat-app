import React, { useState } from 'react';
import { Form, ListGroup, Badge, Button, Dropdown } from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { mediaUrl } from '../../utils/media';
import { MoreVertical, User, LogOut } from 'lucide-react';

const AvatarImg = ({ user: u, size = 45, fallbackBg = 'var(--color-surface-hover)', fallbackColor = 'var(--color-primary-light)' }) => (
  u?.avatar ? (
    <img
      src={mediaUrl(u.avatar)}
      alt={u?.username || 'user'}
      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
    />
  ) : (
    <span style={{ color: fallbackColor }}>{(u?.username || '?').charAt(0).toUpperCase()}</span>
  )
);

const Sidebar = ({ conversations, users, onUserSelect, onShowProfile, onViewProfile, selectedUser }) => {
  const { user, logout } = useAuth();
  const { onlineUsers } = useSocket();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('conversations');
  const normalizedSearchTerm = searchTerm.toLowerCase();

  const getUserLabel = (person) => person?.username || person?.email || 'Unknown user';

  const filteredUsers = users.filter(u =>
    `${u?.username || ''} ${u?.email || ''}`.toLowerCase().includes(normalizedSearchTerm)
  );

  const filteredConversations = conversations.filter(conv => {
    const otherUser = conv.participants.find(p => p._id !== user._id);
    return `${otherUser?.username || ''} ${otherUser?.email || ''}`
      .toLowerCase()
      .includes(normalizedSearchTerm);
  });

  const formatLastSeen = (lastSeen) => {
    const date = new Date(lastSeen);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${Math.floor(diffInHours)}h ago`;
    return date.toLocaleDateString();
  };

  const getOnlineStatus = (userId) => {
    return onlineUsers.has(userId) ? 'online' : 'offline';
  };

  return (
    <div
      className="glass-effect sidebar-shell"
      style={{
        background: 'rgba(21, 31, 50, 0.92)',
        borderRight: '1px solid var(--color-border)',
        backdropFilter: 'blur(20px)'
      }}
    >
      {/* Header */}
      <div
        className="p-3 border-bottom"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center">
            <div
              className="rounded-circle me-2 d-flex align-items-center justify-content-center floating-animation"
              style={{
                width: '40px',
                height: '40px',
                background: user?.avatar ? 'transparent' : 'linear-gradient(135deg, #F5D76E 0%, #D4AF37 100%)',
                color: '#1A1405',
                fontWeight: 'bold',
                boxShadow: '0 4px 15px rgba(212, 175, 55, 0.35)',
                overflow: 'hidden'
              }}
            >
              <AvatarImg user={user} size={40} fallbackColor="#1A1405" />
            </div>
            <div>
              <h6 className="mb-0 gradient-text" style={{ fontWeight: '600' }}>
                {user?.username}
              </h6>
              <small style={{ color: 'var(--color-text-muted)' }}>
                <span className="online-indicator online"></span>
                Online
              </small>
            </div>
          </div>

          <Dropdown>
            <Dropdown.Toggle
              variant="link"
              className="p-0 border-0"
              aria-label="Account menu"
              style={{ color: 'var(--color-text-secondary)', display: 'inline-flex' }}
            >
              <MoreVertical size={20} />
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={onShowProfile}>
                <User size={15} /> Profile Settings
              </Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item onClick={logout} className="text-danger">
                <LogOut size={15} /> Logout
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>

        {/* Search */}
        <Form.Control
          type="text"
          placeholder="Search conversations..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="form-control"
          style={{
            borderRadius: '12px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-surface)',
            backdropFilter: 'blur(10px)'
          }}
        />
      </div>

      {/* Tabs */}
      {/* <div className="p-2 border-bottom" style={{ borderColor: 'var(--color-border)' }}>
        <div className="btn-group w-100" role="group">
          <Button
            variant={activeTab === 'conversations' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setActiveTab('conversations')}
            className="btn-primary"
            style={{
              borderRadius: '8px',
              marginRight: '4px'
            }}
          >
            Chats
          </Button>
          <Button
            variant={activeTab === 'users' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setActiveTab('users')}
            className="btn-primary"
            style={{
              borderRadius: '8px'
            }}
          >
            Users
          </Button>
        </div>
      </div> */}
      <div className="p-2 border-bottom" style={{ borderColor: 'var(--color-border)' }}>
        <div className="btn-group w-100" role="group">
          <Button
            variant={activeTab === 'conversations' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setActiveTab('conversations')}
            className="btn-primary"
            style={{
              borderRadius: '8px',
              marginRight: '4px',
              background: activeTab === 'conversations'
                ? 'linear-gradient(135deg, #F5D76E, #D4AF37, #B8860B)'
                : 'transparent',
              border: '1px solid #D4AF37',
              color: activeTab === 'conversations' ? '#171717' : '#D4AF37',
              boxShadow: activeTab === 'conversations'
                ? '0 2px 10px rgba(212, 175, 55, 0.35)'
                : 'none',
              fontWeight: '600'
            }}
          >
            Chats
          </Button>

          <Button
            variant={activeTab === 'users' ? 'primary' : 'outline-secondary'}
            size="sm"
            onClick={() => setActiveTab('users')}
            className="btn-primary"
            style={{
              borderRadius: '8px',
              background: activeTab === 'users'
                ? 'linear-gradient(135deg, #F5D76E, #D4AF37, #B8860B)'
                : 'transparent',
              border: '1px solid #D4AF37',
              color: activeTab === 'users' ? '#171717' : '#D4AF37',
              boxShadow: activeTab === 'users'
                ? '0 2px 10px rgba(212, 175, 55, 0.35)'
                : 'none',
              fontWeight: '600'
            }}
          >
            Users
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="sidebar-list" style={{ overflowY: 'auto' }}>
        {activeTab === 'conversations' ? (
          <ListGroup variant="flush">
            {filteredConversations.length === 0 ? (
              <div className="text-center p-4">
                <p style={{ color: 'var(--color-text-muted)' }}>
                  No conversations yet
                </p>
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const otherUser = conversation.participants.find(p => p._id !== user._id);
                const isSelected = selectedUser?._id === otherUser?._id;
                const unreadCount = conversation.unreadCount?.get?.(user._id) || 0;

                return (
                  <ListGroup.Item
                    key={conversation._id}
                    action
                    onClick={() => onUserSelect(otherUser)}
                    className={`border-0 ${isSelected ? 'active' : ''}`}
                    style={{
                      backgroundColor: isSelected ? 'rgba(212, 175, 55, 0.16)' : 'transparent',
                      color: isSelected ? 'var(--color-primary-light)' : 'var(--color-text-primary)',
                      cursor: 'pointer',
                      padding: '16px'
                    }}
                  >
                    <div className="d-flex align-items-center">
                      <div
                        className="position-relative me-3"
                        onClick={(e) => { e.stopPropagation(); onViewProfile?.(otherUser); }}
                        style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
                        title="View profile"
                      >
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden"
                          style={{
                            width: '45px',
                            height: '45px',
                            backgroundColor: isSelected ? 'rgba(212, 175, 55, 0.28)' : 'var(--color-surface-hover)',
                            color: isSelected ? '#1A1405' : 'var(--color-primary-light)',
                            fontWeight: 'bold'
                          }}
                        >
                          <AvatarImg user={otherUser} fallbackColor={isSelected ? '#1A1405' : 'var(--color-primary-light)'} />
                        </div>
                        <span
                          className={`online-indicator ${getOnlineStatus(otherUser?._id)}`}
                          style={{
                            position: 'absolute',
                            bottom: '2px',
                            right: '2px',
                            border: '2px solid var(--color-surface)'
                          }}
                        ></span>
                      </div>

                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex justify-content-between align-items-start">
                          <h6
                            className="mb-1 text-truncate"
                            onClick={(e) => { e.stopPropagation(); onViewProfile?.(otherUser); }}
                            style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
                            title="View profile"
                          >
                            {getUserLabel(otherUser)}
                          </h6>
                          {conversation.lastMessageAt && (
                            <small style={{
                              color: isSelected ? 'var(--color-primary-light)' : 'var(--color-text-muted)'
                            }}>
                              {formatLastSeen(conversation.lastMessageAt)}
                            </small>
                          )}
                        </div>

                        <div className="d-flex justify-content-between align-items-center">
                          <p
                            className="mb-0 text-truncate"
                            style={{
                              fontSize: '0.9rem',
                              color: isSelected ? 'var(--color-primary-light)' : 'var(--color-text-muted)'
                            }}
                          >
                            {conversation.lastMessage?.content ||
                              (conversation.lastMessage?.messageType && conversation.lastMessage.messageType !== 'text'
                                ? ({ image: '📷 Photo', video: '🎬 Video', audio: '🎵 Audio', document: '📎 File', mixed: '🖼️ Media' }[conversation.lastMessage.messageType] || '📎 Attachment')
                                : 'No messages yet')}
                          </p>
                          {unreadCount > 0 && (
                            <Badge
                              bg="danger"
                              pill
                              style={{
                                fontSize: '0.75rem',
                                marginLeft: '4px'
                              }}
                            >
                              {unreadCount}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </ListGroup.Item>
                );
              })
            )}
          </ListGroup>
        ) : (
          <ListGroup variant="flush">
            {filteredUsers.length === 0 ? (
              <div className="text-center p-4">
                <p style={{ color: 'var(--color-text-muted)' }}>
                  No users found
                </p>
              </div>
            ) : (
              filteredUsers.map((userItem) => {
                const isSelected = selectedUser?._id === userItem._id;

                return (
                  <ListGroup.Item
                    key={userItem._id}
                    action
                    onClick={() => onUserSelect(userItem)}
                    className={`border-0 ${isSelected ? 'active' : ''}`}
                    style={{
                      backgroundColor: isSelected ? 'rgba(212, 175, 55, 0.16)' : 'transparent',
                      color: isSelected ? 'var(--color-primary-light)' : 'var(--color-text-primary)',
                      cursor: 'pointer',
                      padding: '16px'
                    }}
                  >
                    <div className="d-flex align-items-center">
                      <div
                        className="position-relative me-3"
                        onClick={(e) => { e.stopPropagation(); onViewProfile?.(userItem); }}
                        style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
                        title="View profile"
                      >
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden"
                          style={{
                            width: '45px',
                            height: '45px',
                            backgroundColor: isSelected ? 'rgba(212, 175, 55, 0.28)' : 'var(--color-surface-hover)',
                            color: isSelected ? '#1A1405' : 'var(--color-primary-light)',
                            fontWeight: 'bold'
                          }}
                        >
                          <AvatarImg user={userItem} fallbackColor={isSelected ? '#1A1405' : 'var(--color-primary-light)'} />
                        </div>
                        <span
                          className={`online-indicator ${getOnlineStatus(userItem._id)}`}
                          style={{
                            position: 'absolute',
                            bottom: '2px',
                            right: '2px',
                            border: '2px solid var(--color-surface)'
                          }}
                        ></span>
                      </div>

                      <div className="flex-grow-1">
                        <h6
                          className="mb-1"
                          onClick={(e) => { e.stopPropagation(); onViewProfile?.(userItem); }}
                          style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
                          title="View profile"
                        >
                          {getUserLabel(userItem)}
                        </h6>
                        <p
                          className="mb-0"
                          style={{
                            fontSize: '0.9rem',
                            color: isSelected ? 'var(--color-primary-light)' : 'var(--color-text-muted)'
                          }}
                        >
                          {getOnlineStatus(userItem._id) === 'online'
                            ? 'Online'
                            : `Last seen ${formatLastSeen(userItem.lastSeen)}`
                          }
                        </p>
                      </div>
                    </div>
                  </ListGroup.Item>
                );
              })
            )}
          </ListGroup>
        )}
      </div>
    </div>
  );
};

export default Sidebar;
