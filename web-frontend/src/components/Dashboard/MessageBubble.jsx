import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import MediaLightbox from '../Shared/MediaLightbox';
import AudioPlayer from '../Chat/AudioPlayer';
import ForwardModal from '../Shared/ForwardModal';
import { LinkifiedText, copyToClipboard } from '../../utils/linkify';
import { LANGUAGES } from '../../utils/languages';
import { getMessageMedia, mediaUrl, downloadFile, formatBytes, fileKindIcon, API_BASE } from '../../utils/media';
import { Copy, Languages, Forward, Trash2, MoreVertical, Download, X, FileVideo, Megaphone } from 'lucide-react';

const EMOJIS = ['❤️', '👍', '😂'];

// A "sticker" is a message whose entire content is a single emoji
const SINGLE_EMOJI_RE = /^\p{Extended_Pictographic}(\uFE0F)?(\u200D\p{Extended_Pictographic}(\uFE0F)?)*[\u{1F3FB}-\u{1F3FF}]?$/u;
const isStickerMessage = (msg) =>
  msg?.messageType === 'text' && typeof msg.content === 'string' &&
  msg.content.trim().length > 0 && msg.content.trim().length <= 4 &&
  SINGLE_EMOJI_RE.test(msg.content.trim());

const MessageBubble = ({ message, isOwn, showAvatar }) => {
  const { addReaction, removeReaction, setMessages } = useSocket();
  const { user: currentUser } = useAuth();
  const showToast = useToast();
  const [showReactionsBar, setShowReactionsBar] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [downloadingIndex, setDownloadingIndex] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [translateOpen, setTranslateOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState(() => {
    const stored = message.translatedMessages?.[message.translatedMessages.length - 1];
    return stored ? { text: stored.text, language: stored.language, visible: true } : null;
  });
  const [showForward, setShowForward] = useState(false);
  const mediaItems = getMessageMedia(message);
  const sticker = isStickerMessage(message);
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'sent':
        return <span className="message-status-sent">✓</span>;
      case 'delivered':
        return <span className="message-status-delivered">✓✓</span>;
      case 'read':
        return <span className="message-status-read">✓✓</span>;
      default:
        return '';
    }
  };

  const myReaction = useMemo(() => {
    return (message.reactions || []).find(
      (r) => r.user === currentUser?._id || r.user?._id === currentUser?._id
    );
  }, [message.reactions, currentUser]);

  const reactionCounts = useMemo(() => {
    const counts = {};
    (message.reactions || []).forEach((r) => {
      counts[r.emoji] = (counts[r.emoji] || 0) + 1;
    });
    return counts;
  }, [message.reactions]);

  const handleToggleReaction = (emoji) => {
    if (!currentUser) return;
    if (myReaction && myReaction.emoji === emoji) {
      removeReaction(message._id);
    } else {
      addReaction(message._id, emoji);
    }
    setBurstKey(Date.now());
  };

  const handleMediaDownload = async (item, index) => {
    const url = mediaUrl(item.url);
    const name = item.originalName || url.split('/').pop() || 'media';
    const isExternal = item.external || /^https?:\/\//i.test(item.url || '');

    if (isExternal) {
      // External media URLs: direct download/open
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    setDownloadingIndex(index);
    await downloadFile(`/api/messages/media/${message._id}/${index}/download`, name);
    setDownloadingIndex(null);
  };

  const handleDeleteMessage = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await axios.delete(`${API_BASE}/api/messages/${message._id}`);
      // Socket 'messageDeleted' also removes it; drop locally too for offline-socket safety
      setMessages?.(prev => prev.filter(m => m._id !== message._id));
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error('Delete message error:', error);
      alert(error.response?.data?.message || 'Failed to delete message');
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const renderMediaItem = (item, index) => {
    const url = mediaUrl(item.url);
    const name = item.originalName || url.split('/').pop() || 'media';

    if (item.type === 'video') {
      return (
        <div key={item._id || index} className="chat-media-item">
          <video
            src={url}
            controls
            preload="metadata"
            playsInline
            className="chat-media-video"
          />
          <div className="chat-media-bar">
            <span className="chat-media-name" title={name}>
              <FileVideo size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />{name}
            </span>
            <button
              className="media-action-btn"
              title="Download video"
              disabled={downloadingIndex === index}
              onClick={(e) => { e.stopPropagation(); handleMediaDownload(item, index); }}
            >
              {downloadingIndex === index ? '…' : <Download size={15} />}
            </button>
          </div>
        </div>
      );
    }

    if (item.type === 'image') {
      return (
        <div key={item._id || index} className="chat-media-item">
          <img
            src={url}
            alt={name}
            loading="lazy"
            className="chat-media-image"
            onClick={() => setLightboxIndex(index)}
          />
          <div className="chat-media-bar">
            {item.fileSize > 0 && <span className="chat-media-size">{formatBytes(item.fileSize)}</span>}
            <button
              className="media-action-btn"
              title="Download image"
              disabled={downloadingIndex === index}
              onClick={(e) => { e.stopPropagation(); handleMediaDownload(item, index); }}
            >
              {downloadingIndex === index ? '…' : <Download size={15} />}
            </button>
          </div>
        </div>
      );
    }

    if (item.type === 'audio') {
      return (
        <div key={item._id || index} className="chat-media-item chat-audio-item">
          <AudioPlayer
            src={url}
            isOwn={isOwn}
            onDownload={() => handleMediaDownload(item, index)}
            downloadTitle="Download voice message"
          />
        </div>
      );
    }

    // Document / other files
    const ext = (name.match(/\.([^.]+)$/) || [])[1]?.toUpperCase() || item.type.toUpperCase();
    return (
      <a
        key={item._id || index}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="chat-media-file"
        download={name}
      >
        <span className="chat-file-icon">{fileKindIcon(name)}</span>
        <span className="chat-file-meta">
          <span className="d-block fw-medium chat-file-name">{name}</span>
          <small style={{ color: 'var(--color-text-muted)' }}>
            {ext}{item.fileSize > 0 ? ` · ${formatBytes(item.fileSize)}` : ''}
          </small>
        </span>
        <span className="chat-file-download" title="Download"><Download size={16} /></span>
      </a>
    );
  };

  const handleCopy = async () => {
    const text = [message.content, message.fileName].filter(Boolean).join('\n');
    const ok = await copyToClipboard(text);
    showToast?.(ok ? 'Copied to clipboard' : 'Copy failed', ok ? 'success' : 'error');
    setMenuOpen(false);
  };

  const handleTranslate = async (targetLanguage) => {
    if (!message.content || translating || !message._id) return;

    // Reuse an already-fetched translation for this language (no duplicate API call)
    const stored = message.translatedMessages?.find(t => t.language === targetLanguage);
    if (stored) {
      setTranslation({ text: stored.text, language: targetLanguage, visible: true });
      setTranslateOpen(false);
      setMenuOpen(false);
      return;
    }

    setTranslateOpen(false);
    setMenuOpen(false);
    setTranslating(true);
    try {
      const res = await axios.post(`${API_BASE}/api/translation/translate-message`, {
        messageId: message._id,
        targetLanguage
      });
      if (!res.data?.translatedText) {
        throw new Error('Empty translation received');
      }
      setTranslation({ text: res.data.translatedText, language: targetLanguage, visible: true });
    } catch (e) {
      showToast?.(e.response?.data?.message || 'Translation failed. Please try again.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  const renderMessageContent = () => {
    const hasText = message.content && message.content.trim().length > 0;

    if (sticker) {
      return <div className="chat-sticker">{message.content.trim()}</div>;
    }

    if (mediaItems.length === 0) {
      if (message.messageType === 'text' || !message.messageType) {
        return <p className="mb-0"><LinkifiedText text={message.content} /></p>;
      }
      return <p className="mb-0"><LinkifiedText text={message.content || 'Unsupported message type'} /></p>;
    }

    return (
      <div>
        {mediaItems.length === 1 ? (
          renderMediaItem(mediaItems[0], 0)
        ) : (
          <div className="chat-media-grid">
            {mediaItems.map((item, i) => renderMediaItem(item, i))}
          </div>
        )}
        {hasText && <p className="mb-0 mt-2 chat-media-caption"><LinkifiedText text={message.content} /></p>}
      </div>
    );
  };

  const renderSharedPost = () => {
    const sp = message.sharedPost;
    if (!sp) return null;
    return (
      <div className="shared-post-card">
        <div className="shared-post-header">
          <Megaphone size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          Shared post{sp.title ? ` — ${sp.title}` : ''}
        </div>
        {sp.excerpt && <div className="shared-post-excerpt">{sp.excerpt}</div>}
      </div>
    );
  };

  return (
    <>
    <div
      className={`d-flex mb-3 slide-in ${isOwn ? 'justify-content-end' : 'justify-content-start'}`}
      onMouseEnter={() => setShowReactionsBar(true)}
      onMouseLeave={() => setShowReactionsBar(false)}
    >
      {!isOwn && showAvatar && (
        <div 
          className="rounded-circle d-flex align-items-center justify-content-center me-2 overflow-hidden"
          style={{
            width: '32px',
            height: '32px',
            backgroundColor: 'var(--color-accent)',
            fontSize: '0.8rem',
            fontWeight: 'bold',
            flexShrink: 0
          }}
        >
          {message.sender.avatar ? (
            <img
              src={mediaUrl(message.sender.avatar)}
              alt={message.sender.username}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            message.sender.username.charAt(0).toUpperCase()
          )}
        </div>
      )}
      
      {!isOwn && !showAvatar && (
        <div style={{ width: '40px', flexShrink: 0 }} />
      )}

      <div 
        className={`position-relative message-bubble ${!showAvatar ? 'merge-glow' : ''}`}
        style={{
          maxWidth: '70%',
          backgroundColor: isOwn ? 'var(--color-sent-bubble)' : 'var(--color-received-bubble)',
          borderRadius: 'var(--border-radius-lg)',
          padding: 'var(--spacing-sm) var(--spacing-md)',
          boxShadow: 'var(--shadow-sm)',
          wordBreak: 'break-word'
        }}
      >
        {message.isForwarded && (
          <div className="forwarded-label">
            <Forward size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
            Forwarded{message.forwardedFrom?.username ? ` · ${message.forwardedFrom.username}` : ''}
          </div>
        )}
        {renderSharedPost()}
        {renderMessageContent()}

        {translating && (
          <div className="translation-loading">
            <span className="spinner-border spinner-border-sm me-1" style={{ width: '0.7rem', height: '0.7rem' }} />
            Translating…
          </div>
        )}
        {translation?.visible && translation.text && (
          <div className="message-translation">
            <span className="translation-lang">{LANGUAGES[translation.language] || translation.language}</span>
            <span className="translation-text">{translation.text}</span>
            <button
              className="translation-hide"
              title="Hide translation (show original only)"
              onClick={() => setTranslation(t => ({ ...t, visible: false }))}
            >
              <X size={12} />
            </button>
          </div>
        )}
        {message.content && !translation?.visible && message.translatedMessages?.length > 0 && (
          <button
            className="translation-show-link"
            onClick={() => setTranslation(t => t ? { ...t, visible: true } : {
              text: message.translatedMessages[message.translatedMessages.length - 1].text,
              language: message.translatedMessages[message.translatedMessages.length - 1].language,
              visible: true
            })}
          >
            <Languages size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Show translation
          </button>
        )}

        <div 
          className="d-flex align-items-center justify-content-end mt-1"
          style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}
        >
          <span className="me-1">{formatTime(message.createdAt)}</span>
          {isOwn && (
            <span style={{ fontSize: '0.7rem' }}>
              {getStatusIcon(message.status)}
            </span>
          )}
          {isOwn && message.deliveryChannel === 'push' && (
            <span className="external-badge ms-1" title={`Delivered via ${message.deliveryChannel} (${message.routingStatus})`}>
              ✦ external
            </span>
          )}
          {/* Message actions menu */}
          <div className="msg-menu-wrap">
            <button
              className="msg-menu-btn"
              title="Message options"
              onClick={(e) => { e.stopPropagation(); setMenuOpen(o => !o); setTranslateOpen(false); }}
            >
              <MoreVertical size={15} />
            </button>
            {menuOpen && (
              <>
              <div className="msg-menu-backdrop" onClick={() => { setMenuOpen(false); setTranslateOpen(false); }} />
              <div className="msg-menu" onClick={(e) => e.stopPropagation()}>
                {message.content && (
                  <button className="msg-menu-item" onClick={handleCopy}>
                    <Copy size={14} /> Copy
                  </button>
                )}
                {message.content && (
                  <button
                    className="msg-menu-item"
                    onClick={() => setTranslateOpen(t => !t)}
                  >
                    <Languages size={14} /> Translate {translateOpen ? '▴' : '▾'}
                  </button>
                )}
                {translateOpen && message.content && (
                  <div className="msg-menu translate-submenu">
                    {Object.entries(LANGUAGES).map(([code, name]) => (
                      <button
                        key={code}
                        className="msg-menu-item"
                        onClick={() => handleTranslate(code)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                <button className="msg-menu-item" onClick={() => { setMenuOpen(false); setShowForward(true); }}>
                  <Forward size={14} /> Forward
                </button>
                {isOwn && (
                  <button
                    className="msg-menu-item text-danger"
                    onClick={() => { setMenuOpen(false); setShowDeleteConfirm(true); }}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
              </>
            )}
          </div>
        </div>

        {/* Reactions display */}
        {Object.keys(reactionCounts).length > 0 && (
          <div
            className="d-flex align-items-center gap-1 mt-1"
            style={{ position: 'absolute', bottom: '-14px', right: isOwn ? '0' : 'auto', left: isOwn ? 'auto' : '0' }}
          >
            {Object.entries(reactionCounts).map(([emoji, count]) => (
              <div
                key={emoji}
                className="reaction-chip"
                title={`${count} ${emoji}`}
                onClick={() => handleToggleReaction(emoji)}
              >
                {emoji} <span style={{ fontSize: '10px' }}>{count}</span>
              </div>
            ))}
          </div>
        )}

        {/* Quick reaction bar */}
        {showReactionsBar && (
          <div
            className="d-flex gap-2 studio-glow"
            style={{
              position: 'absolute',
              top: '-28px',
              right: isOwn ? '0' : 'auto',
              left: isOwn ? 'auto' : '0',
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: '999px',
              padding: '4px 8px',
              boxShadow: 'var(--shadow-md)'
            }}
          >
            <span key={burstKey} className="spark-burst" />
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={(ev) => {
                  ev.stopPropagation();
                  handleToggleReaction(e);
                }}
                className="btn btn-sm p-0"
                style={{
                  border: 'none',
                  background: 'transparent',
                  lineHeight: 1,
                  fontSize: '16px'
                }}
                title={e}
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>

    {lightboxIndex !== null && mediaItems[lightboxIndex] && (
      <MediaLightbox
        item={{
          ...mediaItems[lightboxIndex],
          apiDownloadPath: `/api/messages/media/${message._id}/${lightboxIndex}/download`
        }}
        index={lightboxIndex}
        total={mediaItems.length}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(dir) => {
          const next = (lightboxIndex + dir + mediaItems.length) % mediaItems.length;
          setLightboxIndex(next);
        }}
      />
    )}

    {showForward && (
      <ForwardModal
        messageId={message._id}
        preview={
          <div>
            {message.isForwarded && (
              <div className="forwarded-label">
                <Forward size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                Forwarded
              </div>
            )}
            {message.content || message.fileName || 'Media message'}
          </div>
        }
        onClose={() => setShowForward(false)}
        onDone={(count) => {
          setShowForward(false);
          showToast?.(`Forwarded to ${count} ${count === 1 ? 'chat' : 'chats'}`);
        }}
      />
    )}

    {showDeleteConfirm && (
      <div
        className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
        style={{ backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 2000 }}
        onClick={() => !deleting && setShowDeleteConfirm(false)}
      >
        <div
          className="p-4 rounded-4"
          style={{
            backgroundColor: 'var(--color-card-background)',
            maxWidth: '340px',
            width: '90%',
            boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <h6 style={{ color: 'var(--color-text-primary)' }}>Delete message?</h6>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
            This will permanently delete the message for <strong>everyone</strong> in this chat.
          </p>
          <div className="d-flex justify-content-end gap-2">
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setShowDeleteConfirm(false)}
              disabled={deleting}
            >
              Cancel
            </button>
            <button
              className="btn btn-sm"
              onClick={handleDeleteMessage}
              disabled={deleting}
              style={{ backgroundColor: '#dc3545', color: '#fff', border: 'none' }}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
};

export default MessageBubble;
