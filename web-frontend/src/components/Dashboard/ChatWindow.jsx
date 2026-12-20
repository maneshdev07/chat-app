import React, { useState, useEffect, useRef } from 'react';
import { Button, Dropdown, ProgressBar } from 'react-bootstrap';
import { ArrowLeft, MoreVertical, SendHorizontal, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import MessageBubble from './MessageBubble';
import axios from 'axios';
import { initDB, saveConversationMessages, getConversationMessages, makeConversationKey } from '../../utils/offlineCache';
import { ACCEPTED_MEDIA, DOCUMENT_MIMES, DOCUMENT_EXTENSIONS, isImageFile, isVideoFile, isDocumentFile, getFileKind, fileKindIcon, formatBytes, mediaUrl } from '../../utils/media';
import CameraCapture from '../Chat/CameraCapture';
import EmojiStickerPanel from '../Chat/EmojiStickerPanel';
import AttachmentMenu from '../Chat/AttachmentMenu';
import VoiceRecorder from '../Chat/VoiceRecorder';

const ChatWindow = ({ selectedUser, onBack, onViewProfile }) => {
  const { user } = useAuth();
  const { sendMessage, messages, setMessages, typingUsers, sendTyping, onlineUsers } = useSocket();
  const [newMessage, setNewMessage] = useState('');
  const [conversationMessages, setConversationMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [recipientAutoTranslate, setRecipientAutoTranslate] = useState(false);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [showTranslatingHint, setShowTranslatingHint] = useState(false);
  const [recipientPreferredLanguage, setRecipientPreferredLanguage] = useState('en');
  const [pendingFiles, setPendingFiles] = useState([]); // {file, previewUrl, id}
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [activePanel, setActivePanel] = useState(null); // 'emoji' | null
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mediaInputRef = useRef(null);
  const docInputRef = useRef(null);
  const messageInputRef = useRef(null);

  useEffect(() => {
    if (selectedUser) {
      initDB();
      fetchRecipientSettings();
      fetchMessages();
    }
    // Clear pending attachments when switching conversations
    setPendingFiles(prev => {
      prev.forEach(f => URL.revokeObjectURL(f.previewUrl));
      return [];
    });
    setUploadError('');
    setRecording(false);
    setAttachMenuOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser]);

  const fetchRecipientSettings = async () => {
    try {
      const response = await axios.get(`http://localhost:5000/api/users/${selectedUser._id}`);
      setRecipientAutoTranslate(response.data.user?.autoTranslate ?? false);
      setRecipientPreferredLanguage(response.data.user?.preferredLanguage || 'en');
    } catch (error) {
      console.error('Error fetching recipient settings:', error);
    }
  };

  useEffect(() => {
    // Filter messages for current conversation (dedupe by _id — REST + socket can both deliver)
    const seen = new Set();
    const filteredMessages = messages.filter(msg => {
      const inConv =
        (msg.sender._id === user._id && msg.receiver._id === selectedUser._id) ||
        (msg.sender._id === selectedUser._id && msg.receiver._id === user._id);
      if (!inConv) return false;
      if (seen.has(msg._id)) return false;
      seen.add(msg._id);
      return true;
    });
    setConversationMessages(filteredMessages);
  }, [messages, selectedUser, user]);

  useEffect(() => {
    scrollToBottom();
  }, [conversationMessages]);

  // Collapse the input back to one line after the message is sent/cleared
  useEffect(() => {
    if (!newMessage && messageInputRef.current) {
      messageInputRef.current.style.height = 'auto';
    }
  }, [newMessage]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`http://localhost:5000/api/messages/conversation/${selectedUser._id}`);
      const msgs = response.data.messages;
      setConversationMessages(msgs);
      setUsingOfflineCache(false);

      // Merge history into the shared socket message store so it persists in the UI
      setMessages(prev => {
        const seen = new Set(prev.map(m => m._id));
        const merged = [...prev];
        msgs.forEach(m => { if (!seen.has(m._id)) merged.push(m); });
        return merged;
      });

      // Save to offline cache
      const cacheKey = makeConversationKey(user._id, selectedUser._id);
      saveConversationMessages(cacheKey, msgs).catch(() => {});
      
      // Mark messages as read
      await axios.put(`http://localhost:5000/api/messages/mark-read/${selectedUser._id}`);
    } catch (error) {
      console.error('Error fetching messages:', error);
      // Load from offline cache if available
      try {
        const cacheKey = makeConversationKey(user._id, selectedUser._id);
        const cached = await getConversationMessages(cacheKey);
        if (cached && cached.length > 0) {
          setConversationMessages(cached);
          setUsingOfflineCache(true);
        }
      } catch (e) {
        // no-op
      }
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (pendingFiles.length > 0 || newMessage.trim()) {
      sendMediaMessage();

      // Subtle translating hint if recipient prefers a different language
      if (
        recipientAutoTranslate &&
        user?.preferredLanguage &&
        recipientPreferredLanguage &&
        user.preferredLanguage !== recipientPreferredLanguage
      ) {
        setShowTranslatingHint(true);
        setTimeout(() => setShowTranslatingHint(false), 1200);
      }
    }
  };

  const handleTyping = (e) => {
    setNewMessage(e.target.value);
    
    if (!isTyping) {
      setIsTyping(true);
      sendTyping(selectedUser._id, true);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      sendTyping(selectedUser._id, false);
    }, 1000);
  };

  const handleMediaSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0 || !selectedUser) return;

    const valid = selected.filter(f => ['image', 'video', 'document'].includes(getFileKind(f)));
    if (valid.length !== selected.length) {
      setUploadError('Unsupported file. Allowed: photos, videos (MP4/WEBM/MOV/M4V) and documents (PDF, DOC, XLS, PPT, TXT).');
    } else {
      setUploadError('');
    }

    setPendingFiles(prev => [
      ...prev,
      ...valid.map(file => ({
        file,
        previewUrl: (isImageFile(file) || isVideoFile(file)) ? URL.createObjectURL(file) : null,
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`
      }))
    ]);
  };

  const handleCameraCapture = (file) => {
    setPendingFiles(prev => [
      ...prev,
      {
        file,
        previewUrl: URL.createObjectURL(file),
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`
      }
    ]);
  };

  const handleAttachPick = (key) => {
    setActivePanel(null);
    if (key === 'document') docInputRef.current?.click();
    else if (key === 'gallery') mediaInputRef.current?.click();
    else if (key === 'camera') setShowCamera(true);
    else if (key === 'emoji') setActivePanel('emoji');
    else if (key === 'voice') setRecording(true);
  };

  const handleVoiceSend = (file) => {
    setRecording(false);
    sendMediaMessage(file);
  };

  const insertEmojiAtCursor = (emoji) => {
    const input = messageInputRef.current;
    const start = input?.selectionStart ?? newMessage.length;
    const end = input?.selectionEnd ?? newMessage.length;
    const next = newMessage.slice(0, start) + emoji + newMessage.slice(end);
    setNewMessage(next);
    // Restore cursor after the inserted emoji
    requestAnimationFrame(() => {
      if (input) {
        input.style.height = 'auto';
        input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
        input.focus();
        const pos = start + emoji.length;
        input.setSelectionRange(pos, pos);
      }
    });
  };

  const handlePanelPick = ({ type, value }) => {
    if (!selectedUser) return;
    if (type === 'emoji') {
      insertEmojiAtCursor(value);
    } else if (type === 'sticker') {
      // Stickers send immediately as an emoji message
      sendMessage(selectedUser._id, value, 'text');
      setActivePanel(null);
    }
  };

  const handleClearChat = async () => {
    if (!selectedUser || clearing) return;
    setClearing(true);
    try {
      await axios.delete(`http://localhost:5000/api/messages/clear/${selectedUser._id}`);
      setConversationMessages([]);
      setShowClearConfirm(false);
    } catch (error) {
      console.error('Clear chat error:', error);
    } finally {
      setClearing(false);
    }
  };

  const removePendingFile = (id) => {
    setPendingFiles(prev => {
      const item = prev.find(f => f.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter(f => f.id !== id);
    });
  };

  const clearPendingFiles = () => {
    pendingFiles.forEach(f => { if (f.previewUrl) URL.revokeObjectURL(f.previewUrl); });
    setPendingFiles([]);
  };

  const sendMediaMessage = async (voiceFile = null) => {
    const caption = newMessage.trim();
    // Voice messages send immediately with just the recorded file (+ optional caption)
    const files = voiceFile ? [voiceFile] : pendingFiles.map(p => p.file);
    if ((!caption && files.length === 0) || !selectedUser || uploading) return;

    const text = caption;
    const hadFiles = files.length > 0;

    if (hadFiles) {
      const formData = new FormData();
      formData.append('receiverId', selectedUser._id);
      if (text) formData.append('content', text);
      files.forEach(f => formData.append('files', f));

      setUploading(true);
      setUploadProgress(0);
      setUploadError('');

      try {
        const response = await axios.post('http://localhost:5000/api/messages/send-file', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (e.total) setUploadProgress(Math.round((e.loaded * 100) / e.total));
          }
        });

        // Ensure the message appears even if the socket event is delayed/missed
        const sent = response.data.message;
        if (sent) {
          setMessages(prev => {
            if (prev.some(m => m._id === sent._id)) return prev;
            return [...prev, sent];
          });
        }

        // Voice sends don't touch other pending attachments
        if (!voiceFile) clearPendingFiles();
        setNewMessage('');
        setUploadProgress(0);
      } catch (error) {
        console.error('Error sending media:', error);
        const serverMsg = error.response?.data?.message;
        setUploadError(
          serverMsg ||
          (!error.response
            ? 'Network error — check your connection and tap send to retry.'
            : 'Failed to send media. Tap send to retry.')
        );
        // Keep pendingFiles so the user can retry (voice files are retried via recorder)
        if (voiceFile) setRecording(true);
      } finally {
        setUploading(false);
      }
    } else {
      sendMessage(selectedUser._id, text);
      setNewMessage('');
      if (isTyping) {
        sendTyping(selectedUser._id, false);
        setIsTyping(false);
      }
    }
  };

  const getOnlineStatus = () => {
    return onlineUsers.has(selectedUser._id) ? 'online' : 'offline';
  };

  const formatLastSeen = (lastSeen) => {
    const date = new Date(lastSeen);
    const now = new Date();
    const diffInMinutes = (now - date) / (1000 * 60);
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${Math.floor(diffInMinutes)}m ago`;
    
    const diffInHours = diffInMinutes / 60;
    if (diffInHours < 24) return `${Math.floor(diffInHours)}h ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <div className="chat-window-root d-flex flex-column">
      {/* Header */}
      <div 
        className="chat-header-row p-3 border-bottom d-flex align-items-center"
        style={{ 
          backgroundColor: 'var(--color-card-background)',
          borderColor: 'var(--color-border)'
        }}
      >
        <Button
          variant="link"
          className="p-0 me-3 d-md-none"
          onClick={onBack}
          aria-label="Back to conversations"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <ArrowLeft size={22} />
        </Button>
        
        <div
          className="d-flex align-items-center flex-grow-1"
          onClick={() => onViewProfile?.(selectedUser)}
          style={{ cursor: onViewProfile ? 'pointer' : 'default' }}
          title="View profile"
        >
          <div className="position-relative me-3">
            <div 
              className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden"
              style={{
                width: '45px',
                height: '45px',
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-text-primary)',
                fontWeight: 'bold'
              }}
            >
              {selectedUser?.avatar ? (
                <img
                  src={mediaUrl(selectedUser.avatar)}
                  alt={selectedUser?.username}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                selectedUser?.username?.charAt(0).toUpperCase()
              )}
            </div>
            <span 
              className={`online-indicator ${getOnlineStatus()}`}
              style={{
                position: 'absolute',
                bottom: '2px',
                right: '2px',
                border: '2px solid var(--color-surface)'
              }}
            ></span>
          </div>
          
          <div>
            <h6 className="mb-0" style={{ color: 'var(--color-text-primary)' }}>
              {selectedUser?.username}
            </h6>
            <small style={{ color: 'var(--color-text-muted)' }}>
              {getOnlineStatus() === 'online' 
                ? 'Online' 
                : `Last seen ${formatLastSeen(selectedUser?.lastSeen)}`
              }
            </small>
          </div>
        </div>

        <Dropdown>
          <Dropdown.Toggle
            variant="link"
            className="p-0 border-0"
            aria-label="Chat options"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <MoreVertical size={20} />
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Item onClick={() => setShowClearConfirm(true)}>
              🧹 Clear Chat History
            </Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item className="text-danger">Block User</Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>

      {/* Messages Area */}
      <div 
        className="chat-messages-area flex-grow-1 p-3"
        style={{ 
          overflowY: 'auto',
          backgroundColor: 'var(--color-background)'
        }}
      >
        {loading ? (
          <div className="text-center p-4">
            <div className="spinner-border" style={{ color: 'var(--color-primary)' }} />
          </div>
        ) : conversationMessages.length === 0 ? (
          <div className="text-center p-4">
            <div 
              style={{ 
                fontSize: '3rem', 
                color: 'var(--color-text-muted)',
                marginBottom: 'var(--spacing-md)'
              }}
            >
              👋
            </div>
            <p style={{ color: 'var(--color-text-muted)' }}>
              Start a conversation with {selectedUser?.username}
            </p>
          </div>
        ) : (
          <>
            {usingOfflineCache && (
              <div className="text-center mb-3">
                <small style={{ color: 'var(--color-text-muted)' }}>
                  Viewing cached messages (offline)
                </small>
              </div>
            )}
            {recipientAutoTranslate && (
              <div className="alert alert-info d-flex align-items-center mb-3" style={{ borderRadius: 'var(--border-radius-lg)', backgroundColor: 'rgba(165, 180, 252, 0.1)', borderColor: 'var(--color-primary)' }}>
                <span style={{ marginRight: '8px' }}>🌐</span>
                <small style={{ color: 'var(--color-text-secondary)' }}>
                  <strong>{selectedUser?.username}</strong> has auto-translate enabled. Messages will be translated to their preferred language.
                </small>
              </div>
            )}
            {conversationMessages.map((message, index) => (
              <MessageBubble
                key={message._id}
                message={message}
                isOwn={message.sender._id === user._id}
                showAvatar={
                  index === 0 ||
                  conversationMessages[index - 1].sender._id !== message.sender._id
                }
              />
            ))}
            
            {/* Typing Indicator */}
            {typingUsers.get(selectedUser._id) && (
              <div className="d-flex align-items-center mb-3">
                <div 
                  className="rounded-circle d-flex align-items-center justify-content-center me-2"
                  style={{
                    width: '32px',
                    height: '32px',
                    backgroundColor: 'var(--color-accent)',
                    fontSize: '0.8rem',
                    fontWeight: 'bold'
                  }}
                >
                  {selectedUser?.username?.charAt(0).toUpperCase()}
                </div>
                <div 
                  className="px-3 py-2"
                  style={{
                    backgroundColor: 'var(--color-received-bubble)',
                    borderRadius: 'var(--border-radius-lg)',
                    boxShadow: 'var(--shadow-sm)'
                  }}
                >
                  <div className="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Message Input */}
      <div 
        className="p-3 border-top"
        style={{ 
          backgroundColor: 'var(--color-card-background)',
          borderColor: 'var(--color-border)'
        }}
      >
        {/* Pending media preview */}
        {pendingFiles.length > 0 && (
          <div className="chat-pending-media mb-2">
            {pendingFiles.map(item => (
              <div key={item.id} className="chat-pending-item">
                {item.previewUrl && isImageFile(item.file) ? (
                  <img src={item.previewUrl} alt={item.file.name} />
                ) : item.previewUrl && isVideoFile(item.file) ? (
                  <video src={item.previewUrl} muted />
                ) : (
                  <div className="chat-pending-doc">
                    <span style={{ fontSize: '1.4rem' }}>{fileKindIcon(item.file.name)}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="media-preview-remove"
                  onClick={() => removePendingFile(item.id)}
                  aria-label="Remove"
                >
                  <X size={12} />
                </button>
                <span className="chat-pending-name" title={item.file.name}>
                  {isDocumentFile(item.file) ? item.file.name : formatBytes(item.file.size)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Upload progress / error */}
        {uploading && (
          <div className="mb-2">
            <div className="d-flex justify-content-between mb-1">
              <small style={{ color: 'var(--color-text-muted)' }}>Sending media…</small>
              <small style={{ color: 'var(--color-primary)' }}>{uploadProgress}%</small>
            </div>
            <ProgressBar now={uploadProgress} animated style={{ height: 6, borderRadius: 999 }} />
          </div>
        )}
        {uploadError && !uploading && (
          <div className="mb-2">
            <small style={{ color:  'var(--color-danger)'  }}>⚠ {uploadError}</small>
          </div>
        )}

        {/* Emoji / Sticker panel */}
        {activePanel === 'emoji' && (
          <EmojiStickerPanel
            onPick={handlePanelPick}
            onClose={() => setActivePanel(null)}
          />
        )}

        {/* Voice recorder replaces the input while recording */}
        {recording ? (
          <VoiceRecorder
            onSend={handleVoiceSend}
            onCancel={() => setRecording(false)}
          />
        ) : (
        <form
          className="chat-input-form"
          onSubmit={handleSendMessage}
        >
          <div className={`typing-bar ${isTyping || newMessage || pendingFiles.length ? 'active' : ''}`}>
            <div className="chat-input-container">
              <textarea
                ref={messageInputRef}
                className="chat-input-field"
                placeholder={pendingFiles.length ? 'Add a caption…' : 'Type a message…'}
                value={newMessage}
                onChange={(e) => {
                  handleTyping(e);
                  // Auto-expand up to max-height, then scroll
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                onKeyDown={(e) => {
                  // Enter sends; Shift+Enter inserts a newline
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (newMessage.trim() || pendingFiles.length) handleSendMessage(e);
                  }
                }}
                disabled={uploading}
                rows={1}
              />

              <div className="chat-input-actions">
                <input
                  type="file"
                  ref={mediaInputRef}
                  accept={ACCEPTED_MEDIA}
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleMediaSelected}
                />

                <input
                  type="file"
                  ref={docInputRef}
                  accept={[...DOCUMENT_MIMES, ...DOCUMENT_EXTENSIONS].join(',')}
                  multiple
                  style={{ display: 'none' }}
                  onChange={handleMediaSelected}
                />

                <AttachmentMenu
                  open={attachMenuOpen}
                  onToggle={() => setAttachMenuOpen(o => !o)}
                  onClose={() => setAttachMenuOpen(false)}
                  onPick={handleAttachPick}
                />

                <button
                  type="submit"
                  className="chat-send-btn"
                  disabled={uploading || (!newMessage.trim() && pendingFiles.length === 0)}
                  title="Send message"
                  aria-label="Send message"
                >
                  {uploading ? (
                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                  ) : (
                    <SendHorizontal size={20} />
                  )}
                </button>
              </div>
            </div>
            {showTranslatingHint && (
              <small className="ms-2" style={{ color: 'var(--color-text-muted)', alignSelf: 'center' }}>
                Translating…
              </small>
            )}
          </div>
        </form>
        )}
      </div>

      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      )}

      {/* Clear chat confirmation */}
      {showClearConfirm && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 2000 }}
          onClick={() => !clearing && setShowClearConfirm(false)}
        >
          <div
            className="p-4 rounded-4"
            style={{
              backgroundColor: 'var(--color-card-background)',
              maxWidth: '360px',
              width: '90%',
              boxShadow: 'var(--shadow-lg, 0 10px 40px rgba(0,0,0,0.2))'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h6 style={{ color: 'var(--color-text-primary)' }}>Clear chat history?</h6>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              This removes the conversation from <strong>your</strong> chat list only.
              {selectedUser?.username} will still see their copy of the messages.
            </p>
            <div className="d-flex justify-content-end gap-2">
              <Button
                variant="outline-secondary"
                onClick={() => setShowClearConfirm(false)}
                disabled={clearing}
              >
                Cancel
              </Button>
              <Button
                onClick={handleClearChat}
                disabled={clearing}
                style={{
                  backgroundColor:  'var(--color-danger)' ,
                  borderColor:  'var(--color-danger)' 
                }}
              >
                {clearing ? 'Clearing…' : 'Clear chat'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatWindow;
