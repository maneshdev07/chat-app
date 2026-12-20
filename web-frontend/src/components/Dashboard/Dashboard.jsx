import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Nav } from 'react-bootstrap';
import { useSocket } from '../../contexts/SocketContext';
import Sidebar from './Sidebar';
import NotificationBanner from '../Shared/NotificationBanner';
import ChatWindow from './ChatWindow';
import UserProfile from './UserProfile';
import PublicProfile from '../Shared/PublicProfile';
import PostsFeed from '../Posts/PostsFeed';
import axios from 'axios';
import { MessageCircle, Newspaper } from 'lucide-react';
import { API_BASE } from '../../utils/media';

const Dashboard = () => {
  const { profileVersion } = useSocket();
  const [selectedUser, setSelectedUser] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [users, setUsers] = useState([]);
  const [showProfile, setShowProfile] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [viewingUserId, setViewingUserId] = useState(null);
  const [calmMode] = useState(localStorage.getItem('calmMode') === 'true');

  useEffect(() => {
    fetchConversations();
    fetchUsers();
  }, []);

  // Refresh user/conversation lists when any profile (avatar) changes
  useEffect(() => {
    if (profileVersion > 0) {
      fetchConversations();
      fetchUsers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileVersion]);

  const fetchConversations = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/messages/conversations`);
      setConversations(response.data.conversations);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/users`);
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const handleUserSelect = (selectedUser) => {
    setSelectedUser(selectedUser);
    setShowProfile(false);
  };

  const handleShowProfile = () => {
    setShowProfile(true);
    setSelectedUser(null);
    setViewingUserId(null);
  };

  const handleViewProfile = (target) => {
    if (!target?._id) return;
    setViewingUserId(target._id);
    setShowProfile(false);
  };

  const handleMessageFromProfile = (profile) => {
    setViewingUserId(null);
    setSelectedUser({ _id: profile._id, username: profile.username, avatar: profile.avatar, lastSeen: profile.lastSeen, onlineStatus: profile.onlineStatus });
  };

  const getRouteClass = () => {
    if (showProfile) return 'route-profile';
    if (selectedUser) return 'route-chat';
    return 'route-home';
  };

  // On mobile (<768px) show only one pane at a time:
  // sidebar list OR the open detail view (chat / profile / public profile)
  const detailOpen = !!(selectedUser || viewingUserId || showProfile);

  return (
    <div style={{ backgroundColor: 'var(--color-background)', minHeight: '100vh' }} className={`dashboard-shell tab-${activeTab} ${getRouteClass()} ${calmMode ? 'calm-mode-enabled' : ''}`}>
      <Container fluid className="h-100">
        <Row className="h-100">
          {/* Sidebar */}
          <Col md={4} lg={3} className={detailOpen ? 'd-none d-md-block p-0' : 'p-0'}>
            <div className="sidebar-outer" style={{ display: 'flex', flexDirection: 'column' }}>
              {/* Navigation Tabs */}
              <Nav 
                variant="pills" 
                className="justify-content-center p-3"
                style={{ backgroundColor: 'var(--color-card-background)' }}
              >
                <Nav.Item>
                  <Nav.Link 
                    active={activeTab === 'chat'}
                    onClick={() => {
                      setActiveTab('chat');
                      setShowProfile(false);
                      setViewingUserId(null);
                    }}
                    style={{
                      backgroundColor: activeTab === 'chat' ? 'var(--color-primary)' : 'transparent',
                      color: activeTab === 'chat' ? '#1A1405' : 'var(--color-text-primary)',
                      borderRadius: 'var(--border-radius-lg)',
                      marginRight: 'var(--spacing-sm)'
                    }}
                  >
                    <MessageCircle size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                    Chat
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link 
                    active={activeTab === 'posts'}
                    onClick={() => {
                      setActiveTab('posts');
                      setSelectedUser(null);
                      setShowProfile(false);
                      setViewingUserId(null);
                    }}
                    style={{
                      backgroundColor: activeTab === 'posts' ? 'var(--color-primary)' : 'transparent',
                      color: activeTab === 'posts' ? '#1A1405' : 'var(--color-text-primary)',
                      borderRadius: 'var(--border-radius-lg)'
                    }}
                  >
                    <Newspaper size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                    Posts
                  </Nav.Link>
                </Nav.Item>
              </Nav>

              {/* Sidebar Content */}
              <div style={{ flex: 1, overflow: 'hidden' }}>
                {activeTab === 'chat' && (
                  <Sidebar
                    conversations={conversations}
                    users={users}
                    onUserSelect={handleUserSelect}
                    onShowProfile={handleShowProfile}
                    onViewProfile={handleViewProfile}
                    selectedUser={selectedUser}
                  />
                )}
                {activeTab === 'posts' && (
                  <div className="p-3">
                    <div className="text-center">
                      <h5 style={{ color: 'var(--color-text-primary)' }}>Posts Feed</h5>
                      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
                        Share your thoughts with everyone
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Col>

          {/* Main Content */}
          <Col md={8} lg={9} className={!detailOpen && activeTab === 'chat' ? 'd-none d-md-block p-0' : 'p-0'}>
            <NotificationBanner onOpen={(sender) => setSelectedUser(sender)} />
            {viewingUserId ? (
              <PublicProfile
                userId={viewingUserId}
                onBack={() => setViewingUserId(null)}
                onMessage={handleMessageFromProfile}
              />
            ) : showProfile ? (
              <UserProfile onClose={() => setShowProfile(false)} />
            ) : activeTab === 'posts' ? (
              <PostsFeed onViewProfile={handleViewProfile} />
            ) : selectedUser ? (
              <ChatWindow
                selectedUser={selectedUser}
                onBack={() => setSelectedUser(null)}
                onViewProfile={handleViewProfile}
              />
            ) : (
              <div className="d-flex align-items-center justify-content-center h-100">
                <div className="text-center">
                  <div
                    style={{
                      color: 'var(--color-primary)',
                      marginBottom: 'var(--spacing-lg)'
                    }}
                  >
                    <MessageCircle size={56} strokeWidth={1.3} />
                  </div>
                  <h3 style={{ color: 'var(--color-text-secondary)' }}>
                    Welcome to ChatPost
                  </h3>
                  <p style={{ color: 'var(--color-text-muted)' }}>
                    Select a conversation to start chatting
                  </p>
                </div>
              </div>
            )}
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default Dashboard;
