import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Modal } from 'react-bootstrap';
import { formatDistanceToNow } from 'date-fns';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import MediaLightbox from './MediaLightbox';
import { mediaUrl, getPostMedia, API_BASE } from '../../utils/media';
import { ArrowLeft, MessageCircle, Images, FileText, Play, Mic } from 'lucide-react';
import AudioPlayer from '../Chat/AudioPlayer';
import { LinkifiedText } from '../../utils/linkify';

const PostTile = ({ post, onOpen }) => {
  const media = getPostMedia(post);
  const cover = media.find(m => m.type === 'image') || media.find(m => m.type === 'video') || media[0];
  const text = post.content || post.description || post.title || '';
  const hasVideo = media.some(m => m.type === 'video');
  return (
    <div
      className="public-post-tile"
      onClick={() => onOpen?.(post)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen?.(post); }}
      aria-label="View post"
    >
      {cover && cover.type === 'audio' ? (
        <div className="public-post-tile-audio">
          <Mic size={22} />
          <span>Voice post</span>
        </div>
      ) : cover ? (
        <>
          {cover.type === 'video' ? (
            <video src={mediaUrl(cover.url)} muted playsInline preload="metadata" />
          ) : (
            <img src={mediaUrl(cover.url)} alt="" loading="lazy" />
          )}
          {hasVideo && (
            <span className="public-post-tile-play"><Play size={18} fill="currentColor" /></span>
          )}
        </>
      ) : (
        <div className="public-post-tile-text">
          <FileText size={20} style={{ marginBottom: 6, opacity: 0.7 }} />
          {text.slice(0, 140) || 'Post'}
        </div>
      )}
      {media.length > 1 && (
        <span className="public-post-tile-badge"><Images size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />{media.length}</span>
      )}
    </div>
  );
};

const ProfileSkeleton = () => (
  <div className="p-4" style={{ maxWidth: '640px', margin: '0 auto' }}>
    <Skeleton height={140} borderRadius={16} />
    <div className="d-flex align-items-center mt-3">
      <Skeleton circle width={96} height={96} />
      <div className="ms-3 flex-grow-1">
        <Skeleton width="40%" height={22} />
        <Skeleton width="60%" height={14} style={{ marginTop: 8 }} />
      </div>
    </div>
    <Skeleton height={16} style={{ marginTop: 20 }} />
    <Skeleton height={16} width="80%" style={{ marginTop: 8 }} />
    <div className="public-post-grid mt-4">
      {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} height={140} borderRadius={12} />)}
    </div>
  </div>
);

const PublicProfile = ({ userId, onBack, onMessage, onOpenPost }) => {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewingPost, setViewingPost] = useState(null); // { post, mediaIndex }

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [pRes, postsRes] = await Promise.all([
          axios.get(`${API_BASE}/api/users/public/${userId}`),
          axios.get(`${API_BASE}/api/posts/user/${userId}?limit=24`)
        ]);
        setProfile(pRes.data.profile);
        setPosts(postsRes.data.posts || []);
      } catch (e) {
        setError(e.response?.status === 404 ? 'This account is unavailable.' : 'Failed to load profile.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [userId]);

  const openPost = (post) => {
    if (onOpenPost) { onOpenPost(post); return; }
    const media = getPostMedia(post);
    const visualIndex = media.findIndex(m => m.type === 'image' || m.type === 'video');
    if (visualIndex >= 0) {
      setViewingPost({ post, mediaIndex: visualIndex });
    } else {
      setViewingPost({ post, mediaIndex: -1 }); // text/audio detail modal
    }
  };

  const viewingMedia = viewingPost ? getPostMedia(viewingPost.post) : [];

  if (loading) {
    return (
      <div className="public-profile-root" style={{ overflowY: 'auto', backgroundColor: 'var(--color-background)' }}>
        <div className="p-3 border-bottom d-flex align-items-center" style={{ backgroundColor: 'var(--color-card-background)', borderColor: 'var(--color-border)' }}>
          <button className="btn btn-link p-0 me-3" onClick={onBack} style={{ color: 'var(--color-text-secondary)' }} aria-label="Back">
            <ArrowLeft size={22} />
          </button>
          <h6 className="mb-0" style={{ color: 'var(--color-text-primary)' }}>Profile</h6>
        </div>
        <ProfileSkeleton />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center h-100 p-4">
        <button className="btn btn-outline-secondary btn-sm mb-3" onClick={onBack}>
          <ArrowLeft size={15} style={{ verticalAlign: '-2px', marginRight: 4 }} /> Back
        </button>
        <p style={{ color: 'var(--color-text-muted)' }}>{error || 'Profile not found'}</p>
      </div>
    );
  }

  const postCount = profile.postCount ?? posts.length;

  return (
    <div className="public-profile-root page-enter" style={{ overflowY: 'auto', backgroundColor: 'var(--color-background)' }}>
      <div className="p-3 border-bottom d-flex align-items-center" style={{ backgroundColor: 'var(--color-card-background)', borderColor: 'var(--color-border)' }}>
        <button className="btn btn-link p-0 me-3" onClick={onBack} style={{ color: 'var(--color-text-secondary)' }} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <h6 className="mb-0" style={{ color: 'var(--color-text-primary)' }}>Profile</h6>
      </div>

      {/* Cover + header card */}
      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '0 16px' }}>
        <div
          className="profile-cover rounded-4 mt-3 mb-4"
          style={{ border: '1px solid var(--color-border)', minHeight: 'clamp(130px, 20vw, 190px)' }}
        >
          {profile.banner && (
            <img src={mediaUrl(profile.banner)} alt="" />
          )}
        </div>

        <div className="public-profile-header d-flex align-items-end mb-4" style={{ marginTop: '-56px', position: 'relative', zIndex: 1 }}>
          <div
            className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden me-4 avatar-glow"
            style={{
              width: '110px', height: '110px',
              background: 'var(--gold-gradient)',
              color: '#1A1405',
              fontWeight: 800, fontSize: '2.4rem',
              border: '4px solid var(--color-background)',
              flexShrink: 0,
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)'
            }}
          >
            {profile.avatar ? (
              <img src={mediaUrl(profile.avatar)} alt={profile.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (profile.username || '?').charAt(0).toUpperCase()
            )}
          </div>
          <div className="flex-grow-1 pb-1">
            <h4 className="mb-0" style={{ color: 'var(--color-text-primary)' }}>{profile.username}</h4>
            <div style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              {profile.onlineStatus === 'online'
                ? <span style={{ color: 'var(--color-online)' }}>● Online</span>
                : profile.lastSeen
                  ? `Last seen ${formatDistanceToNow(new Date(profile.lastSeen), { addSuffix: true })}`
                  : 'Offline'}
              {profile.memberSince && ` · Joined ${new Date(profile.memberSince).toLocaleDateString()}`}
            </div>
          </div>
          <button
            className="btn btn-sm ms-2 mb-1"
            onClick={() => onMessage?.(profile)}
            style={{
              background: 'var(--gold-gradient)',
              border: 'none',
              color: '#1A1405',
              fontWeight: 600,
              borderRadius: 'var(--border-radius-lg)',
              padding: '8px 16px',
              whiteSpace: 'nowrap'
            }}
          >
            <MessageCircle size={15} style={{ verticalAlign: '-3px', marginRight: 5 }} />
            Message
          </button>
        </div>

        {/* Stats row */}
        <div
          className="d-flex gap-4 mb-3 p-3 rounded-4"
          style={{ backgroundColor: 'var(--color-card-background)', border: '1px solid var(--color-border)' }}
        >
          <div>
            <div style={{ color: 'var(--color-text-primary)', fontWeight: 700, fontSize: '1.1rem' }}>{postCount}</div>
            <small style={{ color: 'var(--color-text-muted)' }}>Posts</small>
          </div>
        </div>

        {profile.bio && (
          <p className="mb-4" style={{ color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap' }}>{profile.bio}</p>
        )}

        <h6 className="mb-3" style={{ color: 'var(--color-text-primary)' }}>Posts</h6>
        {posts.length === 0 ? (
          <div className="text-center py-5">
            <FileText size={40} style={{ color: 'var(--color-text-muted)', marginBottom: 12 }} />
            <p style={{ color: 'var(--color-text-muted)', fontStyle: 'italic', margin: 0 }}>No posts yet.</p>
          </div>
        ) : (
          <div className="public-post-grid mb-4">
            {posts.map(post => (
              <PostTile key={post._id} post={post} onOpen={openPost} />
            ))}
          </div>
        )}
      </div>

      {/* Post viewer — media via lightbox, text-only via modal */}
      {viewingPost && viewingMedia.length > 0 && viewingPost.mediaIndex >= 0 && (
        <MediaLightbox
          item={{
            ...viewingMedia[viewingPost.mediaIndex],
            apiDownloadPath: `/api/posts/${viewingPost.post._id}/media/${viewingPost.mediaIndex}/download`
          }}
          index={viewingPost.mediaIndex}
          total={viewingMedia.length}
          onClose={() => setViewingPost(null)}
          onNavigate={(dir) => setViewingPost(v => ({
            ...v,
            mediaIndex: (v.mediaIndex + dir + viewingMedia.length) % viewingMedia.length
          }))}
        />
      )}
      {viewingPost && (viewingMedia.length === 0 || viewingPost.mediaIndex === -1) && (
        <Modal show onHide={() => setViewingPost(null)} centered>
          <Modal.Header closeButton>
            <Modal.Title style={{ fontSize: '1rem' }}>{profile.username}'s post</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {viewingMedia.filter(m => m.type === 'audio').map((m, i) => (
              <div key={m._id || i} className="mb-3">
                <AudioPlayer src={mediaUrl(m.url)} minimal />
              </div>
            ))}
            <p style={{ color: 'var(--color-text-secondary)', whiteSpace: 'pre-wrap' }}>
              <LinkifiedText text={viewingPost.post.content || viewingPost.post.description || viewingPost.post.title || ''} />
            </p>
            <small style={{ color: 'var(--color-text-muted)' }}>
              {formatDistanceToNow(new Date(viewingPost.post.createdAt), { addSuffix: true })}
            </small>
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default PublicProfile;
