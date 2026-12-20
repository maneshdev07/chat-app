import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Modal, Button } from 'react-bootstrap';

const OUTPUT_SIZE = 400;
const VIEW_SIZE = 280;

// Simple drag-to-pan + zoom square cropper → outputs a 400x400 JPEG File
const ImageCropModal = ({ imageSrc, onConfirm, onClose }) => {
  // Shrink the crop view on narrow screens so it never overflows the modal
  const viewSize = Math.min(VIEW_SIZE, Math.max(200, (typeof window !== 'undefined' ? window.innerWidth : 375) - 96));
  const [img, setImg] = useState(null); // {w,h,el}
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const el = new Image();
    el.onload = () => setImg({ w: el.naturalWidth, h: el.naturalHeight, el });
    el.src = imageSrc;
  }, [imageSrc]);

  // Base scale fits the image inside the view; zoom multiplies it
  const baseScale = img ? Math.max(viewSize / img.w, viewSize / img.h) : 1;
  const scale = baseScale * zoom;
  const dispW = img ? img.w * scale : 0;
  const dispH = img ? img.h * scale : 0;

  // Clamp offset so the image always covers the view
  const clamp = useCallback((o) => {
    const maxX = Math.max(0, (dispW - viewSize) / 2);
    const maxY = Math.max(0, (dispH - viewSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, o.x)),
      y: Math.min(maxY, Math.max(-maxY, o.y))
    };
  }, [dispW, dispH, viewSize]);

  useEffect(() => {
    setOffset(clamp(offset));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, img]);

  const onPointerDown = (e) => {
    setDragging(true);
    dragStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    setOffset(clamp({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y }));
  };
  const onPointerUp = () => setDragging(false);

  const handleConfirm = () => {
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');

    // Visible region in source-image pixels
    const visW = viewSize / scale;
    const visH = viewSize / scale;
    const sx = img.w / 2 - offset.x / scale - visW / 2;
    const sy = img.h / 2 - offset.y / scale - visH / 2;

    ctx.drawImage(img.el, sx, sy, visW, visH, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onConfirm?.(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  };

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>Adjust profile picture</Modal.Title>
      </Modal.Header>
      <Modal.Body className="text-center">
        <div
          ref={containerRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          style={{
            width: viewSize,
            height: viewSize,
            margin: '0 auto',
            borderRadius: '50%',
            overflow: 'hidden',
            position: 'relative',
            cursor: dragging ? 'grabbing' : 'grab',
            background: '#e9ecef',
            touchAction: 'none',
            border: '3px solid var(--color-primary, #6366f1)'
          }}
        >
          {img && (
            <img
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: dispW,
                height: dispH,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                userSelect: 'none',
                pointerEvents: 'none'
              }}
            />
          )}
        </div>

        <div className="d-flex align-items-center gap-2 mt-3 px-4">
          <span style={{ fontSize: '0.85rem' }}>🔍</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            style={{ flex: 1 }}
            aria-label="Zoom"
          />
        </div>
        <small className="text-muted d-block mt-1">Drag to reposition · use slider to zoom</small>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>Cancel</Button>
        <Button
          onClick={handleConfirm}
          style={{
            backgroundColor: 'var(--color-primary, #6366f1)',
            borderColor: 'var(--color-primary, #6366f1)'
          }}
        >
          Save picture
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ImageCropModal;
