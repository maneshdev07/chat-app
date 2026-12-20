import React, { useEffect, useRef } from 'react';
import { FileText, Mic, Smile, Camera, Image as ImageIcon, Plus } from 'lucide-react';

// "+" attachment menu: Document, Voice, Emoji, Camera, Gallery.
// Hidden file inputs are rendered by the parent; this menu just triggers callbacks.
const AttachmentMenu = ({ open, onToggle, onClose, onPick }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
      document.removeEventListener('keydown', esc);
    };
  }, [open, onClose]);

  const items = [
    { key: 'document', icon: FileText, label: 'Document', color: '#38BDF8', onClick: () => onPick('document') },
    { key: 'voice', icon: Mic, label: 'Voice', color: '#22C55E', onClick: () => onPick('voice') },
    { key: 'emoji', icon: Smile, label: 'Emoji', color: '#F5D76E', onClick: () => onPick('emoji') },
    { key: 'camera', icon: Camera, label: 'Camera', color: '#F472B6', onClick: () => onPick('camera') },
    { key: 'gallery', icon: ImageIcon, label: 'Gallery', color: '#A78BFA', onClick: () => onPick('gallery') },
  ];

  return (
    <div className="attach-menu-wrap" ref={ref}>
      <button
        type="button"
        className={`chat-icon-btn attach-plus-btn ${open ? 'active' : ''}`}
        onClick={onToggle}
        disabled={false}
        title="Add attachment"
        aria-label="Add attachment"
        aria-expanded={open}
      >
        <Plus size={20} />
      </button>

      {open && (
        <div className="attach-menu" role="menu">
          {items.map(({ key, icon: Icon, label, color, onClick }) => (
            <button
              key={key}
              type="button"
              className="attach-menu-item"
              role="menuitem"
              onClick={() => { onClick(); onClose(); }}
            >
              <span className="attach-menu-icon" style={{ backgroundColor: `${color}22`, color }}>
                <Icon size={18} />
              </span>
              <span className="attach-menu-label">{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default AttachmentMenu;
