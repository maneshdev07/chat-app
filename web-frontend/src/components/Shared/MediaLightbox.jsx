import React, { useEffect } from 'react';
import { Modal } from 'react-bootstrap';
import { mediaUrl, downloadFile, formatBytes } from '../../utils/media';
import { Download, X, ChevronLeft, ChevronRight } from 'lucide-react';

const MediaLightbox = ({ item, index = 0, total = 1, onClose, onNavigate }) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft') onNavigate?.(-1);
      if (e.key === 'ArrowRight') onNavigate?.(1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, onNavigate]);

  if (!item) return null;

  const url = mediaUrl(item.url);
  const isVideo = item.type === 'video';
  const name = item.originalName || url.split('/').pop() || 'media';

  const handleDownload = () => {
    // Prefer the authenticated download endpoint when an apiDownloadPath is provided
    const apiPath = item.apiDownloadPath;
    if (apiPath) {
      downloadFile(apiPath, name);
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  return (
    <Modal
      show
      onHide={onClose}
      centered
      size="xl"
      className="media-lightbox"
      contentClassName="media-lightbox-content"
    >
      <div className="lightbox-toolbar">
        <span className="lightbox-filename" title={name}>
          {name} {item.fileSize ? `· ${formatBytes(item.fileSize)}` : ''}
        </span>
        <div className="d-flex align-items-center gap-2">
          {total > 1 && (
            <>
              <button className="lightbox-btn" onClick={() => onNavigate?.(-1)} aria-label="Previous"><ChevronLeft size={18} /></button>
              <span className="lightbox-counter">{index + 1} / {total}</span>
              <button className="lightbox-btn" onClick={() => onNavigate?.(1)} aria-label="Next"><ChevronRight size={18} /></button>
            </>
          )}
          <button className="lightbox-btn" onClick={handleDownload} aria-label="Download" title="Download">
            <Download size={16} />
          </button>
          <button className="lightbox-btn" onClick={onClose} aria-label="Close" title="Close"><X size={17} /></button>
        </div>
      </div>

      <div className="lightbox-stage" onClick={onClose}>
        {isVideo ? (
          <video
            src={url}
            controls
            autoPlay
            playsInline
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '100%', maxHeight: '75vh', borderRadius: 12 }}
          />
        ) : (
          <img
            src={url}
            alt={name}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 12 }}
          />
        )}
      </div>
    </Modal>
  );
};

export default MediaLightbox;
