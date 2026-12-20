import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Alert, Modal } from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';
import PostCard from './PostCard';
import CreatePost from './CreatePost';
import axios from 'axios';
import { Sparkles, FileText } from 'lucide-react';

const PostsFeed = ({ onViewProfile }) => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [postToDelete, setPostToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async (pageNum = 1) => {
    try {
      setLoading(true);
      const response = await axios.get(`http://localhost:5000/api/posts?page=${pageNum}&limit=10`);

      if (pageNum === 1) {
        setPosts(response.data.posts);
      } else {
        setPosts(prev => [...prev, ...response.data.posts]);
      }

      setHasMore(response.data.pagination.hasNext);
      setPage(pageNum);
      setError('');
    } catch (error) {
      console.error('Error fetching posts:', error);
      setError('Failed to load posts. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async (postData, onProgress) => {
    try {
      const { mediaFiles = [], ...fields } = postData;
      let response;

      if (mediaFiles.length > 0) {
        const formData = new FormData();
        if (fields.title) formData.append('title', fields.title);
        if (fields.description) formData.append('description', fields.description);
        if (fields.description) formData.append('content', fields.description);
        mediaFiles.forEach(item => formData.append('media', item.file));

        response = await axios.post('http://localhost:5000/api/posts', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (e.total && onProgress) {
              onProgress(Math.round((e.loaded * 100) / e.total));
            }
          }
        });
      } else {
        response = await axios.post('http://localhost:5000/api/posts', fields);
      }

      setPosts(prev => [response.data.post, ...prev]);
      setShowCreatePost(false);
      return { success: true };
    } catch (error) {
      console.error('Error creating post:', error);
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to create post'
      };
    }
  };

  const handleLikePost = async (postId) => {
    try {
      const response = await axios.post(`http://localhost:5000/api/posts/${postId}/like`);
      setPosts(prev => prev.map(post =>
        post._id === postId
          ? { ...post, likes: response.data.likes }
          : post
      ));
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleAddComment = async (postId, commentText) => {
    try {
      const response = await axios.post(`http://localhost:5000/api/posts/${postId}/comment`, {
        text: commentText
      });
      setPosts(prev => prev.map(post =>
        post._id === postId
          ? { ...post, comments: response.data.comments }
          : post
      ));
      return { success: true };
    } catch (error) {
      console.error('Error adding comment:', error);
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to add comment'
      };
    }
  };

  const handleDeletePost = (postId) => {
    setPostToDelete(postId);
  };

  const confirmDeletePost = async () => {
    if (!postToDelete || deleting) return;
    setDeleting(true);
    try {
      await axios.delete(`http://localhost:5000/api/posts/${postToDelete}`);
      setPosts(prev => prev.filter(post => post._id !== postToDelete));
      setPostToDelete(null);
    } catch (error) {
      console.error('Error deleting post:', error);
      alert(error.response?.data?.message || 'Failed to delete post');
    } finally {
      setDeleting(false);
    }
  };

  const loadMorePosts = () => {
    if (hasMore && !loading) {
      fetchPosts(page + 1);
    }
  };

  return (
    <div className="posts-feed-root" style={{
      backgroundColor: 'var(--color-background)',
      minHeight: '100vh',
      padding: 'var(--spacing-lg)'
    }}>
      <Container fluid>
        <Row className="justify-content-center">
          <Col lg={8} md={10}>
            {/* Header */}
            <div className="posts-header-row d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
              <div>
                <h2 style={{ color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>
                  Posts Feed
                </h2>
                <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>
                  Share your thoughts with the community
                </p>
              </div>
              <Button
                onClick={() => setShowCreatePost(true)}
                style={{
                  backgroundColor: 'var(--color-primary)',
                  borderColor: 'var(--color-primary)',
                  borderRadius: 'var(--border-radius-lg)',
                  padding: 'var(--spacing-sm) var(--spacing-lg)',
                  fontWeight: '600',
                  color: '#1A1405'
                }}
              >
                <Sparkles size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                Create Post
              </Button>
            </div>

            {/* Error Alert */}
            {error && (
              <Alert variant="danger" className="mb-4">
                {error}
              </Alert>
            )}

            {/* Create Post Modal */}
            {showCreatePost && (
              <CreatePost
                onSubmit={handleCreatePost}
                onClose={() => setShowCreatePost(false)}
              />
            )}

            {/* Posts List */}
            <div className="posts-container">
              {posts.length === 0 && !loading ? (
                <div className="text-center py-5">
                  <div style={{ fontSize: '3rem', marginBottom: 'var(--spacing-lg)', color: 'var(--color-primary)' }}>
                    <FileText size={44} strokeWidth={1.4} />
                  </div>
                  <h4 style={{ color: 'var(--color-text-secondary)' }}>
                    No posts yet
                  </h4>
                  <p style={{ color: 'var(--color-text-muted)' }}>
                    Be the first to share your thoughts!
                  </p>
                  <Button
                    onClick={() => setShowCreatePost(true)}
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      borderColor: 'var(--color-primary)',
                      borderRadius: 'var(--border-radius-lg)',
                      marginTop: 'var(--spacing-md)',
                      color: '#1A1405',
                      fontWeight: 600
                    }}
                  >
                    Create First Post
                  </Button>
                </div>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post._id}
                    post={post}
                    currentUser={user}
                    onLike={handleLikePost}
                    onComment={handleAddComment}
                    onDelete={handleDeletePost}
                    onViewProfile={onViewProfile}
                  />
                ))
              )}

              {/* Load More Button */}
              {hasMore && posts.length > 0 && (
                <div className="text-center mt-4">
                  <Button
                    variant="outline-primary"
                    onClick={loadMorePosts}
                    disabled={loading}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      border: '1px solid #D4AF37',
                      color: loading ? '#FFFFFF' : '#D4AF37',
                      background: loading ? '#0D6EFD' : 'transparent',
                      borderRadius: 'var(--border-radius-lg)',
                      padding: 'var(--spacing-sm) var(--spacing-xl)',
                      fontWeight: '600',
                      boxShadow: '0 0 12px rgba(212, 175, 55, 0.35)',
                      transition: 'all 0.3s ease',
                      animation: 'goldenGlow 2s infinite ease-in-out'
                    }}
                  >
                    {loading ? '✨ Loading...' : '✨ Load More Posts'}
                  </Button>

                  <style>
                    {`
      @keyframes goldenGlow {
        0%, 100% {
          box-shadow: 0 0 5px rgba(212, 175, 55, 0.25);
        }
        50% {
          box-shadow: 0 0 18px rgba(255, 215, 0, 0.75);
        }
      }
    `}
                  </style>
                </div>
              )}

              {/* Loading Indicator */}
              {loading && posts.length === 0 && (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                </div>
              )}
            </div>
          </Col>
        </Row>
      </Container>

      {/* Delete post confirmation */}
      <Modal show={!!postToDelete} onHide={() => !deleting && setPostToDelete(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Delete post?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          This will permanently delete your post and its media. This action cannot be undone.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setPostToDelete(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button
            onClick={confirmDeletePost}
            disabled={deleting}
            style={{ backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
          >
            {deleting ? 'Deleting…' : 'Delete post'}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default PostsFeed;
