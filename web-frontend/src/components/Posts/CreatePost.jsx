import React, { useState, useRef } from 'react';
import { Modal, Form, Button, Alert, ProgressBar } from 'react-bootstrap';
import { ACCEPTED_MEDIA, isImageFile, isVideoFile, formatBytes } from '../../utils/media';
import CameraCapture from '../Chat/CameraCapture';
import { Images, Camera, Rocket, X, Mic } from 'lucide-react';
import VoiceRecorder from '../Chat/VoiceRecorder';
import AudioPlayer from '../Chat/AudioPlayer';

const MAX_FILES = 10;

const CreatePost = ({ onSubmit, onClose }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaFiles, setMediaFiles] = useState([]); // {file, previewUrl}
  const [showCamera, setShowCamera] = useState(false);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const valid = selected.filter(f => isImageFile(f) || isVideoFile(f));
    if (valid.length !== selected.length) {
      setError('Only JPG, PNG, WEBP images and MP4, WEBM videos are allowed.');
    }

    setMediaFiles(prev => {
      const remaining = MAX_FILES - prev.length;
      const accepted = valid.slice(0, remaining).map(file => ({
        file,
        previewUrl: URL.createObjectURL(file),
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`
      }));
      return [...prev, ...accepted];
    });
    e.target.value = '';
  };

  const handleCameraCapture = (file) => {
    setMediaFiles(prev => {
      if (prev.length >= MAX_FILES) return prev;
      return [...prev, {
        file,
        previewUrl: URL.createObjectURL(file),
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`
      }];
    });
  };

  const handleVoiceRecorded = (file) => {
    setRecording(false);
    setMediaFiles(prev => {
      if (prev.length >= MAX_FILES) return prev;
      return [...prev, {
        file,
        previewUrl: URL.createObjectURL(file),
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`
      }];
    });
  };

  const removeMedia = (id) => {
    setMediaFiles(prev => {
      const item = prev.find(m => m.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter(m => m.id !== id);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim() && mediaFiles.length === 0) {
      setError('Add a title/description or attach some media');
      return;
    }

    if (title.length > 100) {
      setError('Title must be less than 100 characters');
      return;
    }

    if (description.length > 1000) {
      setError('Description must be less than 1000 characters');
      return;
    }

    setLoading(true);
    setError('');
    setProgress(0);

    const result = await onSubmit({
      title: title.trim(),
      description: description.trim(),
      mediaFiles
    }, setProgress);

    setLoading(false);
    setProgress(0);

    if (result.success) {
      mediaFiles.forEach(m => URL.revokeObjectURL(m.previewUrl));
      setTitle('');
      setDescription('');
      setMediaFiles([]);
      onClose();
    } else {
      setError(result.message || 'Failed to create post');
    }
  };

  return (
    <Modal
      show={true}
      onHide={onClose}
      centered
      size="lg"
    >
      <Modal.Header
        closeButton
        style={{
          backgroundColor: 'var(--color-card-background)',
          borderBottom: '1px solid var(--color-border)',
          borderRadius: 'var(--border-radius-xl) var(--border-radius-xl) 0 0'
        }}
      >
        <Modal.Title style={{ color: 'var(--color-text-primary)', fontWeight: '600' }}>
          ✨ Create New Post
        </Modal.Title>
      </Modal.Header>

      <Modal.Body
        style={{
          backgroundColor: 'var(--color-card-background)',
          padding: 'var(--spacing-xl)'
        }}
      >
        {error && (
          <Alert variant="danger" className="mb-3">{error}</Alert>
        )}

        <Form onSubmit={handleSubmit}>
          {/* Media picker */}
          <Form.Group className="mb-3">
            <input
              type="file"
              ref={fileInputRef}
              accept={ACCEPTED_MEDIA}
              multiple
              style={{ display: 'none' }}
              onChange={handleFilesSelected}
            />
            <div className="d-flex gap-2 flex-wrap">
              <Button
                type="button"
                variant="outline-secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || mediaFiles.length >= MAX_FILES}
                style={{
                  borderRadius: 'var(--border-radius-lg)',
                  border: '1px dashed var(--color-border)',
                  color: 'var(--color-text-secondary)',
                  padding: 'var(--spacing-sm) var(--spacing-md)'
                }}
              >
                <Images size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                Add Photos & Videos ({mediaFiles.length}/{MAX_FILES})
              </Button>
              <Button
                type="button"
                variant="outline-secondary"
                onClick={() => setShowCamera(true)}
                disabled={loading || mediaFiles.length >= MAX_FILES}
                title="Take a photo with your camera"
                style={{
                  borderRadius: 'var(--border-radius-lg)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-secondary)',
                  padding: 'var(--spacing-sm) var(--spacing-md)'
                }}
              >
                <Camera size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                Camera
              </Button>
              <Button
                type="button"
                variant="outline-secondary"
                onClick={() => setRecording(r => !r)}
                disabled={loading || mediaFiles.length >= MAX_FILES}
                title="Record a voice post"
                style={{
                  borderRadius: 'var(--border-radius-lg)',
                  border: recording ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
                  color: recording ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                  padding: 'var(--spacing-sm) var(--spacing-md)'
                }}
              >
                <Mic size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                Voice
              </Button>
            </div>
            <Form.Text style={{ color: 'var(--color-text-muted)', display: 'block', marginTop: 4 }}>
              JPG, PNG, WEBP images · MP4, WEBM videos · or record a voice post
            </Form.Text>
          </Form.Group>

          {/* Voice recorder */}
          {recording && (
            <div className="mb-3">
              <VoiceRecorder
                onSend={handleVoiceRecorded}
                onCancel={() => setRecording(false)}
                sendLabel="Add to post"
              />
            </div>
          )}

          {/* Media previews */}
          {mediaFiles.length > 0 && (
            <div className="media-preview-grid mb-3">
              {mediaFiles.map(item => (
                <div key={item.id} className="media-preview-item">
                  {item.file.type.startsWith('audio/') ? (
                    <div className="media-preview-audio">
                      <AudioPlayer src={item.previewUrl} compact />
                    </div>
                  ) : isImageFile(item.file) ? (
                    <img src={item.previewUrl} alt={item.file.name} />
                  ) : (
                    <video src={item.previewUrl} muted />
                  )}
                  <button
                    type="button"
                    className="media-preview-remove"
                    onClick={() => removeMedia(item.id)}
                    aria-label="Remove"
                  >
                    <X size={12} />
                  </button>
                  <span className="media-preview-name" title={item.file.name}>
                    {item.file.name} · {formatBytes(item.file.size)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Title Field */}
          <Form.Group className="mb-3">
            <Form.Label
              style={{
                color: 'var(--color-text-primary)',
                fontWeight: '500',
                marginBottom: 'var(--spacing-sm)'
              }}
            >
              Post Title
            </Form.Label>
            <Form.Control
              type="text"
              placeholder="What's on your mind?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              style={{
                borderRadius: 'var(--border-radius-lg)',
                border: '1px solid var(--color-border)',
                padding: 'var(--spacing-sm) var(--spacing-md)',
                fontSize: '1rem',
                backgroundColor: 'var(--color-background)'
              }}
            />
            <Form.Text style={{ color: 'var(--color-text-muted)' }}>
              {title.length}/100 characters
            </Form.Text>
          </Form.Group>

          {/* Description Field */}
          <Form.Group className="mb-4">
            <Form.Label
              style={{
                color: 'var(--color-text-primary)',
                fontWeight: '500',
                marginBottom: 'var(--spacing-sm)'
              }}
            >
              Description
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={5}
              placeholder="Share your thoughts in detail..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              style={{
                borderRadius: 'var(--border-radius-lg)',
                border: '1px solid var(--color-border)',
                padding: 'var(--spacing-md)',
                fontSize: '1rem',
                backgroundColor: 'var(--color-background)',
                resize: 'vertical',
                minHeight: '100px'
              }}
            />
            <Form.Text style={{ color: 'var(--color-text-muted)' }}>
              {description.length}/1000 characters
            </Form.Text>
          </Form.Group>

          {/* Upload progress */}
          {loading && progress > 0 && (
            <div className="mb-3">
              <div className="d-flex justify-content-between mb-1">
                <small style={{ color: 'var(--color-text-muted)' }}>Uploading media…</small>
                <small style={{ color: 'var(--color-primary)' }}>{progress}%</small>
              </div>
              <ProgressBar
                now={progress}
                animated
                style={{ height: 8, borderRadius: 999 }}
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="d-flex justify-content-end gap-2">
            <Button
              variant="outline-secondary"
              onClick={onClose}
              disabled={loading}
              style={{
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-secondary)',
                borderRadius: 'var(--border-radius-lg)',
                padding: 'var(--spacing-sm) var(--spacing-lg)'
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || (!title.trim() && !description.trim() && mediaFiles.length === 0)}
              style={{
                backgroundColor: 'var(--color-primary)',
                borderColor: 'var(--color-primary)',
                borderRadius: 'var(--border-radius-lg)',
                padding: 'var(--spacing-sm) var(--spacing-lg)',
                fontWeight: 600,
                color: '#1A1405'
              }}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                  {mediaFiles.length > 0 ? 'Publishing…' : 'Creating…'}
                </>
              ) : (
                <>
                  <Rocket size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                  Create Post
                </>
              )}
            </Button>
          </div>
        </Form>
      </Modal.Body>

      {showCamera && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setShowCamera(false)}
        />
      )}
    </Modal>
  );
};

export default CreatePost;
