// ============================================================
// MarketBook — Voice FAB (Floating Action Button) + Text Input
// ============================================================

import { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, Loader2, Keyboard, Send, X } from 'lucide-react';
import { voiceRecorder, VoiceRecorder } from '../../services/voice-recorder';
import { syncManager } from '../../services/sync-manager';
import { useAuth } from '../../contexts/AuthContext';
import type { RecordingState, LedgerEntry } from '../../types';
import RecordingOverlay from './RecordingOverlay';
import './VoiceFAB.css';

interface VoiceFABProps {
  onEntryCreated?: (entry: LedgerEntry) => void;
}

export default function VoiceFAB({ onEntryCreated }: VoiceFABProps) {
  const { merchant } = useAuth();
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const durationRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRecordingRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    voiceRecorder.setCallbacks(setRecordingState, setAudioLevel);
  }, []);

  const startRecording = useCallback(async () => {
    if (!VoiceRecorder.isSupported()) {
      console.error('Voice recording not supported');
      return;
    }

    try {
      await voiceRecorder.startRecording();
      isRecordingRef.current = true;
      setDuration(0);

      // Update duration counter every 100ms
      durationRef.current = setInterval(() => {
        setDuration(voiceRecorder.getDuration());
      }, 100);

      // Haptic feedback
      if (navigator.vibrate) {
        navigator.vibrate(30);
      }
    } catch (error) {
      console.error('Failed to start recording:', error);
      setRecordingState('error');
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;

    if (durationRef.current) {
      clearInterval(durationRef.current);
      durationRef.current = null;
    }

    try {
      const { blob: audioBlob, transcript } = await voiceRecorder.stopRecording();

      if (navigator.vibrate) {
        navigator.vibrate([15, 50, 15]);
      }

      // Process through sync manager with transcript
      if (merchant) {
        const entry = await syncManager.enqueueAndProcess(audioBlob, merchant.id, transcript);
        onEntryCreated?.(entry);
      }
    } catch (error) {
      console.error('Failed to stop recording:', error);
    } finally {
      setRecordingState('idle');
      setDuration(0);
    }
  }, [merchant, onEntryCreated]);

  const cancelRecording = useCallback(() => {
    isRecordingRef.current = false;
    if (durationRef.current) {
      clearInterval(durationRef.current);
      durationRef.current = null;
    }
    voiceRecorder.cancelRecording();
    setDuration(0);
  }, []);

  const isActive = recordingState === 'recording';
  const isProcessing = recordingState === 'processing';

  const toggleRecording = useCallback(() => {
    if (isProcessing) return;
    
    if (isRecordingRef.current) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isProcessing, startRecording, stopRecording]);

  // --- Text Input Mode ---
  const openTextInput = useCallback(() => {
    setShowTextInput(true);
    setTimeout(() => textInputRef.current?.focus(), 100);
  }, []);

  const closeTextInput = useCallback(() => {
    setShowTextInput(false);
    setTextInput('');
  }, []);

  const submitTextEntry = useCallback(async () => {
    if (!textInput.trim() || !merchant || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem('marketbook_token');
      const response = await fetch('/api/ledger/sync', {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ transcript: textInput.trim() }),
      });

      if (!response.ok) throw new Error('Failed to process text entry');

      const result = await response.json();
      
      // Store in local IndexedDB too
      const { getDB } = await import('../../db/database');
      const db = await getDB();
      const finalEntry = {
        id: result.entry.id,
        merchant_id: result.entry.merchantId,
        type: result.entry.type,
        item: result.entry.item,
        quantity: Number(result.entry.quantity),
        unit: result.entry.unit,
        amount_ngn: Number(result.entry.amountNgn),
        raw_text: result.entry.rawText,
        confidence: Number(result.entry.confidence),
        status: result.entry.status,
        created_at: result.entry.createdAt,
        synced_at: new Date().toISOString(),
        audio_blob_key: null,
        correction_of: result.entry.correctedBy || null,
        is_reversal: false,
      };
      await db.put('ledger', finalEntry);

      onEntryCreated?.(finalEntry as LedgerEntry);
      closeTextInput();
    } catch (error) {
      console.error('Failed to submit text entry:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, [textInput, merchant, isSubmitting, onEntryCreated, closeTextInput]);

  const handleTextKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitTextEntry();
    }
  }, [submitTextEntry]);

  return (
    <>
      {/* Recording overlay */}
      {isActive && (
        <RecordingOverlay
          audioLevel={audioLevel}
          duration={duration}
          onCancel={cancelRecording}
          onStop={stopRecording}
        />
      )}

      {/* Text input bar */}
      {showTextInput && (
        <div className="text-input-bar animate-fade-in">
          <button className="text-input-bar__close" onClick={closeTextInput} aria-label="Close text input">
            <X size={18} />
          </button>
          <input
            ref={textInputRef}
            type="text"
            className="text-input-bar__input"
            placeholder='e.g. "3 cartons noodles 15k" or "sold 2 bags rice 150k"'
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={handleTextKeyDown}
            disabled={isSubmitting}
          />
          <button 
            className="text-input-bar__send" 
            onClick={submitTextEntry}
            disabled={!textInput.trim() || isSubmitting}
            aria-label="Submit transaction"
          >
            {isSubmitting ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>
      )}

      {/* FAB buttons */}
      <div className="voice-fab-group">
        {/* Type mode button */}
        {!isActive && !showTextInput && (
          <button
            className="voice-fab voice-fab--secondary"
            onClick={openTextInput}
            aria-label="Type a transaction"
            title="Type instead"
          >
            <div className="voice-fab__icon">
              <Keyboard size={22} />
            </div>
          </button>
        )}

        {/* Main mic button */}
        {!showTextInput && (
          <button
            id="voice-fab"
            className={`voice-fab ${isActive ? 'voice-fab--recording' : ''} ${isProcessing ? 'voice-fab--processing' : ''}`}
            onClick={toggleRecording}
            disabled={isProcessing}
            aria-label={isActive ? 'Recording... click to stop' : 'Click to record a transaction'}
            style={{
              '--audio-scale': isActive ? 1 + audioLevel * 0.3 : 1,
            } as React.CSSProperties}
          >
            <div className="voice-fab__ring voice-fab__ring--1" />
            <div className="voice-fab__ring voice-fab__ring--2" />
            <div className="voice-fab__ring voice-fab__ring--3" />
            <div className="voice-fab__icon">
              {isProcessing ? (
                <Loader2 size={28} className="animate-spin" />
              ) : (
                <Mic size={28} />
              )}
            </div>
          </button>
        )}
      </div>
    </>
  );
}
