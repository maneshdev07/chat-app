import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Play, Pause, Download, Gauge } from 'lucide-react';

const SPEEDS = [1, 1.5, 2];

const formatTime = (sec) => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

// Reusable audio player: play/pause, seek, duration, playback speed, optional download.
// `minimal` = transparent, single-row, designed to sit inside cards/bubbles.
const AudioPlayer = ({ src, isOwn = false, onDownload, downloadTitle = 'Download audio', compact = false, minimal = false }) => {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onEnd = () => setPlaying(false);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnd);
      audio.pause();
    };
  }, [src]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }, [playing]);

  const seek = (e) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const val = Number(e.target.value);
    audio.currentTime = (val / 100) * duration;
    setCurrent((val / 100) * duration);
  };

  const cycleSpeed = () => {
    const audio = audioRef.current;
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    if (audio) audio.playbackRate = SPEEDS[next];
  };

  const progress = duration > 0 ? (current / duration) * 100 : 0;
  const cls = [
    'audio-player',
    isOwn ? 'audio-player-own' : 'audio-player-other',
    compact ? 'audio-player-compact' : '',
    minimal ? 'audio-player-minimal' : ''
  ].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        className={`audio-play-btn ${playing ? 'playing' : ''}`}
        onClick={toggle}
        aria-label={playing ? 'Pause' : 'Play'}
      >
        {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>

      <span className={`audio-eq ${playing ? 'on' : ''}`} aria-hidden="true">
        <i /><i /><i /><i />
      </span>

      <input
        type="range"
        className="audio-progress audio-progress-flex"
        min="0"
        max="100"
        step="0.1"
        value={progress}
        onChange={seek}
        aria-label="Seek"
      />

      <span className="audio-times">
        {formatTime(current)}<span className="audio-times-sep">/</span>{formatTime(duration)}
      </span>

      <button
        type="button"
        className="audio-speed-btn"
        onClick={cycleSpeed}
        title="Playback speed"
        aria-label="Playback speed"
      >
        <Gauge size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
        {SPEEDS[speedIdx]}x
      </button>

      {onDownload && (
        <button
          type="button"
          className="audio-download-btn"
          onClick={onDownload}
          title={downloadTitle}
          aria-label={downloadTitle}
        >
          <Download size={14} />
        </button>
      )}
    </div>
  );
};

export default AudioPlayer;
