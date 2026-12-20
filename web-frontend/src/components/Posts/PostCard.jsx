import React, { useState } from 'react';
import { Card, Form, Dropdown } from 'react-bootstrap';
import { formatDistanceToNow } from 'date-fns';
import MediaLightbox from '../Shared/MediaLightbox';
import AudioPlayer from '../Chat/AudioPlayer';
import { LinkifiedText, copyToClipboard } from '../../utils/linkify';
import { useToast } from '../../contexts/ToastContext';
import { getPostMedia, mediaUrl, downloadFile, formatBytes } from '../../utils/media';
import { Heart, MessageCircle, Copy, Trash2, MoreHorizontal, SendHorizontal, Mic, Download, Maximize2 } from 'lucide-react';

const PostCard = ({ post, currentUser, onLike, onComment, onDelete, onViewProfile }) => {
  const showToast = useToast();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [downloadingIndex, setDownloadingIndex] = useState(null);
  const [likeBurst, setLikeBurst] = useState(0);
  const media = getPostMedia(post);
  const [isLiked, setIsLiked] = useState(
    post.likes.some(like => like.user._id === currentUser._id)
  );

  const handleLike = async () => {
    await onLike(post._id);
    setIsLiked(!isLiked);
    if (!isLiked) setLikeBurst(Date.now());
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (commentText.trim()) {
      const result = await onComment(post._id, commentText.trim());
      if (result.success) {
        setCommentText('');
      }
    }
  };

  const getInitials = (username) => {
    return username ? username.charAt(0).toUpperCase() : '?';
  };

  const isAuthor = post.author._id === currentUser._id;
  const postText = post.content || post.description || '';
  // Audio plays inline as a slim row — never inside the media grid tiles
  const audioMedia = media.map((item, index) => ({ item, index })).filter(x => x.item.type === 'audio');
  const visualMedia = media.map((item, index) => ({ item, index })).filter(x => x.item.type !== 'audio');

  const handleCopyPost = async () => {
    const text = [post.title, postText].filter(Boolean).join('\n\n');
    const ok = await copyToClipboard(text || post.author.username);
    showToast?.(ok ? 'Post copied to clipboard' : 'Copy failed', ok ? 'success' : 'error');
  };

  const handleCopyComment = async (text) => {
    const ok = await copyToClipboard(text);
    showToast?.(ok ? 'Comment copied' : 'Copy failed', ok ? 'success' : 'error');
  };

  const handleMediaDownload = async (item, index, name) => {
    setDownloadingIndex(index);
    await downloadFile(`/api/posts/${post._id}/media/${index}/download`, name);
    setDownloadingIndex(null);
  };

  return (
    <Card className="post-card mb-4 slide-in">
      <Card.Body className="post-card-body">
        {/* Post Header */}
        <div className="post-header d-flex justify-content-between align-items-center">
          <div
            className="post-author d-flex align-items-center"
            onClick={() => onViewProfile?.(post.author)}
            style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
          >
            <div className="post-avatar">
              {post.author.avatar ? (
                <img src={mediaUrl(post.author.avatar)} alt={post.author.username} />
              ) : (
                getInitials(post.author.username)
              )}
            </div>
            <div className="post-author-meta">
              <span className="post-author-name">{post.author.username}</span>
              <span className="post-timestamp">
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
              </span>
            </div>
          </div>

          {/* Actions Dropdown */}
          <Dropdown>
            <Dropdown.Toggle
              variant="link"
              aria-label="Post options"
              className="post-menu-btn"
            >
              <MoreHorizontal size={20} />
            </Dropdown.Toggle>
            <Dropdown.Menu align="end" className="post-dropdown">
              {postText && (
                <Dropdown.Item onClick={handleCopyPost} className="post-dropdown-item">
                  <Copy size={15} /> Copy post text
                </Dropdown.Item>
              )}
              {isAuthor && (
                <>
                  <Dropdown.Divider />
                  <Dropdown.Item
                    onClick={() => onDelete(post._id)}
                    className="post-dropdown-item text-danger"
                  >
                    <Trash2 size={15} /> Delete Post
                  </Dropdown.Item>
                </>
              )}
            </Dropdown.Menu>
          </Dropdown>
        </div>

        {/* Post Content */}
        {(post.title || post.description || post.content) && (
          <div className="post-content">
            {post.title && <h5 className="post-title">{post.title}</h5>}
            {(post.description || post.content) && (
              <p className="post-text">
                <LinkifiedText text={post.description || post.content} />
              </p>
            )}
          </div>
        )}

        {/* Post Media — images/videos only; audio renders as its own row below */}
        {visualMedia.length > 0 && (
          <div className={`post-media-grid ${visualMedia.length === 1 ? 'single' : ''}`}>
            {visualMedia.map(({ item, index }) => {
              const url = mediaUrl(item.url);
              const name = item.originalName || url.split('/').pop() || 'media';
              return (
                <div key={item._id || index} className="post-media-item">
                  {item.type === 'video' ? (
                    <video
                      src={url}
                      controls
                      playsInline
                      preload="metadata"
                      className="post-media-video"
                    />
                  ) : (
                    <img
                      src={url}
                      alt={name}
                      loading="lazy"
                      className="post-media-image"
                      onClick={() => setLightboxIndex(index)}
                    />
                  )}

                  {item.type !== 'audio' && (
                    <div className="post-media-overlay">
                      <button
                        className="post-media-btn"
                        title={item.type === 'video' ? 'Download video' : 'Download image'}
                        aria-label="Download media"
                        disabled={downloadingIndex === index}
                        onClick={(e) => { e.stopPropagation(); handleMediaDownload(item, index, name); }}
                      >
                        {downloadingIndex === index ? '…' : <Download size={14} />}
                      </button>
                      {item.type === 'image' && (
                        <button
                          className="post-media-btn"
                          title="View fullscreen"
                          aria-label="View fullscreen"
                          onClick={(e) => { e.stopPropagation(); setLightboxIndex(index); }}
                        >
                          <Maximize2 size={14} />
                        </button>
                      )}
                    </div>
                  )}

                  {item.type !== 'audio' && item.fileSize > 0 && (
                    <span className="post-media-size">{formatBytes(item.fileSize)}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Voice posts — compact inline players, separated from media grid */}
        {audioMedia.length > 0 && (
          <div className="post-voice-list">
            {audioMedia.map(({ item, index }) => {
              const url = mediaUrl(item.url);
              const name = item.originalName || url.split('/').pop() || 'media';
              return (
                <div key={item._id || index} className="post-voice d-flex align-items-center">
                  <Mic size={15} className="post-voice-icon" />
                  <AudioPlayer
                    src={url}
                    minimal
                    onDownload={() => handleMediaDownload(item, index, name)}
                    downloadTitle="Download voice post"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Post Actions */}
        <div className="post-actions">
          <button
            type="button"
            className={`post-action-btn ${isLiked ? 'liked' : ''}`}
            onClick={handleLike}
            aria-label={isLiked ? 'Unlike post' : 'Like post'}
          >
            <span className="post-action-icon" key={likeBurst}>
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
            </span>
            <span className="post-action-count">{post.likes.length}</span>
          </button>

          <button
            type="button"
            className={`post-action-btn ${showComments ? 'active' : ''}`}
            onClick={() => setShowComments(!showComments)}
            aria-label="Comments"
          >
            <MessageCircle size={18} />
            <span className="post-action-count">{post.comments.length}</span>
          </button>
        </div>

        {/* Comments Section */}
        {showComments && (
          <div className="post-comments">
            <Form onSubmit={handleComment} className="post-comment-form mb-3">
              <Form.Control
                type="text"
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="post-comment-input"
              />
              <button
                type="submit"
                className="post-comment-send"
                disabled={!commentText.trim()}
                aria-label="Send comment"
                title="Send comment"
              >
                <SendHorizontal size={16} />
              </button>
            </Form>

            {post.comments.length > 0 ? (
              <div className="post-comments-list">
                {post.comments.map((comment) => (
                  <div key={comment._id} className="post-comment">
                    <div className="post-comment-avatar">
                      {comment.user.avatar ? (
                        <img src={mediaUrl(comment.user.avatar)} alt={comment.user.username} />
                      ) : (
                        getInitials(comment.user.username)
                      )}
                    </div>
                    <div className="post-comment-body">
                      <div className="post-comment-head">
                        <strong className="post-comment-user">{comment.user.username}</strong>
                        <span className="post-comment-time">
                          {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                        </span>
                        <button
                          className="post-comment-copy"
                          title="Copy comment"
                          aria-label="Copy comment"
                          onClick={() => handleCopyComment(comment.text)}
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                      <p className="post-comment-text">
                        <LinkifiedText text={comment.text} />
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="post-comments-empty">No comments yet. Be the first to comment!</p>
            )}
          </div>
        )}
      </Card.Body>

      {lightboxIndex !== null && media[lightboxIndex] && (
        <MediaLightbox
          item={{
            ...media[lightboxIndex],
            apiDownloadPath: `/api/posts/${post._id}/media/${lightboxIndex}/download`
          }}
          index={lightboxIndex}
          total={media.length}
          onClose={() => setLightboxIndex(null)}
          onNavigate={(dir) => {
            const next = (lightboxIndex + dir + media.length) % media.length;
            setLightboxIndex(next);
          }}
        />
      )}
    </Card>
  );
};

export default PostCard;
