// ============================================================
// MarketBook — Recording Overlay
// ============================================================

import { X } from 'lucide-react';
import './RecordingOverlay.css';

interface RecordingOverlayProps {
  audioLevel: number;
  duration: number;
  onCancel: () => void;
  onStop: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function RecordingOverlay({ audioLevel, duration, onCancel, onStop }: RecordingOverlayProps) {
  return (
    <div className="recording-overlay animate-fade-in" role="alert" aria-live="assertive">
      <div className="recording-overlay__backdrop" />
      <div className="recording-overlay__content">
        {/* Audio waveform visualization */}
        <div className="recording-overlay__waveform wave-bars">
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              className="wave-bar"
              style={{
                height: `${12 + audioLevel * 40 + Math.sin(Date.now() / 200 + i) * 8}px`,
                background: `linear-gradient(to top, var(--color-primary-500), ${
                  audioLevel > 0.5 ? '#ef4444' : 'var(--color-primary-300)'
                })`,
              }}
            />
          ))}
        </div>

        {/* Duration */}
        <div className="recording-overlay__duration">
          <span className="recording-overlay__dot" />
          {formatDuration(duration)}
        </div>

        {/* Listening text */}
        <p className="recording-overlay__text">
          Listening
          <span className="typing-dots">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
          </span>
        </p>

        <p className="recording-overlay__hint">Click save when you are finished speaking</p>

        <div style={{ display: 'flex', gap: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
          {/* Cancel button */}
          <button
            className="recording-overlay__cancel btn btn-ghost"
            onClick={onCancel}
            aria-label="Cancel recording"
          >
            <X size={20} />
            <span>Cancel</span>
          </button>

          {/* Stop / Save button */}
          <button
            className="btn btn-primary"
            onClick={onStop}
            aria-label="Stop and save recording"
            style={{ borderRadius: '999px', padding: '0 var(--space-6)' }}
          >
            <span>Save & Process</span>
          </button>
        </div>
      </div>
    </div>
  );
}
