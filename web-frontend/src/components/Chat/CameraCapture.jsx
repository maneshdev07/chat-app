import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Modal } from 'react-bootstrap';
import {
  Camera, RefreshCw, Check, RotateCcw, X, Video,
  Square, Pause, Play, Zap, Image as ImageIcon
} from 'lucide-react';

const pickVideoMime = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4'
  ];
  return candidates.find(t => MediaRecorder.isTypeSupported(t)) || '';
};

const extForVideoMime = (mime) => {
  if (mime.includes('mp4')) return 'mp4';
  return 'webm';
};

const formatTime = (sec) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

// Full camera modal: Photo capture + Video recording with preview/retake.
// onCapture(file) receives an image/* or video/* File for the existing upload pipeline.
const CameraCapture = ({ onCapture, onClose, defaultMode = 'photo' }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const [mode, setMode] = useState(defaultMode); // 'photo' | 'video'
  const [phase, setPhase] = useState('live'); // live | preview | error
  const [stream, setStream] = useState(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [starting, setStarting] = useState(true);
  const [error, setError] = useState('');

  // photo capture
  const [captured, setCaptured] = useState(null); // dataURL
  // video recording
  const [recording, setRecording] = useState('idle'); // idle | recording | paused
  const [elapsed, setElapsed] = useState(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewFile, setPreviewFile] = useState(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  const stopTimer = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  const stopRecorder = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      // Detach handlers so aborting (close/switch/retake) doesn't trigger preview
      try { rec.onstop = null; rec.ondataavailable = null; rec.stop(); } catch (e) { /* ignore */ }
    }
    recorderRef.current = null;
    chunksRef.current = [];
  }, []);

  const stopStream = useCallback(() => {
    stopRecorder();
    stopTimer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setStream(null);
    setTorchSupported(false);
    setTorchOn(false);
  }, [stopRecorder, stopTimer]);

  const startCamera = useCallback(async (facing, withAudio) => {
    setStarting(true);
    setError('');
    setPhase('live');
    setCaptured(null);
    setPreviewUrl('');
    setPreviewFile(null);
    stopStream();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Camera is not supported on this device or browser.');
      setPhase('error');
      setStarting(false);
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: !!withAudio
      });
      streamRef.current = mediaStream;
      setStream(mediaStream);
      if (videoRef.current) videoRef.current.srcObject = mediaStream;

      // Torch support detection (rear camera only, where exposed)
      const track = mediaStream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() || {};
      setTorchSupported(!!caps.torch && facing === 'environment');
    } catch (err) {
      console.error('Camera error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Camera permission denied. Please allow camera access in your browser settings and try again.');
      } else if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError' || err.name === 'NotReadableError') {
        setError(err.name === 'NotReadableError'
          ? 'Camera is already in use by another app. Close it and try again.'
          : 'No camera found on this device.');
      } else {
        setError('Could not access the camera. Please try again.');
      }
      setPhase('error');
    } finally {
      setStarting(false);
    }
  }, [stopStream]);

  // (Re)start camera when mode or facing changes
  useEffect(() => {
    startCamera(facingMode, mode === 'video');
    return () => stopStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, facingMode]);

  // Extra cleanup on unmount
  useEffect(() => () => { stopRecorder(); stopTimer(); stopStream(); }, [stopRecorder, stopTimer, stopStream]);

  /* ---------- Photo ---------- */
  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.save();
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    setCaptured(canvas.toDataURL('image/jpeg', 0.92));
    setPhase('preview');
    stopStream();
  };

  /* ---------- Video ---------- */
  const startVideoRecording = () => {
    const mediaStream = streamRef.current;
    if (!mediaStream) return;
    const mime = pickVideoMime();
    if (!mime) {
      setError('Video recording is not supported in this browser. Try Chrome or Safari.');
      return;
    }
    try {
      const recorder = new MediaRecorder(mediaStream, { mimeType: mime });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || mime;
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        stopTimer();
        setRecording('idle');
        if (blob.size === 0) {
          setError('Recording was empty. Please try again.');
          return;
        }
        const ext = extForVideoMime(type);
        const file = new File([blob], `camera-video-${Date.now()}.${ext}`, { type });
        const url = URL.createObjectURL(blob);
        setPreviewFile(file);
        setPreviewUrl(url);
        setPhase('preview');
        stopStream();
      };
      recorder.start(500);
      setElapsed(0);
      setRecording('recording');
      timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
    } catch (err) {
      console.error('Video recording error:', err);
      setError('Could not start video recording on this device.');
    }
  };

  const togglePauseResume = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    try {
      if (recording === 'recording' && rec.state === 'recording') {
        rec.pause();
        stopTimer();
        setRecording('paused');
      } else if (recording === 'paused' && rec.state === 'paused') {
        rec.resume();
        timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
        setRecording('recording');
      }
    } catch (e) { /* pause/resume unsupported */ }
  };

  const stopVideoRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  };

  /* ---------- Common ---------- */
  const handleRetake = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewFile(null);
    setCaptured(null);
    setElapsed(0);
    setRecording('idle');
    startCamera(facingMode, mode === 'video');
  };

  const handleUseMedia = () => {
    if (mode === 'photo' && captured) {
      const byteString = atob(captured.split(',')[1]);
      const mime = captured.split(',')[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
      const blob = new Blob([ab], { type: mime });
      onCapture?.(new File([blob], `camera-${Date.now()}.jpg`, { type: mime }));
    } else if (mode === 'video' && previewFile) {
      onCapture?.(previewFile);
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    onClose?.();
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn }] });
      setTorchOn(t => !t);
    } catch (e) { /* torch unsupported */ }
  };

  const handleClose = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    stopStream();
    onClose?.();
  };

  const isRecording = recording === 'recording';
  const isPaused = recording === 'paused';

  return (
    <Modal show onHide={handleClose} centered size="lg" fullscreen="md-down" className="camera-modal">
      <Modal.Header className="camera-header">
        <div className="camera-mode-tabs">
          <button
            type="button"
            className={`camera-mode-tab ${mode === 'photo' ? 'active' : ''}`}
            onClick={() => { setMode('photo'); setPhase('live'); }}
          >
            <ImageIcon size={15} /> Photo
          </button>
          <button
            type="button"
            className={`camera-mode-tab ${mode === 'video' ? 'active' : ''}`}
            onClick={() => { setMode('video'); setPhase('live'); }}
          >
            <Video size={15} /> Video
          </button>
        </div>
        <button type="button" className="camera-close" onClick={handleClose} aria-label="Close camera">
          <X size={20} />
        </button>
      </Modal.Header>

      <Modal.Body className="camera-body">
        {phase === 'error' ? (
          <div className="camera-error">
            <Camera size={36} style={{ color: 'var(--color-text-muted)', marginBottom: 10 }} />
            <p>{error || 'Camera unavailable.'}</p>
            <p className="camera-error-hint">You can still attach photos or videos from your device using the + button.</p>
          </div>
        ) : phase === 'preview' ? (
          /* ---------- Preview stage ---------- */
          <div className="camera-preview-stage">
            {mode === 'photo' && captured ? (
              <img src={captured} alt="Captured" className="camera-preview-media" />
            ) : previewUrl ? (
              <video src={previewUrl} controls playsInline className="camera-preview-media" />
            ) : null}
            <div className="camera-preview-bar">
              <button type="button" className="camera-btn camera-btn-ghost" onClick={handleRetake}>
                <RotateCcw size={16} /> Retake
              </button>
              <button type="button" className="camera-btn camera-btn-primary" onClick={handleUseMedia}>
                <Check size={16} /> {mode === 'photo' ? 'Use Photo' : 'Use Video'}
              </button>
            </div>
          </div>
        ) : (
          /* ---------- Live stage ---------- */
          <div className="camera-live-stage">
            <div className={`camera-view ${facingMode === 'user' ? 'mirrored' : ''}`}>
              <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
              {starting && (
                <div className="camera-loading">
                  <span className="spinner-border spinner-border-sm me-2" /> Starting camera…
                </div>
              )}
              {isRecording && (
                <div className="camera-rec-badge">
                  <span className="camera-rec-dot" /> REC {formatTime(elapsed)}
                </div>
              )}
              {isPaused && (
                <div className="camera-rec-badge paused">
                  <Pause size={12} /> PAUSED {formatTime(elapsed)}
                </div>
              )}
              {error && phase === 'live' && (
                <div className="camera-error-inline">{error}</div>
              )}
            </div>

            {/* Controls */}
            <div className="camera-controls">
              <button
                type="button"
                className="camera-btn camera-btn-ghost camera-btn-icon"
                onClick={handleSwitchCamera}
                disabled={starting}
                title="Switch camera"
                aria-label="Switch camera"
              >
                <RefreshCw size={18} />
              </button>

              {mode === 'photo' ? (
                <button
                  type="button"
                  className="camera-shutter"
                  onClick={handleCapturePhoto}
                  disabled={starting || !stream}
                  aria-label="Capture photo"
                  title="Capture photo"
                >
                  <Camera size={26} />
                </button>
              ) : recording === 'idle' ? (
                <button
                  type="button"
                  className="camera-shutter camera-shutter-video"
                  onClick={startVideoRecording}
                  disabled={starting || !stream}
                  aria-label="Start video recording"
                  title="Start recording"
                >
                  <Video size={24} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="camera-btn camera-btn-ghost camera-btn-icon"
                    onClick={togglePauseResume}
                    title={isPaused ? 'Resume' : 'Pause'}
                    aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
                  >
                    {isPaused ? <Play size={18} /> : <Pause size={18} />}
                  </button>
                  <button
                    type="button"
                    className="camera-shutter camera-shutter-stop"
                    onClick={stopVideoRecording}
                    aria-label="Stop recording"
                    title="Stop recording"
                  >
                    <Square size={20} fill="currentColor" />
                  </button>
                </>
              )}

              {torchSupported && (
                <button
                  type="button"
                  className={`camera-btn camera-btn-ghost camera-btn-icon ${torchOn ? 'active' : ''}`}
                  onClick={toggleTorch}
                  title={torchOn ? 'Torch off' : 'Torch on'}
                  aria-label="Toggle torch"
                >
                  <Zap size={18} />
                </button>
              )}
              {/* Balance spacer when torch hidden */}
              {!torchSupported && <span className="camera-btn-spacer" />}
            </div>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
};

export default CameraCapture;
