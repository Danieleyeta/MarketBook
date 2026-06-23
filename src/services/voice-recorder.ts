// ============================================================
// MarketBook — Voice Recorder Service
// ============================================================

import type { RecordingState } from '../types';

type StateCallback = (state: RecordingState) => void;
type LevelCallback = (level: number) => void;

// Web Speech API types
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

/**
 * Voice recorder using MediaRecorder API + Web Speech API for live transcription.
 * Captures audio as WebM/Opus (preferred) or WAV fallback.
 */
export class VoiceRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private animationFrameId: number | null = null;
  private onStateChange: StateCallback | null = null;
  private onAudioLevel: LevelCallback | null = null;
  private startTime: number = 0;

  // Speech Recognition
  private recognition: any = null;
  private transcript: string = '';
  private interimTranscript: string = '';

  /**
   * Register callbacks for state changes and audio level updates.
   */
  setCallbacks(onState: StateCallback, onLevel: LevelCallback): void {
    this.onStateChange = onState;
    this.onAudioLevel = onLevel;
  }

  /**
   * Check if the browser supports audio recording.
   */
  static isSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /**
   * Check if browser supports Web Speech API.
   */
  static isSpeechSupported(): boolean {
    return !!(
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition
    );
  }

  /**
   * Request microphone permission without starting a recording.
   */
  async requestPermission(): Promise<PermissionState> {
    try {
      // Try the Permissions API first
      if (navigator.permissions) {
        const result = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        if (result.state === 'granted') return 'granted';
        if (result.state === 'denied') return 'denied';
      }

      // Fall back to actually requesting the stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }

  /**
   * Start recording audio from the microphone + live transcription.
   */
  async startRecording(): Promise<void> {
    this.emitState('requesting');
    this.chunks = [];
    this.transcript = '';
    this.interimTranscript = '';

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000,
        },
      });

      // Set up audio analysis for level visualization
      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;
      source.connect(this.analyser);

      // Determine best MIME type
      const mimeType = this.getPreferredMimeType();

      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType,
        audioBitsPerSecond: 64000,
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      this.mediaRecorder.start(100); // Collect data every 100ms
      this.startTime = Date.now();

      // Start live speech recognition
      this.startSpeechRecognition();

      this.emitState('recording');
      this.startLevelMonitoring();
    } catch (error) {
      console.error('[VoiceRecorder] Failed to start:', error);
      this.emitState('error');
      throw error;
    }
  }

  /**
   * Stop recording and return the audio blob + transcript.
   */
  async stopRecording(): Promise<{ blob: Blob; transcript: string }> {
    // Stop speech recognition first
    this.stopSpeechRecognition();

    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') {
        reject(new Error('Not currently recording'));
        return;
      }

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type: mimeType });
        const finalTranscript = this.transcript.trim();
        this.cleanup();
        this.emitState('processing');
        resolve({ blob, transcript: finalTranscript });
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Cancel the current recording without returning data.
   */
  cancelRecording(): void {
    this.stopSpeechRecognition();
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }
    this.cleanup();
    this.emitState('idle');
  }

  /**
   * Get the recording duration in seconds.
   */
  getDuration(): number {
    if (this.startTime === 0) return 0;
    return (Date.now() - this.startTime) / 1000;
  }

  /**
   * Get the current live transcript (interim + final).
   */
  getTranscript(): string {
    return (this.transcript + ' ' + this.interimTranscript).trim();
  }

  // --- Speech Recognition ---

  private startSpeechRecognition(): void {
    if (!VoiceRecorder.isSpeechSupported()) {
      console.warn('[VoiceRecorder] Web Speech API not supported in this browser');
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-NG'; // English (Nigeria)

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }
      if (final) {
        this.transcript += ' ' + final;
      }
      this.interimTranscript = interim;
    };

    this.recognition.onerror = (event: any) => {
      console.warn('[VoiceRecorder] Speech recognition error:', event.error);
      // Don't fail the whole recording — just no transcript
    };

    this.recognition.onend = () => {
      // If recording is still active, restart recognition (it auto-stops sometimes)
      if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
        try {
          this.recognition?.start();
        } catch {
          // Ignore — may already be started
        }
      }
    };

    try {
      this.recognition.start();
      console.log('[VoiceRecorder] Speech recognition started');
    } catch (error) {
      console.warn('[VoiceRecorder] Could not start speech recognition:', error);
    }
  }

  private stopSpeechRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
  }

  // --- Private helpers ---

  private getPreferredMimeType(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return ''; // Browser default
  }

  private startLevelMonitoring(): void {
    if (!this.analyser) return;

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getByteFrequencyData(dataArray);

      // Calculate RMS level (0-1)
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i] * dataArray[i];
      }
      const rms = Math.sqrt(sum / dataArray.length) / 255;
      this.onAudioLevel?.(rms);

      this.animationFrameId = requestAnimationFrame(tick);
    };

    tick();
  }

  private cleanup(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.analyser = null;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.mediaRecorder = null;
    this.chunks = [];
    this.startTime = 0;
  }

  private emitState(state: RecordingState): void {
    this.onStateChange?.(state);
  }
}

// Singleton instance
export const voiceRecorder = new VoiceRecorder();
