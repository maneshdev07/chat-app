import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, Pause, Play, Square, SendHorizontal, RotateCcw, X } from 'lucide-react';
import AudioPlayer from './AudioPlayer';

const pickMimeType = () => {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];
  return candidates.find(t => MediaRecorder.isTypeSupported(t)) || '';
};

const extForMime = (mime) => {
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
};

const formatTime = (sec) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

// Animated waveform bars — pure CSS, bar count fixed for layout stability
const Waveform = ({ active }) => (
  <div className={`voice-waveform ${active ? 'active' : ''}`} aria-hidden="true">
    {[0.9, 0.5, 1, 0.65, 0.8, 0.45, 0.95, 0.6, 0.75, 0.5, 0.85, 0.55, 0.7, 0.4].map((h, i) => (
      <span key={i} style={{ '--bh': h, '--bd': `${(i % 5) * 0.12}s` }} />
    ))}
  </div>
);

const IconBtn = ({ onClick, title, ariaLabel, children, variant = 'default', disabled }) => (
  <button
    type="button"
    className={`vr-icon-btn vr-${variant}`}
    onClick={onClick}
    title={title}
    aria-label={ariaLabel}
    disabled={disabled}
  >
    {children}
  </button>
);

// Voice recorder: record → pause/resume → stop → preview → send/discard.
// onSend receives a File ready for upload; onCancel closes the recorder.
const VoiceRecorder = ({ onSend, onCancel, sendLabel = 'Send' }) => {
  const [phase, setPhase] = useState('idle'); // idle | recording | paused | preview | error
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewFile, setPreviewFile] = useState(null);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const mimeRef = useRef('');

  const cleanupStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
  }, [stopTimer]);

  const resetAll = useCallback(() => {
    stopTimer();
    cleanupStream();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewFile(null);
    setElapsed(0);
    setPhase('idle');
    setError('');
  }, [cleanupStream, previewUrl, stopTimer]);

  // Cleanup on unmount
  useEffect(() => () => {
    stopTimer();
    cleanupStream();
    try { recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop(); } catch (e) { /* ignore */ }
  }, [cleanupStream, stopTimer]);

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      setPhase('error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMimeType();
      mimeRef.current = mime;
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        cleanupStream();
        stopTimer();
        if (blob.size === 0) {
          setError('Recording was empty. Please try again.');
          setPhase('error');
          return;
        }
        const url = URL.createObjectURL(blob);
        const ext = extForMime(type);
        const file = new File([blob], `voice-message-${Date.now()}.${ext}`, { type });
        setPreviewUrl(url);
        setPreviewFile(file);
        setPhase('preview');
      };

      recorder.start(250);
      setElapsed(0);
      setPhase('recording');
      startTimer();
    } catch (err) {
      cleanupStream();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setError(denied
        ? 'Microphone permission denied. Please allow microphone access and try again.'
        : 'Could not start recording. Please check your microphone and try again.');
      setPhase('error');
    }
  };

  const pauseRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      stopTimer();
      setPhase('paused');
    }
  };

  const resumeRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'paused') {
      rec.resume();
      startTimer();
      setPhase('recording');
    }
  };

  const stopToPreview = () => {
    const rec = recorderRef.current;
    if (rec && (rec.state === 'recording' || rec.state === 'paused')) {
      rec.stop();
    }
  };

  const discard = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try { rec.onstop = null; rec.stop(); } catch (e) { /* ignore */ }
    }
    resetAll();
    onCancel?.();
  };

  const send = () => {
    if (!previewFile) return;
    onSend(previewFile, elapsed);
    resetAll();
  };

  const reRecord = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setPreviewFile(null);
    setElapsed(0);
    startRecording();
  };

  const isLive = phase === 'recording' || phase === 'paused';

  return (
    <div className="voice-recorder">
      {/* Top row: mic badge + status + timer + close */}
      <div className="vr-top">
        <span className={`vr-mic-badge ${isLive ? 'live' : ''} ${phase === 'paused' ? 'paused' : ''}`}>
          <Mic size={15} />
        </span>
        <span className="vr-status">
          {phase === 'preview' && 'Preview'}
          {phase === 'idle' && 'Voice message'}
          {phase === 'error' && 'Recording failed'}
          {phase === 'recording' && 'Recording'}
          {phase === 'paused' && 'Paused'}
        </span>
        {isLive && (
          <>
            <Waveform active={phase === 'recording'} />
            <span className="vr-time">{formatTime(elapsed)}</span>
          </>
        )}
        {phase === 'preview' && (
          <span className="vr-time">{formatTime(elapsed)}</span>
        )}
        <button type="button" className="vr-close" onClick={discard} aria-label="Cancel">
          <X size={16} />
        </button>
      </div>

      {phase === 'error' && <div className="vr-error">{error}</div>}

      {phase === 'preview' && previewUrl && (
        <div className="vr-preview">
          <AudioPlayer src={previewUrl} compact />
        </div>
      )}

      {/* Controls */}
      <div className="vr-controls">
        {(phase === 'idle' || phase === 'error') && (
          <button type="button" className="vr-cta" onClick={startRecording}>
            <Mic size={15} /> Start recording
          </button>
        )}

        {phase === 'recording' && (
          <>
            <IconBtn onClick={pauseRecording} title="Pause" ariaLabel="Pause recording" variant="ghost">
              <Pause size={15} />
            </IconBtn>
            <IconBtn onClick={stopToPreview} title="Stop & preview" ariaLabel="Stop recording" variant="stop">
              <Square size={13} fill="currentColor" />
            </IconBtn>
          </>
        )}

        {phase === 'paused' && (
          <>
            <IconBtn onClick={resumeRecording} title="Resume" ariaLabel="Resume recording" variant="primary">
              <Play size={15} fill="currentColor" />
            </IconBtn>
            <IconBtn onClick={stopToPreview} title="Stop & preview" ariaLabel="Stop recording" variant="stop">
              <Square size={13} fill="currentColor" />
            </IconBtn>
          </>
        )}

        {phase === 'preview' && (
          <>
            <IconBtn onClick={reRecord} title="Re-record" ariaLabel="Re-record">
              <RotateCcw size={15} />
            </IconBtn>
            <button type="button" className="vr-cta" onClick={send}>
              <SendHorizontal size={15} /> {sendLabel}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default VoiceRecorder;
