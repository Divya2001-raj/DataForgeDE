import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  GOOGLE_MOCKS,
  GOOGLE_ROUND_ORDER,
  MOCK_TIERS,
  PEER_COMPANIES,
} from '../data/googleMocks';
import {
  GoogleRoundId,
  InterviewerProfile,
  MockAttemptRecord,
  MockInterviewRound,
  MockTierName,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { runSqlInBrowser } from '../utils/sqlRunner';
import {
  buildDeterministicMockScorecard,
  buildDeterministicMockTurnReply,
  runMockInterviewTurn,
  transcribeAudioBlob,
} from '../services/geminiAiService';
import {
  AudioRecordingHandle,
  startMicRecording,
} from '../utils/liveAudio';
import {
  cleanTextForSpeech,
  getSortedBrowserVoices,
  getSpeechRecognitionConstructor,
  isLikelyTtsEcho,
  loadVoicePrefs,
  pickNaturalEnglishVoice,
  saveVoicePrefs,
  SpeechRecognitionLike,
  VoicePrefs,
} from '../utils/speechVoice';
import { AnimeCharacterAvatar } from './visuals/AnimeCharacterAvatar';
import { CelebrationBurst } from './visuals/CelebrationAndBadges';
import { findQuestContextByMockNumber } from '../data/questBriefings';
import { buildMockRoundBriefing } from '../data/mockRoundBriefings';
import { QuestStudyBriefingView } from './QuestStudyBriefingView';
import { MockRoundBriefingCard } from './MockRoundBriefingCard';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lock,
  Mic,
  PhoneCall,
  PhoneOff,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Unlock,
  Volume2,
} from 'lucide-react';

interface AssessmentHubViewProps {
  progress: UserProgressState;
  activeMockNumber: number | null;
  customMockOverride?: MockInterviewRound | null;
  onSelectMockNumber: (num: number | null) => void;
  onClearCustomMock?: () => void;
  onRecordMock: (record: MockAttemptRecord) => void;
  onJumpToTrack: (trackId: TrackId) => void;
  onMarkBriefingRead?: (levelId: string, read: boolean) => void;
}

interface TranscriptTurn {
  speaker: 'interviewer' | 'candidate';
  text: string;
}

interface ScorecardData {
  score: number;
  verdict: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'No Hire';
  summary: string;
  technicalStrengths: string[];
  growthAreas: string[];
  rubricScores: {
    gca: number;
    rrk: number;
    leadership: number;
    googleyness: number;
  };
}

const SEV1_INCIDENTS: string[] = [
  'SEV-1 ALERT: Cloud Dataflow watermark is lagging by 3 hours while BigQuery slot utilization just hit 100% across the us-central1 reservation. Downstream exec dashboards are stale—walk me through your first 15 minutes of triage.',
  'SEV-1 ALERT: Pub/Sub / Kafka consumer lag spiked to 45M unacked messages on the retail-events topic and Cloud Spanner p99 write latency tripled. How do you isolate the blast radius and stop cascading backpressure?',
  'SEV-1 ALERT: Silent upstream schema drift just landed in 8 TB of Bronze Parquet partitions (string IDs mutated to nullable structs), breaking downstream dbt/Spark gold merges. How do you contain, backfill, and communicate SLA impact?',
  'SEV-1 ALERT: BigQuery Storage Write API is returning HTTP 429 quota throttles 20 minutes before a regulatory reporting SLA cutoff. Walk me through immediate mitigation, DLQ routing, and postmortem guardrails.',
];

export const AssessmentHubView: React.FC<AssessmentHubViewProps> = ({
  progress,
  activeMockNumber,
  customMockOverride,
  onSelectMockNumber,
  onClearCustomMock,
  onRecordMock,
  onJumpToTrack,
  onMarkBriefingRead,
}) => {
  const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | MockTierName>('ALL');
  const [selectedRoundFilter, setSelectedRoundFilter] = useState<'ALL' | GoogleRoundId>('ALL');
  const [selectedCompanyTab, setSelectedCompanyTab] = useState<string>('google');
  const [targetLevel, setTargetLevel] = useState<'L3/L4' | 'L5'>('L3/L4');
  const [mockSubView, setMockSubView] = useState<'studio' | 'briefing'>('studio');

  useEffect(() => {
    setMockSubView('studio');
  }, [activeMockNumber, customMockOverride]);

  const activeMock: MockInterviewRound | undefined = customMockOverride
    ? customMockOverride
    : activeMockNumber
    ? GOOGLE_MOCKS.find((m) => m.mockNumber === activeMockNumber)
    : undefined;

  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [gcaGateUnlocked, setGcaGateUnlocked] = useState(false);
  const [roundBriefingOpen, setRoundBriefingOpen] = useState(true);
  const [clarifyingInput, setClarifyingInput] = useState('');
  const [clarifyingNotes, setClarifyingNotes] = useState('');
  const [activeSev1Incident, setActiveSev1Incident] = useState<string | null>(null);

  const [transcript, setTranscript] = useState<TranscriptTurn[]>([]);
  const [candidateInput, setCandidateInput] = useState('');
  const [scratchpad, setScratchpad] = useState('');
  const [sqlPreviewOutput, setSqlPreviewOutput] = useState<string | null>(null);
  const [nodTrigger, setNodTrigger] = useState(0);

  // Technical Audio Transcription & Turn-Based Voice Conversation states
  const [recordingTarget, setRecordingTarget] = useState<'turn' | 'clarify' | null>(null);
  const [transcribingTarget, setTranscribingTarget] = useState<'turn' | 'clarify' | null>(null);
  const [voiceCallActive, setVoiceCallActive] = useState(false);
  const [voicePhase, setVoicePhase] = useState<'idle' | 'listening' | 'speaking' | 'thinking'>('idle');
  const [isInterviewerSpeaking, setIsInterviewerSpeaking] = useState(false);
  const [liveVoiceDraft, setLiveVoiceDraft] = useState('');
  const [speakingWaveTick, setSpeakingWaveTick] = useState(0);
  const [voicePrefs, setVoicePrefs] = useState<VoicePrefs>(() => loadVoicePrefs());
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechBlockedNote, setSpeechBlockedNote] = useState<string | null>(null);
  const speechRecognitionSupported = Boolean(getSpeechRecognitionConstructor());

  const [aiThinking, setAiThinking] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastCandidateActivitySec, setLastCandidateActivitySec] = useState(0);
  const [thinkAloudNudgeDismissed, setThinkAloudNudgeDismissed] = useState(false);
  const [finalScorecard, setFinalScorecard] = useState<ScorecardData | null>(null);
  const [showVerdictCelebration, setShowVerdictCelebration] = useState(false);

  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<TranscriptTurn[]>([]);
  const elapsedSecRef = useRef<number>(0);
  const audioRecRef = useRef<AudioRecordingHandle | null>(null);

  const voiceCallActiveRef = useRef(false);
  const isInterviewerSpeakingRef = useRef(false);
  const aiThinkingRef = useRef(false);
  const gcaGateUnlockedRef = useRef(false);
  const clarifyingNotesRef = useRef('');
  const activeSev1IncidentRef = useRef<string | null>(null);
  const scratchpadRef = useRef('');
  const targetLevelRef = useRef<'L3/L4' | 'L5'>('L3/L4');
  const voicePrefsRef = useRef<VoicePrefs>(voicePrefs);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ttsSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restartListeningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceBufferRef = useRef('');
  const currentSpokenTextRef = useRef('');
  const submitVoiceTurnRef = useRef<(spokenText: string) => void>(() => {});

  const activeRoundStep = activeMock?.sixRounds[currentRoundIdx] || activeMock?.sixRounds[0];
  const currentInterviewer: InterviewerProfile | undefined = activeRoundStep?.interviewer || activeMock?.interviewerProfile;

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    elapsedSecRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    aiThinkingRef.current = aiThinking;
  }, [aiThinking]);

  useEffect(() => {
    gcaGateUnlockedRef.current = gcaGateUnlocked;
  }, [gcaGateUnlocked]);

  useEffect(() => {
    clarifyingNotesRef.current = clarifyingNotes;
  }, [clarifyingNotes]);

  useEffect(() => {
    activeSev1IncidentRef.current = activeSev1Incident;
  }, [activeSev1Incident]);

  useEffect(() => {
    scratchpadRef.current = scratchpad;
  }, [scratchpad]);

  useEffect(() => {
    targetLevelRef.current = targetLevel;
  }, [targetLevel]);

  useEffect(() => {
    voicePrefsRef.current = voicePrefs;
    saveVoicePrefs(voicePrefs);
  }, [voicePrefs]);

  // Load & refresh SpeechSynthesis voices (including on voiceschanged event)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const sorted = getSortedBrowserVoices(currentInterviewer?.voiceGender || 'female');
      setAvailableVoices(sorted);
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, [currentInterviewer?.voiceGender]);

  // Subtle animated waveform bar cadence while interviewer is speaking
  useEffect(() => {
    if (!isInterviewerSpeaking) {
      setSpeakingWaveTick(0);
      return;
    }
    const id = setInterval(() => {
      setSpeakingWaveTick((t) => (t + 1) % 6);
    }, 150);
    return () => clearInterval(id);
  }, [isInterviewerSpeaking]);

  const clearVoiceTimers = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (ttsSafetyTimerRef.current) {
      clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
    if (restartListeningTimerRef.current) {
      clearTimeout(restartListeningTimerRef.current);
      restartListeningTimerRef.current = null;
    }
  };

  const stopSpeechRecognition = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartListeningTimerRef.current) {
      clearTimeout(restartListeningTimerRef.current);
      restartListeningTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onspeechstart = null;
        recognitionRef.current.abort();
      } catch {
        // ignore abort errors
      }
      recognitionRef.current = null;
    }
  };

  const cancelInterviewerSpeech = () => {
    if (ttsSafetyTimerRef.current) {
      clearTimeout(ttsSafetyTimerRef.current);
      ttsSafetyTimerRef.current = null;
    }
    currentSpokenTextRef.current = '';
    isInterviewerSpeakingRef.current = false;
    setIsInterviewerSpeaking(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const speechSessionBaseIdxRef = useRef(0);

  const startListeningCycle = () => {
    if (!voiceCallActiveRef.current) return;
    const SpeechRecCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecCtor) {
      setVoicePhase('listening');
      return;
    }

    stopSpeechRecognition();
    voiceBufferRef.current = '';
    speechSessionBaseIdxRef.current = 0;
    setLiveVoiceDraft('');

    try {
      const recognition = new SpeechRecCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognitionRef.current = recognition;

      if (!isInterviewerSpeakingRef.current && !aiThinkingRef.current) {
        setVoicePhase('listening');
      }

      recognition.onresult = (event) => {
        if (!voiceCallActiveRef.current) return;

        // Check only the newest segment first when interviewer is speaking to distinguish user barge-in vs speaker echo
        if (isInterviewerSpeakingRef.current) {
          let latestSegment = '';
          for (let i = speechSessionBaseIdxRef.current; i < event.results.length; i++) {
            const item = event.results[i];
            if (item && item[0]?.transcript) {
              latestSegment += `${item[0].transcript} `;
            }
          }
          const cleanLatest = latestSegment.replace(/\s+/g, ' ').trim();
          if (!cleanLatest || cleanLatest.length < 3 || isLikelyTtsEcho(cleanLatest, currentSpokenTextRef.current)) {
            speechSessionBaseIdxRef.current = event.results.length;
            return;
          }
          // Genuine user speech detected while interviewer is talking -> immediate barge-in
          cancelInterviewerSpeech();
          setVoicePhase('listening');
        }

        let combined = '';
        for (let i = speechSessionBaseIdxRef.current; i < event.results.length; i++) {
          const item = event.results[i];
          if (item && item[0]?.transcript) {
            combined += `${item[0].transcript} `;
          }
        }
        const normalized = combined.replace(/\s+/g, ' ').trim();
        if (!normalized || aiThinkingRef.current) return;

        voiceBufferRef.current = normalized;
        setLiveVoiceDraft(normalized);
        setLastCandidateActivitySec(elapsedSecRef.current);
        setThinkAloudNudgeDismissed(false);

        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
        }
        silenceTimerRef.current = setTimeout(() => {
          const pending = voiceBufferRef.current.trim();
          if (
            pending &&
            voiceCallActiveRef.current &&
            !aiThinkingRef.current &&
            !isInterviewerSpeakingRef.current
          ) {
            voiceBufferRef.current = '';
            setLiveVoiceDraft('');
            stopSpeechRecognition();
            submitVoiceTurnRef.current(pending);
          }
        }, 1600);
      };

      recognition.onerror = (err) => {
        if (err?.error === 'not-allowed' || err?.error === 'service-not-allowed' || err?.error === 'audio-capture') {
          setSpeechBlockedNote(
            'Mic access is blocked or unavailable in this browser frame—type in the chat box below and still hear voice replies.'
          );
          stopSpeechRecognition();
          return;
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        const pending = voiceBufferRef.current.trim();
        if (
          pending &&
          voiceCallActiveRef.current &&
          !aiThinkingRef.current &&
          !isInterviewerSpeakingRef.current
        ) {
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          voiceBufferRef.current = '';
          setLiveVoiceDraft('');
          submitVoiceTurnRef.current(pending);
          return;
        }
        if (voiceCallActiveRef.current && !aiThinkingRef.current && !speechBlockedNote) {
          restartListeningTimerRef.current = setTimeout(() => {
            if (voiceCallActiveRef.current && !aiThinkingRef.current) {
              startListeningCycle();
            }
          }, 240);
        }
      };

      recognition.start();
    } catch {
      setSpeechBlockedNote(
        'Speech recognition could not start here—type in the chat box below and still hear voice replies.'
      );
      setVoicePhase('listening');
    }
  };

  const speakInterviewerReply = (rawText: string) => {
    if (!voiceCallActiveRef.current) return;
    const cleaned = cleanTextForSpeech(rawText);
    if (!cleaned || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (voiceCallActiveRef.current) {
        startListeningCycle();
      }
      return;
    }

    cancelInterviewerSpeech();
    stopSpeechRecognition();

    const utterance = new SpeechSynthesisUtterance(cleaned);
    const prefs = voicePrefsRef.current;
    const preferredVoice = pickNaturalEnglishVoice(
      currentInterviewer?.voiceGender || 'female',
      prefs.voiceUri
    );
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }
    utterance.lang = preferredVoice?.lang || 'en-US';
    utterance.rate = prefs.rate;
    utterance.pitch = prefs.pitch;

    currentSpokenTextRef.current = cleaned;
    isInterviewerSpeakingRef.current = true;
    setIsInterviewerSpeaking(true);
    setVoicePhase('speaking');

    const finishSpeaking = () => {
      if (ttsSafetyTimerRef.current) {
        clearTimeout(ttsSafetyTimerRef.current);
        ttsSafetyTimerRef.current = null;
      }
      if (!isInterviewerSpeakingRef.current) return;
      currentSpokenTextRef.current = '';
      isInterviewerSpeakingRef.current = false;
      setIsInterviewerSpeaking(false);
      if (voiceCallActiveRef.current && !aiThinkingRef.current) {
        setVoicePhase('listening');
        if (!voiceBufferRef.current.trim()) {
          startListeningCycle();
        }
      } else if (!voiceCallActiveRef.current) {
        setVoicePhase('idle');
      }
    };

    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    const estimatedMs = Math.min(32000, Math.max(9000, cleaned.length * 95));
    ttsSafetyTimerRef.current = setTimeout(finishSpeaking, estimatedMs);

    try {
      window.speechSynthesis.speak(utterance);
      // Keep mic listening softly during TTS so user can barge in by speaking naturally
      startListeningCycle();
    } catch {
      finishSpeaking();
    }
  };

  const handleBargeInMicClick = () => {
    if (!voiceCallActiveRef.current) return;
    setSpeechBlockedNote(null);
    cancelInterviewerSpeech();
    setVoicePhase('listening');
    startListeningCycle();
  };

  const endVoiceConversation = () => {
    voiceCallActiveRef.current = false;
    setVoiceCallActive(false);
    setVoicePhase('idle');
    setSpeechBlockedNote(null);
    voiceBufferRef.current = '';
    setLiveVoiceDraft('');
    clearVoiceTimers();
    stopSpeechRecognition();
    cancelInterviewerSpeech();
  };

  const startVoiceConversation = () => {
    if (!activeMock || !activeRoundStep || !currentInterviewer) return;
    if (audioRecRef.current) {
      audioRecRef.current.cancel();
      audioRecRef.current = null;
      setRecordingTarget(null);
    }

    setSpeechBlockedNote(null);
    voiceCallActiveRef.current = true;
    setVoiceCallActive(true);
    voiceBufferRef.current = '';
    setLiveVoiceDraft('');

    const firstName = currentInterviewer.name.split(' ')[0];
    const hasCandidateSpoken = transcriptRef.current.some((t) => t.speaker === 'candidate');
    const opener = hasCandidateSpoken
      ? `Hey, I'm back on voice—pick up right where you left off whenever you're ready.`
      : `Hey! Good to meet you—I'm ${firstName}. Take a quick moment to ask any clarifying questions about this scenario before we jump into the shared pad.`;

    speakInterviewerReply(opener);
  };

  useEffect(() => {
    if (!activeMock) return;
    setCurrentRoundIdx(0);
  }, [activeMock?.id]);

  // Initialize state whenever the active round step changes (1 -> 6)
  useEffect(() => {
    if (!activeMock || !activeRoundStep) return;
    endVoiceConversation();
    if (audioRecRef.current) {
      audioRecRef.current.cancel();
      audioRecRef.current = null;
      setRecordingTarget(null);
    }

    setGcaGateUnlocked(false);
    gcaGateUnlockedRef.current = false;
    setRoundBriefingOpen(true);
    setClarifyingInput('');
    setClarifyingNotes('');
    clarifyingNotesRef.current = '';
    setActiveSev1Incident(null);
    activeSev1IncidentRef.current = null;
    setScratchpad(activeRoundStep.starterCode || '');
    setSqlPreviewOutput(null);
    setFinalScorecard(null);
    setShowVerdictCelebration(false);
    setElapsedSec(0);
    setLastCandidateActivitySec(0);
    setThinkAloudNudgeDismissed(false);

    const intro = `Hi, I am ${activeRoundStep.interviewer.name}, ${activeRoundStep.interviewer.role} on ${activeRoundStep.interviewer.team}. Welcome to ${activeRoundStep.roundLabel} of ${activeMock.code}. Before writing code or drawing diagrams, take up to 2 minutes to ask clarifying questions: ${activeRoundStep.questionPrompt}`;
    setTranscript([{ speaker: 'interviewer', text: intro }]);

    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => {
      clearInterval(timer);
      endVoiceConversation();
      if (audioRecRef.current) {
        audioRecRef.current.cancel();
        audioRecRef.current = null;
      }
    };
  }, [activeMock?.id, currentRoundIdx]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, liveVoiceDraft, aiThinking]);

  const showThinkAloudNudge =
    gcaGateUnlocked &&
    !finalScorecard &&
    !thinkAloudNudgeDismissed &&
    elapsedSec - lastCandidateActivitySec >= 90;

  const toggleAudioTranscription = async (target: 'turn' | 'clarify') => {
    if (transcribingTarget) return;

    if (recordingTarget === target && audioRecRef.current) {
      const handle = audioRecRef.current;
      audioRecRef.current = null;
      setRecordingTarget(null);
      setTranscribingTarget(target);
      try {
        const blob = await handle.stop();
        const contextHint = activeRoundStep
          ? `${activeRoundStep.roundType}: ${activeRoundStep.questionPrompt}`
          : undefined;
        const result = await transcribeAudioBlob(blob, contextHint);
        const text = result.transcript.trim();
        if (text) {
          if (target === 'clarify') {
            setClarifyingInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          } else {
            setCandidateInput((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
          }
          setLastCandidateActivitySec(elapsedSecRef.current);
        }
      } catch {
        // Silently ignore transcription failures and keep text input available
      } finally {
        setTranscribingTarget(null);
      }
      return;
    }

    if (audioRecRef.current) {
      audioRecRef.current.cancel();
      audioRecRef.current = null;
    }

    if (isInterviewerSpeakingRef.current) {
      cancelInterviewerSpeech();
    }
    stopSpeechRecognition();

    try {
      const handle = await startMicRecording();
      audioRecRef.current = handle;
      setRecordingTarget(target);
    } catch {
      // Silently ignore mic errors and keep text input available
    }
  };

  const sendInterviewTurnRequest = async (
    turnTranscript: TranscriptTurn[],
    clarifyText: string,
    incidentText?: string
  ) => {
    if (!activeMock || !activeRoundStep) return;
    setAiThinking(true);
    aiThinkingRef.current = true;
    if (voiceCallActiveRef.current) {
      setVoicePhase('thinking');
    }

    const turnParams = {
      mockTitle: activeMock.title,
      roundType: activeRoundStep.roundType,
      roundNumber: activeRoundStep.roundNumber,
      interviewerName: activeRoundStep.interviewer.name,
      interviewerRole: `${activeRoundStep.interviewer.role} (${activeRoundStep.interviewer.team})`,
      questionPrompt: activeRoundStep.questionPrompt,
      expectedSignals: activeRoundStep.expectedSignals,
      followUps: activeRoundStep.followUps,
      clarifyingNotes: clarifyText,
      transcript: turnTranscript,
      candidateCodeOrNotes: scratchpadRef.current,
      targetLevel: targetLevelRef.current,
      sev1Incident: incidentText,
      finishInterview: false,
    };

    let replyText = '';
    try {
      const data = await runMockInterviewTurn(turnParams);
      replyText = data.reply || buildDeterministicMockTurnReply(turnParams);
      setTranscript((prev) => [...prev, { speaker: 'interviewer', text: replyText }]);
      setNodTrigger((n) => n + 1);
    } catch {
      replyText = buildDeterministicMockTurnReply(turnParams);
      setTranscript((prev) => [...prev, { speaker: 'interviewer', text: replyText }]);
      setNodTrigger((n) => n + 1);
    } finally {
      setAiThinking(false);
      aiThinkingRef.current = false;
    }

    if (voiceCallActiveRef.current && replyText) {
      speakInterviewerReply(replyText);
    }
  };

  const processCandidateUtteranceOrTurn = async (rawText: string) => {
    if (!activeMock || !activeRoundStep || aiThinkingRef.current) return;
    const text = rawText.trim();
    if (!text) return;

    setLastCandidateActivitySec(elapsedSecRef.current);
    setThinkAloudNudgeDismissed(false);

    // Auto-sync Step 1 (2-Min GCA Gate) & Shared Interview Pad when clarifying questions are asked first
    if (!gcaGateUnlockedRef.current) {
      setClarifyingNotes(text);
      clarifyingNotesRef.current = text;
      setClarifyingInput('');
      setGcaGateUnlocked(true);
      gcaGateUnlockedRef.current = true;
      setRoundBriefingOpen(false);

      const nextTranscript: TranscriptTurn[] = [
        ...transcriptRef.current,
        { speaker: 'candidate', text: `[GCA Clarifying Questions] ${text}` },
      ];
      transcriptRef.current = nextTranscript;
      setTranscript(nextTranscript);

      await sendInterviewTurnRequest(
        nextTranscript,
        text,
        activeSev1IncidentRef.current || undefined
      );
      return;
    }

    const candidateTurnsCount = transcriptRef.current.filter((t) => t.speaker === 'candidate').length;
    let incidentForTurn = activeSev1IncidentRef.current;
    const autoDropSev1 =
      targetLevelRef.current === 'L5' &&
      gcaGateUnlockedRef.current &&
      !incidentForTurn &&
      candidateTurnsCount >= 1;
    if (autoDropSev1) {
      incidentForTurn = SEV1_INCIDENTS[Math.floor(Math.random() * SEV1_INCIDENTS.length)];
      setActiveSev1Incident(incidentForTurn);
      activeSev1IncidentRef.current = incidentForTurn;
    }

    const nextTranscript: TranscriptTurn[] = [
      ...transcriptRef.current,
      { speaker: 'candidate', text },
      ...(autoDropSev1 && incidentForTurn
        ? [{ speaker: 'interviewer' as const, text: `🚨 [LIVE SEV-1 PRODUCTION ALERT] ${incidentForTurn}` }]
        : []),
    ];
    transcriptRef.current = nextTranscript;
    setTranscript(nextTranscript);

    await sendInterviewTurnRequest(
      nextTranscript,
      clarifyingNotesRef.current,
      incidentForTurn || undefined
    );
  };

  submitVoiceTurnRef.current = (spokenText: string) => {
    void processCandidateUtteranceOrTurn(spokenText);
  };

  const handleSubmitClarifyingGate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeMock || !activeRoundStep || aiThinking) return;
    if (isInterviewerSpeakingRef.current) {
      cancelInterviewerSpeech();
    }
    const msgText =
      clarifyingInput.trim() ||
      'Clarifying Qs: Checking scale SLA, out-of-order late arrival bounds, and key cardinality/skew assumptions before coding.';
    setClarifyingNotes(msgText);
    clarifyingNotesRef.current = msgText;
    setGcaGateUnlocked(true);
    gcaGateUnlockedRef.current = true;
    setRoundBriefingOpen(false);
    setLastCandidateActivitySec(elapsedSec);

    const nextTranscript: TranscriptTurn[] = [
      ...transcript,
      { speaker: 'candidate', text: `[GCA Clarifying Questions] ${msgText}` },
    ];
    transcriptRef.current = nextTranscript;
    setTranscript(nextTranscript);
    setClarifyingInput('');

    await sendInterviewTurnRequest(nextTranscript, msgText, activeSev1Incident || undefined);
  };

  const triggerSev1Incident = () => {
    if (!activeRoundStep) return;
    const candidates = SEV1_INCIDENTS.filter((inc) => inc !== activeSev1Incident);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || SEV1_INCIDENTS[0];
    setActiveSev1Incident(chosen);
    activeSev1IncidentRef.current = chosen;
    setTranscript((prev) => [...prev, { speaker: 'interviewer', text: `🚨 [LIVE SEV-1 PRODUCTION ALERT] ${chosen}` }]);
    if (voiceCallActiveRef.current) {
      speakInterviewerReply(`Heads up, we just got paged on a live Sev-1 incident. ${chosen}`);
    }
  };

  const handleSendTurn = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeMock || !activeRoundStep || !candidateInput.trim() || aiThinking) return;
    if (isInterviewerSpeakingRef.current) {
      cancelInterviewerSpeech();
    }
    const userText = candidateInput.trim();
    setCandidateInput('');
    await processCandidateUtteranceOrTurn(userText);
  };

  const triggerVerdictBurst = (verdict: string) => {
    if (verdict === 'Strong Hire' || verdict === 'Hire') {
      setShowVerdictCelebration(true);
      setNodTrigger((n) => n + 1);
      setTimeout(() => setShowVerdictCelebration(false), 2200);
    }
  };

  const handleFinishAndGrade = async () => {
    if (!activeMock || !activeRoundStep || aiThinking) return;
    endVoiceConversation();
    const fullTranscript = transcriptRef.current;

    setAiThinking(true);

    const evalParams = {
      mockTitle: activeMock.title,
      roundType: activeRoundStep.roundType,
      roundNumber: activeRoundStep.roundNumber,
      interviewerName: activeRoundStep.interviewer.name,
      interviewerRole: `${activeRoundStep.interviewer.role} (${activeRoundStep.interviewer.team})`,
      questionPrompt: activeRoundStep.questionPrompt,
      expectedSignals: activeRoundStep.expectedSignals,
      followUps: activeRoundStep.followUps,
      clarifyingNotes,
      transcript: fullTranscript,
      candidateCodeOrNotes: scratchpad,
      targetLevel,
      sev1Incident: activeSev1Incident || undefined,
      finishInterview: true,
    };

    const commitScorecard = (card: ScorecardData) => {
      setFinalScorecard(card);
      triggerVerdictBurst(card.verdict);
      onRecordMock({
        mockId: activeMock.id,
        mockNumber: activeMock.mockNumber,
        title: `${activeMock.title} (${activeRoundStep.roundLabel})`,
        roundType: activeRoundStep.roundType,
        score: card.score,
        verdict: card.verdict,
        completedAt: new Date().toISOString(),
        durationSeconds: elapsedSec,
        summary: card.summary,
        growthAreas: card.growthAreas,
        rubricScores: card.rubricScores,
      });
    };

    try {
      const data = await runMockInterviewTurn(evalParams);
      const card: ScorecardData = data.scorecard || buildDeterministicMockScorecard(evalParams);
      commitScorecard(card);
    } catch {
      commitScorecard(buildDeterministicMockScorecard(evalParams));
    } finally {
      setAiThinking(false);
    }
  };

  const handleRunScratchpadSql = async () => {
    if (!activeRoundStep?.datasetId) return;
    setLastCandidateActivitySec(elapsedSec);
    const res = await runSqlInBrowser(scratchpad, activeRoundStep.datasetId, []);
    if (res.error) {
      setSqlPreviewOutput(`❌ SQL Error: ${res.error}`);
    } else {
      setNodTrigger((n) => n + 1);
      setSqlPreviewOutput(
        `✅ Returned ${res.rows.length} rows (${res.executionMs}ms): ${res.columns.join(' | ')}\n` +
          res.rows.slice(0, 5).map((r) => r.join(' | ')).join('\n')
      );
    }
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  // Render Live 6-Round Face-to-Face AI Google Mock Studio
  if (activeMock && activeRoundStep && currentInterviewer) {
    const questMockContext = findQuestContextByMockNumber(activeMock.mockNumber);
    const isBriefingRead = questMockContext
      ? (progress.readQuestBriefingIds || []).includes(questMockContext.level.id)
      : false;

    return (
      <div className="space-y-4 relative">
        <CelebrationBurst
          visible={showVerdictCelebration}
          label={`🚀 ${finalScorecard?.verdict || 'Strong Hire'}`}
          sublabel="Google Hiring Committee 4-Pillar Scorecard Recorded!"
        />

        {/* Studio Top Header */}
        <div className="rounded-xl border border-subtle bg-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-accent">
              🎯 {activeMock.code} · {activeMock.tier} · {targetLevel === 'L5' ? '👑 Senior L5 Bar' : '🎯 Mid-Level L3/L4'}
            </div>
            <h1 className="text-base font-bold text-primary">{activeMock.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {questMockContext && (
              <div className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMockSubView('studio')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    mockSubView === 'studio'
                      ? 'bg-accent text-accent-contrast'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  🎯 Interview Studio
                </button>
                <button
                  type="button"
                  onClick={() => setMockSubView('briefing')}
                  className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
                    mockSubView === 'briefing'
                      ? 'bg-accent text-accent-contrast'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>📖 Study Briefing</span>
                  {isBriefingRead && mockSubView !== 'briefing' && (
                    <span className="text-[10px] text-[#10B981]">✓</span>
                  )}
                </button>
              </div>
            )}
            <div className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-[11px] font-semibold shrink-0">
              <button
                type="button"
                onClick={() => setTargetLevel('L3/L4')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  targetLevel === 'L3/L4' ? 'bg-accent text-accent-contrast' : 'text-muted hover:text-primary'
                }`}
              >
                🎯 L3/L4
              </button>
              <button
                type="button"
                onClick={() => setTargetLevel('L5')}
                className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  targetLevel === 'L5' ? 'bg-accent text-accent-contrast' : 'text-muted hover:text-primary'
                }`}
              >
                👑 Senior L5
              </button>
            </div>
            {targetLevel === 'L5' && (
              <button
                type="button"
                onClick={triggerSev1Incident}
                className="btn-tactile px-3 py-1.5 rounded-lg border border-danger/60 bg-danger/15 text-danger text-xs font-bold hover:bg-danger/25 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {activeSev1Incident ? '🚨 Drop Another Sev-1' : '🚨 Drop Live Sev-1 Alert'}
              </button>
            )}
            <span className="px-3 py-1.5 rounded-lg border border-subtle bg-canvas font-mono text-xs tabular-nums flex items-center gap-1.5 text-primary whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5 text-accent" />
              {formatTimer(elapsedSec)}
            </span>
            <button
              disabled={aiThinking}
              onClick={handleFinishAndGrade}
              className="btn-tactile px-3.5 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              {aiThinking ? 'Scoring...' : '✅ Finish & Score Round'}
            </button>
            <button
              onClick={() => {
                endVoiceConversation();
                setMockSubView('studio');
                onClearCustomMock?.();
                onSelectMockNumber(null);
              }}
              className="btn-tactile px-3 py-2 rounded-lg border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/10 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>

        {questMockContext && mockSubView === 'briefing' && (
          <QuestStudyBriefingView
            quest={questMockContext.quest}
            level={questMockContext.level}
            mode="workspace-tab"
            isRead={isBriefingRead}
            onToggleRead={(read) => onMarkBriefingRead?.(questMockContext.level.id, read)}
            onReturnToChallenge={() => setMockSubView('studio')}
          />
        )}

        <div className={questMockContext && mockSubView === 'briefing' ? 'hidden' : 'space-y-4'}>
        {/* 6-Round Sequential Google Loop Stepper */}
        <div className="rounded-xl border border-subtle bg-card p-3 flex flex-wrap items-center gap-2">
          {activeMock.sixRounds.map((step, idx) => {
            const active = idx === currentRoundIdx;
            return (
              <button
                key={step.roundNumber}
                onClick={() => setCurrentRoundIdx(idx)}
                className={`btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-accent text-accent-contrast border-accent'
                    : 'bg-canvas border-subtle text-muted hover:border-accent hover:text-primary'
                }`}
              >
                <span>{step.roundLabel}</span>
                <span className="opacity-75 text-[10px]">({step.interviewer.name.split(' ')[0]})</span>
              </button>
            );
          })}
        </div>

        {/* 4-Pillar Google Hiring Committee Scorecard */}
        {finalScorecard && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-success/40 bg-success/10 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-success" />
                <h2 className="text-base font-bold text-primary">
                  Google Hiring Committee Verdict ({activeRoundStep.roundLabel}): {finalScorecard.verdict}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg font-bold text-accent tabular-nums">
                  {finalScorecard.score}/100
                </span>
                {currentRoundIdx < activeMock.sixRounds.length - 1 && (
                  <button
                    onClick={() => setCurrentRoundIdx((i) => i + 1)}
                    className="btn-tactile px-3 py-1.5 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-bold flex items-center gap-1"
                  >
                    Next Round ({activeMock.sixRounds[currentRoundIdx + 1].roundLabel})
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs text-primary/90">{finalScorecard.summary}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
              <div className="rounded-lg bg-canvas/90 border border-subtle p-2.5">
                <div className="text-muted">GCA (Cognitive)</div>
                <div className="font-mono font-bold text-accent">{finalScorecard.rubricScores.gca}/100</div>
              </div>
              <div className="rounded-lg bg-canvas/90 border border-subtle p-2.5">
                <div className="text-muted">RRK (Role Knowledge)</div>
                <div className="font-mono font-bold text-accent">{finalScorecard.rubricScores.rrk}/100</div>
              </div>
              <div className="rounded-lg bg-canvas/90 border border-subtle p-2.5">
                <div className="text-muted">Leadership</div>
                <div className="font-mono font-bold text-accent">{finalScorecard.rubricScores.leadership}/100</div>
              </div>
              <div className="rounded-lg bg-canvas/90 border border-subtle p-2.5">
                <div className="text-muted">Googleyness</div>
                <div className="font-mono font-bold text-accent">{finalScorecard.rubricScores.googleyness}/100</div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Live Sev-1 Production Incident Triage Banner (L5 Mode) */}
        {activeSev1Incident && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-danger/60 bg-danger/10 px-4 py-3 flex items-start justify-between gap-3 text-xs"
          >
            <div className="space-y-1">
              <div className="font-bold text-danger flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                LIVE SEV-1 PRODUCTION INCIDENT — ON-CALL TRIAGE ACTIVE
              </div>
              <p className="text-primary leading-relaxed">{activeSev1Incident}</p>
            </div>
            <span className="px-2 py-0.5 rounded bg-danger text-white font-mono text-[10px] font-bold shrink-0">
              P0 / SEV-1
            </span>
          </motion.div>
        )}

        {/* 90-Second Think-Aloud Nudger */}
        {showThinkAloudNudge && (
          <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-500 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                90-Second Think-Aloud Reminder: {currentInterviewer.name} hasn&apos;t heard from you in 90s—narrate your trade-offs, time complexity, or edge cases!
              </span>
            </div>
            <button
              onClick={() => setThinkAloudNudgeDismissed(true)}
              className="text-muted hover:text-primary font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Two-Column Video Call + Live Shared Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Distinct Specialist Interviewer Video + Live Waveform Ring + Transcript */}
          <div className="lg:col-span-5 rounded-xl border border-subtle bg-card flex flex-col h-[640px] lg:h-[700px] lg:sticky lg:top-20 overflow-hidden">
            <div className="relative p-4 bg-editor border-b border-subtle flex flex-col items-center gap-3">
              <div className="relative w-full max-w-[340px] flex items-center justify-center">
                <div
                  className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all duration-150 ${
                    isInterviewerSpeaking || aiThinking
                      ? 'border-accent'
                      : voiceCallActive && voicePhase === 'listening'
                      ? 'border-[#10B981]/80'
                      : 'border-subtle'
                  }`}
                >
                  <AnimeCharacterAvatar
                    profile={currentInterviewer}
                    isSpeaking={isInterviewerSpeaking || aiThinking}
                    isLiveListening={voiceCallActive && voicePhase === 'listening' && !isInterviewerSpeaking}
                    audioLevel={isInterviewerSpeaking ? 0.68 : voiceCallActive && voicePhase === 'listening' ? 0.36 : aiThinking ? 0.35 : 0}
                    nodTrigger={nodTrigger}
                    size="studio"
                  />

                  {/* Voice Call / Interactive Mode Status Pill */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 z-20">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold backdrop-blur-md border flex items-center gap-1.5 ${
                        voiceCallActive
                          ? isInterviewerSpeaking
                            ? 'bg-slate-950/80 border-accent/70 text-white'
                            : aiThinking
                            ? 'bg-slate-950/80 border-amber-400/70 text-amber-100'
                            : 'bg-slate-950/80 border-[#10B981]/70 text-emerald-100'
                          : 'bg-slate-950/80 border-[#10B981]/50 text-emerald-100'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          voiceCallActive
                            ? isInterviewerSpeaking
                              ? 'bg-accent animate-pulse'
                              : aiThinking
                              ? 'bg-amber-400 animate-pulse'
                              : 'bg-[#10B981] animate-pulse'
                            : 'bg-[#10B981]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {voiceCallActive
                          ? isInterviewerSpeaking
                            ? 'VOICE CALL · SPEAKING'
                            : aiThinking
                            ? 'VOICE CALL · THINKING'
                            : 'VOICE CALL · LISTENING'
                          : 'INTERACTIVE TEXT MODE'}
                      </span>
                    </span>

                    {voiceCallActive && voicePhase === 'listening' && !isInterviewerSpeaking && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#10B981]/25 border border-[#10B981]/60 text-emerald-100 backdrop-blur-md flex items-center gap-1">
                        <Mic className="w-3 h-3 text-[#10B981] animate-pulse" />
                        Mic Live
                      </span>
                    )}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3 flex items-end justify-between z-20">
                    <div>
                      <div className="text-xs font-bold text-white">{currentInterviewer.name}</div>
                      <div className="text-[10px] text-zinc-300">
                        {currentInterviewer.role} · {currentInterviewer.team}
                      </div>
                    </div>
                    {/* Animated Audio Bars */}
                    <div className="flex items-end gap-0.5 h-5" aria-hidden="true">
                      {[0.42, 0.88, 0.62, 1, 0.72, 0.5, 0.84].map((weight, idx) => {
                        const waveMod = isInterviewerSpeaking
                          ? 0.45 + 0.55 * Math.abs(Math.sin((speakingWaveTick + idx) * 1.15))
                          : aiThinking
                          ? 0.65
                          : voiceCallActive && voicePhase === 'listening'
                          ? 0.42
                          : 0;
                        const px = waveMod > 0 ? Math.max(4, Math.round(weight * waveMod * 20)) : 4;
                        return (
                          <span
                            key={idx}
                            className={`w-1 rounded-full transition-all duration-150 ${
                              isInterviewerSpeaking || aiThinking
                                ? 'bg-accent opacity-100'
                                : voiceCallActive && voicePhase === 'listening'
                                ? 'bg-[#10B981] opacity-90'
                                : 'bg-accent opacity-30'
                            }`}
                            style={{ height: `${px}px` }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Start / Stop Two-Way Voice Conversation + Natural Voice & Pacing Controls */}
              <div className="w-full max-w-[340px] flex flex-col gap-2">
                {!voiceCallActive ? (
                  <button
                    type="button"
                    onClick={startVoiceConversation}
                    className="btn-tactile w-full py-2 px-3 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover flex items-center justify-center gap-2 shadow-sm"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>🎙️ Talk to Interviewer</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBargeInMicClick}
                      className={`btn-tactile flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        isInterviewerSpeaking
                          ? 'bg-accent/20 border-accent text-accent hover:bg-accent/30'
                          : 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                      }`}
                    >
                      <Mic className={`w-3.5 h-3.5 ${!isInterviewerSpeaking && !aiThinking ? 'animate-pulse' : ''}`} />
                      <span>
                        {isInterviewerSpeaking
                          ? 'Interrupt & Speak'
                          : aiThinking
                          ? 'Thinking...'
                          : 'Listening (Speak)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={endVoiceConversation}
                      className="btn-tactile py-2 px-3 rounded-lg border border-danger/50 bg-danger/10 text-danger text-xs font-bold hover:bg-danger/20 flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>⏹️ Stop Voice</span>
                    </button>
                  </div>
                )}

                {/* Compact Voice Dropdown + Rate & Pitch Controls */}
                <div className="rounded-lg border border-subtle bg-card/85 px-2.5 py-2 space-y-1.5 text-[10px]">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-accent shrink-0" />
                    <label htmlFor="mock-voice-select" className="text-muted font-semibold shrink-0">
                      Voice
                    </label>
                    <select
                      id="mock-voice-select"
                      value={voicePrefs.voiceUri}
                      onChange={(e) => setVoicePrefs((prev) => ({ ...prev, voiceUri: e.target.value }))}
                      className="flex-1 min-w-0 rounded border border-subtle bg-canvas text-primary px-1.5 py-0.5 text-[10px] focus:outline-none focus:border-accent truncate"
                    >
                      <option value="auto">Auto Natural (Best English Voice)</option>
                      {availableVoices.map((v) => (
                        <option key={`${v.voiceURI}-${v.name}`} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <label className="flex items-center gap-1.5 text-muted">
                      <span className="font-semibold shrink-0">Pace</span>
                      <input
                        type="range"
                        min={0.95}
                        max={1.15}
                        step={0.01}
                        value={voicePrefs.rate}
                        onChange={(e) =>
                          setVoicePrefs((prev) => ({ ...prev, rate: parseFloat(e.target.value) }))
                        }
                        className="w-full accent-[var(--accent-primary)] h-1 cursor-pointer"
                      />
                      <span className="font-mono text-primary tabular-nums shrink-0">
                        {voicePrefs.rate.toFixed(2)}x
                      </span>
                    </label>
                    <label className="flex items-center gap-1.5 text-muted">
                      <span className="font-semibold shrink-0">Pitch</span>
                      <input
                        type="range"
                        min={0.95}
                        max={1.06}
                        step={0.01}
                        value={voicePrefs.pitch}
                        onChange={(e) =>
                          setVoicePrefs((prev) => ({ ...prev, pitch: parseFloat(e.target.value) }))
                        }
                        className="w-full accent-[var(--accent-primary)] h-1 cursor-pointer"
                      />
                      <span className="font-mono text-primary tabular-nums shrink-0">
                        {voicePrefs.pitch.toFixed(2)}
                      </span>
                    </label>
                  </div>
                </div>

                {voiceCallActive && (!speechRecognitionSupported || speechBlockedNote) && (
                  <p className="text-[10px] text-muted text-center leading-snug">
                    {speechBlockedNote ||
                      'Live browser speech recognition is unavailable here—type in the input box below and still hear natural voice replies.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {transcript.map((t, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-3 rounded-lg ${
                    t.speaker === 'interviewer'
                      ? 'bg-canvas border border-subtle'
                      : 'ml-6 bg-accent/15 border border-accent/30'
                  }`}
                >
                  <div className="font-semibold text-[11px] text-accent mb-1">
                    {t.speaker === 'interviewer' ? currentInterviewer.name : 'You (Candidate)'}
                  </div>
                  <p className="text-primary/90 leading-relaxed">{t.text}</p>
                </motion.div>
              ))}
              {voiceCallActive && liveVoiceDraft && (
                <div className="ml-6 p-3 rounded-lg bg-accent/10 border border-dashed border-[#10B981]/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[11px] text-[#10B981] flex items-center gap-1.5">
                      <Mic className="w-3 h-3 animate-pulse" />
                      You (Speaking live...)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const pending = voiceBufferRef.current.trim();
                        if (!pending) return;
                        voiceBufferRef.current = '';
                        setLiveVoiceDraft('');
                        stopSpeechRecognition();
                        void processCandidateUtteranceOrTurn(pending);
                      }}
                      className="px-2 py-0.5 rounded bg-accent text-accent-contrast text-[10px] font-bold hover:bg-accent-hover"
                    >
                      Send Now
                    </button>
                  </div>
                  <p className="text-primary/90 leading-relaxed">{liveVoiceDraft}</p>
                </div>
              )}
              {aiThinking && (
                <div className="text-xs text-accent px-2">
                  ✨ {currentInterviewer.name} is thinking...
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            <form
              onSubmit={handleSendTurn}
              className="p-3 border-t border-subtle flex items-center gap-2"
            >
              <button
                type="button"
                disabled={transcribingTarget !== null}
                onClick={() => toggleAudioTranscription('turn')}
                title={
                  recordingTarget === 'turn'
                    ? 'Stop & Transcribe with Gemini Audio'
                    : 'Record Technical Answer (Gemini Audio Transcription)'
                }
                className={`btn-tactile px-2.5 py-2 rounded-lg border transition-colors flex items-center gap-1 text-[11px] font-semibold shrink-0 ${
                  recordingTarget === 'turn'
                    ? 'bg-danger text-white border-danger'
                    : transcribingTarget === 'turn'
                    ? 'bg-accent/20 text-accent border-accent/50'
                    : 'border-subtle text-muted hover:border-accent hover:text-primary'
                }`}
              >
                {recordingTarget === 'turn' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </>
                ) : transcribingTarget === 'turn' ? (
                  'Transcribing...'
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    Dictate
                  </>
                )}
              </button>
              <input
                type="text"
                value={candidateInput}
                onChange={(e) => setCandidateInput(e.target.value)}
                placeholder={
                  recordingTarget === 'turn'
                    ? 'Recording... click Stop to transcribe DE terms'
                    : voiceCallActive
                    ? 'Speak aloud or type a quick note...'
                    : 'Type or click Dictate (Gemini Transcribe)...'
                }
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={aiThinking || !candidateInput.trim()}
                className="btn-tactile p-2 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Right: Mandatory 2-Min GCA Clarifying Gate -> Shared Pad */}
          <div className="lg:col-span-7 rounded-xl border border-subtle bg-card flex flex-col relative overflow-hidden">
            <div className="px-4 py-2.5 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                {gcaGateUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-success" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-accent" />
                )}
                Shared Interview Pad ({currentInterviewer.name} inspects live)
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-mono font-semibold text-primary flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      voiceCallActive ? 'bg-[#10B981] animate-pulse' : 'bg-[#10B981]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{voiceCallActive ? 'VOICE CONVERSATION ACTIVE' : 'INTERACTIVE TEXT MODE'}</span>
                </span>
                {gcaGateUnlocked && activeRoundStep.datasetId && activeRoundStep.workspaceMode === 'ide' && (
                  <button
                    onClick={handleRunScratchpadSql}
                    className="btn-tactile px-3 py-1 rounded-lg bg-accent/15 text-accent text-xs font-semibold hover:bg-accent/25 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3" />
                    Run SQL (sql.js)
                  </button>
                )}
              </div>
            </div>

            {(() => {
              const roundBriefing = buildMockRoundBriefing(
                activeMock,
                activeRoundStep
              );

              if (!gcaGateUnlocked) {
                return (
                  <div className="p-4 sm:p-5 space-y-4 text-xs bg-canvas">
                    <MockRoundBriefingCard
                      briefing={roundBriefing}
                      isOpen={roundBriefingOpen}
                      onToggle={() => setRoundBriefingOpen((v) => !v)}
                    />

                    <div className="rounded-xl border border-subtle bg-card p-4 sm:p-5 space-y-4">
                      <div className="inline-flex items-center gap-2 text-sm font-bold text-accent">
                        <ShieldCheck className="w-5 h-5" />
                        Step 1 (Mandatory 2-Min GCA Gate): Ask Clarifying Questions First
                      </div>
                      <p className="text-primary/85 leading-relaxed">
                        Google interviewers grade <strong>General Cognitive Ability (GCA)</strong> on whether you clarify constraints, data volume, late arrivals, and SLAs before jumping into code. Submit your clarifying questions below to unlock the shared editor.
                      </p>

                      <div className="space-y-1.5">
                        <div className="font-semibold text-muted">Suggested GCA Clarifications (click to add):</div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeRoundStep.clarifyingPrompts.map((cp, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setClarifyingInput((prev) => (prev ? `${prev} ${cp}` : cp))}
                              className="text-left px-2.5 py-1.5 rounded-lg border border-accent/35 bg-accent/10 text-primary text-[11px] hover:bg-accent/20"
                            >
                              + {cp}
                            </button>
                          ))}
                        </div>
                      </div>

                      <form onSubmit={handleSubmitClarifyingGate} className="space-y-2.5">
                        <textarea
                          value={clarifyingInput}
                          onChange={(e) => setClarifyingInput(e.target.value)}
                          placeholder="Type or record 2-3 clarifying questions on data scale, out-of-order arrivals, schema edge cases, or SLAs..."
                          className="w-full h-24 rounded-lg border border-subtle bg-canvas text-primary p-3 text-xs focus:outline-none focus:border-accent"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={transcribingTarget !== null}
                            onClick={() => toggleAudioTranscription('clarify')}
                            className={`btn-tactile px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
                              recordingTarget === 'clarify'
                                ? 'bg-danger text-white border-danger'
                                : 'border-subtle bg-canvas text-primary hover:border-accent'
                            }`}
                          >
                            {recordingTarget === 'clarify' ? (
                              <>
                                <Square className="w-3.5 h-3.5 fill-current" />
                                Stop &amp; Transcribe
                              </>
                            ) : transcribingTarget === 'clarify' ? (
                              'Transcribing Audio...'
                            ) : (
                              <>
                                <Mic className="w-3.5 h-3.5 text-accent" />
                                🎙️ Speak Clarifications (Gemini Transcribe)
                              </>
                            )}
                          </button>
                          <button
                            type="submit"
                            disabled={aiThinking}
                            className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast font-bold hover:bg-accent-hover"
                          >
                            🔓 Ask Clarifying Questions &amp; Unlock Editor
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                );
              }

              return (
                <div className="flex flex-col">
                  {clarifyingNotes && (
                    <div className="px-4 py-2 bg-secondary border-b border-subtle flex items-center gap-2 text-[11px] text-primary">
                      <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
                      <span className="font-semibold text-success shrink-0">GCA Clarifications Logged:</span>
                      <span className="text-muted truncate">{clarifyingNotes}</span>
                    </div>
                  )}
                  <div className="p-3 bg-canvas border-b border-subtle shrink-0">
                    <MockRoundBriefingCard
                      briefing={roundBriefing}
                      isOpen={roundBriefingOpen}
                      onToggle={() => setRoundBriefingOpen((v) => !v)}
                    />
                  </div>
                  <div className="p-3 bg-editor min-h-[320px]">
                    <textarea
                      value={scratchpad}
                      onChange={(e) => {
                        setScratchpad(e.target.value);
                        setLastCandidateActivitySec(elapsedSec);
                      }}
                      spellCheck={false}
                      placeholder="Write SQL, Python, architecture components, capacity math, or STAR+L bullets here..."
                      className="w-full min-h-[300px] bg-editor text-primary placeholder:text-muted font-mono text-xs leading-relaxed resize-y focus:outline-none p-2"
                    />
                  </div>

                  {sqlPreviewOutput && (
                    <pre
                      className={`p-3 border-t border-subtle bg-editor font-mono text-[11px] max-h-36 overflow-auto shrink-0 ${
                        sqlPreviewOutput.startsWith('❌') ? 'text-danger animate-shake' : 'text-success'
                      }`}
                    >
                      {sqlPreviewOutput}
                    </pre>
                  )}
                </div>
              );
            })()}

            <div className="p-4 border-t border-subtle text-xs space-y-2">
              <div className="font-semibold text-primary">
                Expected Hiring Signals ({activeRoundStep.roundLabel})
              </div>
              <div className="flex flex-wrap gap-2">
                {activeRoundStep.expectedSignals.map((sig, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-md bg-canvas border border-subtle text-primary text-[11px]"
                  >
                    ✅ {sig}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  // Assessment Hub Directory
  const completedIds = new Set(progress.mockHistory.map((m) => m.mockId));
  const filteredMocks = GOOGLE_MOCKS.filter((m) => {
    if (selectedTierFilter !== 'ALL' && m.tier !== selectedTierFilter) return false;
    if (selectedRoundFilter !== 'ALL' && m.roundType !== selectedRoundFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-subtle pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            🎯 Tier-1 Assessment Hub
          </h1>
          <p className="text-sm text-muted mt-1">
            50 End-to-End 6-Round Google Mock Interviews across 5 progressive tiers with 26+ distinct Google interviewers + 7 peer Tier-1 tracks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div className="flex items-center p-1 rounded-lg border border-subtle bg-card text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTargetLevel('L3/L4')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                targetLevel === 'L3/L4' ? 'bg-accent text-accent-contrast' : 'text-muted hover:text-primary'
              }`}
            >
              🎯 Target: Mid-Level L3/L4
            </button>
            <button
              type="button"
              onClick={() => setTargetLevel('L5')}
              className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                targetLevel === 'L5' ? 'bg-amber-500 text-[#09090B]' : 'text-muted hover:text-primary'
              }`}
            >
              👑 Target: Senior L5 (+Sev-1 Triage)
            </button>
          </div>
          <button
            onClick={() => onSelectMockNumber(1)}
            className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            🚀 Start 6-Round Mock #01
          </button>
        </div>
      </div>

      {/* Company Selector Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        <button
          onClick={() => setSelectedCompanyTab('google')}
          className={`btn-tactile p-3 rounded-xl border text-left transition-colors ${
            selectedCompanyTab === 'google'
              ? 'border-accent bg-accent/15'
              : 'border-subtle bg-card hover:border-accent'
          }`}
        >
          <div className="text-sm font-bold text-primary">🔍 Google</div>
          <div className="text-[11px] font-semibold text-success mt-1">50 × 6-Round Loops</div>
        </button>

        {PEER_COMPANIES.map((comp) => (
          <button
            key={comp.id}
            onClick={() => setSelectedCompanyTab(comp.id)}
            className={`btn-tactile p-3 rounded-xl border text-left transition-colors ${
              selectedCompanyTab === comp.id
                ? 'border-accent bg-accent/15'
                : 'border-subtle bg-card hover:border-accent'
            }`}
          >
            <div className="text-sm font-bold text-primary truncate">
              {comp.emoji} {comp.name}
            </div>
            <div className="text-[11px] text-muted mt-1">{comp.roundsCount} Rounds</div>
          </button>
        ))}
      </div>

      {selectedCompanyTab !== 'google' ? (
        (() => {
          const peer = PEER_COMPANIES.find((c) => c.id === selectedCompanyTab)!;
          return (
            <div className="rounded-xl border border-subtle bg-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-accent">
                    {peer.name} Assessment Track · {peer.roundsCount} Core Rounds
                  </div>
                  <h2 className="text-xl font-bold text-primary mt-1">
                    {peer.emoji} {peer.roleFocus}
                  </h2>
                </div>
                <button
                  onClick={() => onJumpToTrack(peer.recommendedTrackId)}
                  className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover whitespace-nowrap self-start"
                >
                  Open Linked Question Track →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {peer.keyTopics.map((topic) => (
                  <span
                    key={topic}
                    className="px-3 py-1.5 rounded-lg border border-subtle bg-canvas text-primary text-xs font-medium"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          );
        })()
      ) : (
        <>
          {/* Tier Filter Pills */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setSelectedTierFilter('ALL')}
                className={`btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedTierFilter === 'ALL'
                    ? 'bg-accent text-accent-contrast'
                    : 'border border-subtle bg-card text-primary hover:border-accent'
                }`}
              >
                All 5 Tiers (50 Mocks)
              </button>
              {MOCK_TIERS.map((tier) => (
                <button
                  key={tier}
                  onClick={() => setSelectedTierFilter(tier)}
                  className={`btn-tactile px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedTierFilter === tier
                      ? 'bg-accent text-accent-contrast font-semibold'
                      : 'border border-subtle bg-card text-primary hover:border-accent'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            {/* Lead Round Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setSelectedRoundFilter('ALL')}
                className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                  selectedRoundFilter === 'ALL'
                    ? 'bg-accent/20 text-accent'
                    : 'text-muted hover:text-primary'
                }`}
              >
                All Lead Rounds
              </button>
              {GOOGLE_ROUND_ORDER.map((round) => (
                <button
                  key={round}
                  onClick={() => setSelectedRoundFilter(round)}
                  className={`btn-tactile px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${
                    selectedRoundFilter === round
                      ? 'bg-accent/20 text-accent font-semibold'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  {round}
                </button>
              ))}
            </div>
          </div>

          {/* 50 Mocks Staggered Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMocks.map((mock, idx) => {
              const isDone = completedIds.has(mock.id);
              const latestAttempt = progress.mockHistory.find((h) => h.mockId === mock.id);

              return (
                <motion.div
                  key={mock.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(0.35, idx * 0.015) }}
                  className="rounded-xl border border-subtle bg-card p-4 flex flex-col justify-between gap-3 hover:border-accent transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-accent">{mock.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          mock.difficulty === 'Easy'
                            ? 'badge-easy'
                            : mock.difficulty === 'Medium'
                            ? 'badge-medium'
                            : 'badge-hard'
                        }`}
                      >
                        {mock.difficulty === 'Easy' ? '🟢' : mock.difficulty === 'Medium' ? '🟡' : '🔴'}{' '}
                        {mock.difficulty}
                      </span>
                    </div>

                    <div className="mt-1 text-[11px] font-medium text-muted">
                      {mock.tier} · 6 Sequential Rounds
                    </div>

                    <h3 className="mt-1.5 text-sm font-bold text-primary">
                      {mock.title}
                    </h3>

                    <p className="mt-1.5 text-xs text-muted line-clamp-2">
                      {mock.questionPrompt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-subtle flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="rounded-full border border-accent/60 p-0.5 bg-elevated shrink-0">
                        <AnimeCharacterAvatar profile={mock.interviewerProfile} size="sm" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold truncate text-primary">
                          {mock.interviewerName}
                        </div>
                        {isDone && latestAttempt ? (
                          <div className="text-[10px] font-semibold text-success flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {latestAttempt.verdict} ({latestAttempt.score}/100)
                          </div>
                        ) : (
                          <div className="text-[10px] text-muted truncate">{mock.interviewerProfile.role}</div>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => onSelectMockNumber(mock.mockNumber)}
                      className="btn-tactile px-3 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover whitespace-nowrap shrink-0"
                    >
                      {isDone ? 'Retake' : 'Start 6-Round'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
