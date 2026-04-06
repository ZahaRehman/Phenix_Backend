import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Voice Module Event Schemas
 *
 * Defines all event types and payloads for the voice/audio processing module.
 */

// ============================================================================
// Audio Recording Events
// ============================================================================

export interface AudioRecordingStartedPayload {
  sessionId: string;
  userId: string;
  recordingDevice?: string;
}

export type AudioRecordingStartedEvent = EventEnvelope<AudioRecordingStartedPayload>;

export interface AudioRecordingStoppedPayload {
  sessionId: string;
  userId: string;
  duration?: number;
  fileSize?: number;
}

export type AudioRecordingStoppedEvent = EventEnvelope<AudioRecordingStoppedPayload>;

export interface AudioRecordingUploadedPayload {
  sessionId: string;
  audioId: string;
  userId: string;
  fileSize: number;
  duration: number;
  mimeType: string;
  storageUrl: string;
}

export type AudioRecordingUploadedEvent = EventEnvelope<AudioRecordingUploadedPayload>;

// ============================================================================
// Transcription Events
// ============================================================================

export interface TranscriptionStartedPayload {
  audioId: string;
  sessionId?: string;
  transcriptionService: string;
}

export type TranscriptionStartedEvent = EventEnvelope<TranscriptionStartedPayload>;

export interface TranscriptionCompletedPayload {
  audioId: string;
  transcriptionId: string;
  text: string;
  confidence?: number;
  language?: string;
  duration?: number;
  sessionId?: string;
}

export type TranscriptionCompletedEvent = EventEnvelope<TranscriptionCompletedPayload>;

export interface TranscriptionFailedPayload {
  audioId: string;
  error: string;
  errorCode?: string;
  sessionId?: string;
}

export type TranscriptionFailedEvent = EventEnvelope<TranscriptionFailedPayload>;

// ============================================================================
// Voice Interaction Events
// ============================================================================

export interface VoiceInteractionStartedPayload {
  sessionId: string;
  userId: string;
  interactionType: 'call' | 'voice_note' | 'live_chat';
  claimId?: string;
}

export type VoiceInteractionStartedEvent = EventEnvelope<VoiceInteractionStartedPayload>;

export interface VoiceInteractionEndedPayload {
  sessionId: string;
  userId: string;
  duration: number;
  transcriptAvailable: boolean;
  claimId?: string;
}

export type VoiceInteractionEndedEvent = EventEnvelope<VoiceInteractionEndedPayload>;

// ============================================================================
// Intent Detection Events
// ============================================================================

export interface IntentDetectedPayload {
  sessionId: string;
  transcriptionId: string;
  intent: string;
  confidence: number;
  entities?: Record<string, any>;
  claimId?: string;
}

export type IntentDetectedEvent = EventEnvelope<IntentDetectedPayload>;

// ============================================================================
// Text-to-Speech Events
// ============================================================================

export interface SpeechGeneratedPayload {
  sessionId: string;
  audioId: string;
  text: string;
  voice?: string;
  duration: number;
  storageUrl: string;
}

export type SpeechGeneratedEvent = EventEnvelope<SpeechGeneratedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const VOICE_EVENT_TYPES = {
  RECORDING_STARTED: 'voice.recording.started',
  RECORDING_STOPPED: 'voice.recording.stopped',
  RECORDING_UPLOADED: 'voice.recording.uploaded',
  TRANSCRIPTION_STARTED: 'voice.transcription.started',
  TRANSCRIPTION_COMPLETED: 'voice.transcribed',
  TRANSCRIPTION_FAILED: 'voice.transcription.failed',
  INTERACTION_STARTED: 'voice.interaction.started',
  INTERACTION_ENDED: 'voice.interaction.ended',
  INTENT_DETECTED: 'voice.intent.detected',
  SPEECH_GENERATED: 'voice.speech.generated',
} as const;
