import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileBarChart2,
  Flag,
  Mic,
  MicOff,
  Pause,
  Play,
  Printer,
  Send,
  Square,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../lib/api';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatTile,
  SuccessBanner,
  Surface,
  Textarea,
  useToast,
} from '../components/ui';

const TOPIC_OPTIONS = [
  'Java',
  'Python',
  'JavaScript',
  'OOP',
  'DSA',
  'Collections',
  'Multithreading',
  'SQL',
  'Spring Boot',
  'REST APIs',
  'Database Design',
  'System Design',
  'React',
  'Machine Learning',
  'Generative AI',
];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Interview Setup
export function InterviewSetupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic');
  const initialType = searchParams.get('type');
  const initialRole = searchParams.get('role');

  const [jobRole, setJobRole] = useState(initialRole || 'Full-Stack Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState('Mid-Level (2–4 yrs)');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [language, setLanguage] = useState<'English' | 'Telugu'>('English');
  const [interviewType, setInterviewType] = useState(initialType || 'Technical');
  const [mode, setMode] = useState<'TEXT' | 'VOICE'>('TEXT');
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    initialTopic ? [initialTopic] : ['Java', 'SQL', 'System Design']
  );
  const [starting, setStarting] = useState(false);
  const submitLockRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const toggleTopic = (t: string) => {
    setSelectedTopics((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((x) => x !== t)
          : prev
        : prev.length < 6
          ? [...prev, t]
          : prev
    );
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    if (!jobRole.trim()) {
      setError('Please enter a target job role before starting.');
      return;
    }
    if (selectedTopics.length === 0) {
      setError('Select at least one technical topic.');
      return;
    }
    submitLockRef.current = true;
    setError(null);
    setStarting(true);
    try {
      const res = await apiRequest<{ interviewId?: number }>('/api/v1/interviews', {
        method: 'POST',
        body: {
          jobRole: jobRole.trim(),
          experienceLevel,
          difficulty,
          durationMinutes: Number(durationMinutes),
          topics: selectedTopics,
          language,
          interviewType,
          mode,
        },
      });
      const newId = Number(res?.interviewId);
      if (!Number.isInteger(newId) || newId <= 0) {
        throw new Error('The server did not return a valid interview session ID. Please try again.');
      }
      if (mode === 'VOICE') {
        navigate(`/voice-interview?session=${newId}`);
      } else {
        navigate(`/interview/${newId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start interview.');
    } finally {
      submitLockRef.current = false;
      setStarting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Configure AI Interview"
        subtitle="The Interview Planner Agent reads your Interview DNA and resume projects to adapt difficulty and eliminate repetitive prompts."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <Surface className="p-6 sm:p-8">
        <form onSubmit={handleStart} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Target Job Role"
              required
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
            />
            <Select
              label="Interview Track"
              value={interviewType}
              onChange={(e) => setInterviewType(e.target.value)}
            >
              <option value="Technical">Technical Deep-Dive</option>
              <option value="HR">HR &amp; Behavioral (STAR)</option>
              <option value="Coding">Coding &amp; Algorithms</option>
              <option value="Project-based">Resume Project-Based</option>
              <option value="SQL">SQL &amp; Database Internals</option>
              <option value="System design">System Design</option>
              <option value="Full-stack">Full-Stack Architecture</option>
              <option value="AI/ML">AI / ML &amp; RAG</option>
            </Select>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <Select
              label="Experience Level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
            >
              <option value="Student / Intern">Student / Intern</option>
              <option value="Fresh Graduate (0–1 yr)">Fresh Graduate (0–1 yr)</option>
              <option value="Mid-Level (2–4 yrs)">Mid-Level (2–4 yrs)</option>
              <option value="Senior (5+ yrs)">Senior (5+ yrs)</option>
            </Select>
            <Select
              label="Initial Difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </Select>
            <Select
              label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'English' | 'Telugu')}
            >
              <option value="English">English</option>
              <option value="Telugu">Telugu</option>
            </Select>
            <Select
              label="Duration"
              value={String(durationMinutes)}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            >
              <option value="15">15 Minutes</option>
              <option value="30">30 Minutes</option>
              <option value="45">45 Minutes</option>
              <option value="60">60 Minutes</option>
            </Select>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Interview Studio Mode
            </span>
            <div className="inline-flex flex-wrap p-1 rounded-lg bg-slate-100 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] gap-1">
              {(['TEXT', 'VOICE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === m
                      ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m === 'TEXT' ? 'Adaptive Interview Room (Text + Mic)' : 'Dedicated Voice Studio'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Technical Topics (select 1–6)
            </span>
            <div className="flex flex-wrap gap-2">
              {TOPIC_OPTIONS.map((t) => {
                const active = selectedTopics.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTopic(t)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white dark:bg-[#141822] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.08] hover:border-violet-500/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Every turn persists immediately so interrupted sessions can be resumed without data loss.
            </span>
            <Button type="submit" loading={starting} size="lg">
              <Play className="w-3.5 h-3.5" />
              <span>Launch AI Interview Room</span>
            </Button>
          </div>
        </form>
      </Surface>
    </div>
  );
}

interface InterviewTurn {
  question: {
    id: number;
    sequenceNo: number;
    topic: string;
    difficulty: string;
    questionText: string;
    isFollowUp: boolean;
    ragCitations: string[];
  };
  answer: { id: number; answerText: string; inputMode: string } | null;
  evaluation: {
    id: number;
    overallScore: number;
    categoryScores: Record<string, number>;
    correctConcepts: string[];
    missingConcepts: string[];
    strengths: string[];
    weaknesses: string[];
    improvementSuggestions: string[];
    supportingEvidence: string[];
    confidence: number;
    recommendedDifficulty: string;
    challenged?: boolean;
  } | null;
}

// Cinematic Dark Focus AI Interview Room
export function InterviewRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [interview, setInterview] = useState<Record<string, unknown> | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [answerText, setAnswerText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [agentTrace, setAgentTrace] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Interview timer & pause/resume
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);

  // Integrated microphone STT & TTS audio controls
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [audioStatus, setAudioStatus] = useState<'Ready' | 'Listening' | 'Paused' | 'Text Mode'>('Ready');
  const [selectedReviewIndex, setSelectedReviewIndex] = useState<number | null>(null);

  // Challenge evaluation modal state
  const [challengeEvalId, setChallengeEvalId] = useState<number | null>(null);
  const [challengeReason, setChallengeReason] = useState('');
  const [challenging, setChallenging] = useState(false);

  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  useEffect(() => {
    if (paused || loading) return;
    const interval = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [paused, loading]);

  const speakQuestion = (text: string, lang: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'Telugu' ? 'te-IN' : 'en-US';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const loadSession = async () => {
    const parsedId = Number(id);
    if (!id || !Number.isInteger(parsedId) || parsedId <= 0) {
      setError('Invalid interview session ID. Please launch a new interview from Setup.');
      setInterview(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ interview: Record<string, unknown>; turns: InterviewTurn[] }>(
        `/api/v1/interviews/${parsedId}`
      );
      setInterview(res.interview);
      setTurns(res.turns);
      setSelectedReviewIndex(null);
      const strat = res.interview.strategy as { agentTrace?: string[] } | undefined;
      if (strat?.agentTrace) setAgentTrace(strat.agentTrace);
      const pending = res.turns.find((t) => !t.answer);
      if (pending && ttsEnabled) {
        speakQuestion(pending.question.questionText, String(res.interview.language || 'English'));
      }
    } catch (err) {
      setInterview(null);
      setError(err instanceof Error ? err.message : 'Unable to load interview session.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [id]);

  const currentTurn = turns.find((t) => !t.answer);
  const completedTurns = turns.filter((t) => t.answer);
  const lastCompleted = completedTurns[completedTurns.length - 1] || null;
  const activeDisplayTurn =
    selectedReviewIndex !== null ? turns[selectedReviewIndex] : currentTurn || lastCompleted;

  const toggleMic = () => {
    if (paused) {
      setError('Resume the interview session before enabling the microphone.');
      return;
    }
    if (micActive) {
      recognitionRef.current?.stop();
      setMicActive(false);
      setAudioStatus('Ready');
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => Record<string, unknown>; webkitSpeechRecognition?: new () => Record<string, unknown> })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => Record<string, unknown> })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setAudioStatus('Text Mode');
      setError('Browser SpeechRecognition API is unavailable here. Type your response below seamlessly.');
      return;
    }

    setError(null);
    const rec = new SpeechRec() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };
    rec.lang = String(interview?.language || 'English') === 'Telugu' ? 'te-IN' : 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let combined = '';
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript + ' ';
      }
      setAnswerText(combined.trim());
    };
    rec.onerror = (ev) => {
      setError(`Microphone notice: ${ev.error}. Continue editing in the transcript box.`);
      setMicActive(false);
      setAudioStatus('Text Mode');
    };
    rec.onend = () => {
      setMicActive(false);
      setAudioStatus('Ready');
    };
    recognitionRef.current = rec;
    rec.start();
    setMicActive(true);
    setAudioStatus('Listening');
  };

  const togglePause = () => {
    if (!paused && micActive) {
      recognitionRef.current?.stop();
      setMicActive(false);
    }
    setPaused((p) => {
      const next = !p;
      setAudioStatus(next ? 'Paused' : 'Ready');
      return next;
    });
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTurn || answerText.trim().length < 5 || paused) return;
    if (micActive) {
      recognitionRef.current?.stop();
      setMicActive(false);
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{
        evaluation: { overallScore?: number; agentTrace?: string[] };
        dnaUpdate?: { skillName: string; score: number; level: string } | null;
      }>(`/api/v1/interviews/${id}/answer`, {
        method: 'POST',
        body: {
          questionId: currentTurn.question.id,
          answerText,
          inputMode: audioStatus === 'Listening' ? 'VOICE' : 'TEXT',
        },
      });
      setAnswerText('');
      if (res.evaluation.agentTrace) setAgentTrace(res.evaluation.agentTrace);
      if (res.dnaUpdate) {
        const msg = `DNA updated: ${res.dnaUpdate.skillName} → ${res.dnaUpdate.score}% (${res.dnaUpdate.level})`;
        setNotice(msg);
        pushToast(msg, 'success');
      }
      await loadSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async () => {
    setCompleting(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/interviews/${id}/complete`, { method: 'POST' });
      pushToast('Interview report generated.', 'success');
      navigate(`/reports/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate final report.');
      setEndDialogOpen(false);
    } finally {
      setCompleting(false);
    }
  };

  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeEvalId) return;
    setChallenging(true);
    try {
      await apiRequest(`/api/v1/evaluations/${challengeEvalId}/challenge`, {
        method: 'POST',
        body: { reason: challengeReason },
      });
      setChallengeEvalId(null);
      setChallengeReason('');
      setNotice('Evaluation flagged for authorized human reviewer calibration.');
      pushToast('Challenge submitted for human review.', 'info');
      await loadSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit challenge.');
    } finally {
      setChallenging(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading interview session..." />;
  if (!interview) {
    return (
      <Surface className="p-8 max-w-xl mx-auto mt-8 text-center space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Interview session unavailable
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {error || 'The requested interview session could not be found.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button variant="secondary" onClick={loadSession}>
            Retry
          </Button>
          <Link
            to="/interview/setup"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
          >
            Configure New Interview
          </Link>
        </div>
      </Surface>
    );
  }

  const isCompleted = String(interview.status || '') === 'COMPLETED';
  const progressPct = turns.length > 0 ? Math.round((completedTurns.length / Math.max(turns.length, 5)) * 100) : 0;

  return (
    <div className="rounded-xl bg-[#0B0D13] text-slate-100 border border-white/[0.08] p-4 sm:p-6 space-y-5">
      {/* Distraction-Free Top Control Bar */}
      <div className="space-y-3 pb-4 border-b border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-medium">
              <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-slate-200">{String(interview.interview_type)}</span>
              <span className="text-slate-600">/</span>
              <span className="text-violet-400">{String(interview.current_difficulty)}</span>
              <span className="text-slate-600">/</span>
              <span className="font-mono tabular-nums">
                {completedTurns.length} answered
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-semibold text-white tracking-tight truncate">
              {String(interview.job_role_title)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Timer */}
            <div className="px-3 py-1.5 rounded-lg bg-[#141822] border border-white/[0.08] flex items-center gap-2 text-xs">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-mono tabular-nums font-medium text-white">
                {formatTimer(elapsedSec)}
              </span>
              <span className="text-slate-600">·</span>
              <span className={isCompleted ? 'text-slate-400' : paused ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'}>
                {isCompleted ? 'Completed' : paused ? 'Paused' : 'Live'}
              </span>
            </div>

            {isCompleted ? (
              <Link
                to={`/reports/${id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <FileBarChart2 className="w-3.5 h-3.5" />
                <span>View Report</span>
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141822] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>

                <Button variant="danger" size="sm" onClick={() => setEndDialogOpen(true)}>
                  <Square className="w-3 h-3" />
                  <span>End Interview</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Compact progress hairline */}
        <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full bg-violet-500 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(8, progressPct))}%` }}
          />
        </div>
      </div>

      {isCompleted && (
        <div className="p-3.5 rounded-lg bg-[#141822] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <span>This interview session is completed and locked. Review your recorded turns below or inspect the full evaluation report.</span>
          <Link to={`/reports/${id}`} className="font-medium text-cyan-400 hover:underline whitespace-nowrap">
            Open Assessment Report →
          </Link>
        </div>
      )}

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      {/* Main Split Studio */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Question Panel + Candidate Response */}
        <div className="lg:col-span-8 space-y-4">
          {activeDisplayTurn && (
            <div className="p-5 sm:p-6 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  <span className="font-semibold text-white">
                    Question {activeDisplayTurn.question.sequenceNo}
                  </span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span>{activeDisplayTurn.question.topic}</span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span className="text-violet-400">{activeDisplayTurn.question.difficulty}</span>
                  {activeDisplayTurn.question.isFollowUp ? ' · Follow-up' : ''}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      speakQuestion(
                        activeDisplayTurn.question.questionText,
                        String(interview.language || 'English')
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141822] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Read Aloud</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsEnabled((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141822] border border-white/[0.08] text-xs text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{ttsEnabled ? 'Auto-Voice On' : 'Auto-Voice Off'}</span>
                  </button>
                </div>
              </div>

              <div className="text-base sm:text-lg font-medium text-white leading-relaxed">
                {activeDisplayTurn.question.questionText}
              </div>

              {activeDisplayTurn.question.ragCitations?.length > 0 && (
                <div className="text-[11px] font-mono text-slate-400 pt-3 border-t border-white/[0.06]">
                  Sources: {activeDisplayTurn.question.ragCitations.join(' · ')}
                </div>
              )}
            </div>
          )}

          {/* Candidate Answer / Transcript Workspace */}
          {!isCompleted && selectedReviewIndex === null && currentTurn ? (
            <form
              onSubmit={handleSubmitAnswer}
              className="p-5 sm:p-6 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <UserCheck className="w-3.5 h-3.5 text-violet-400" />
                  <span className="font-medium text-white">Your Response</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400">
                    Mic: <strong className="text-cyan-400 font-medium">{audioStatus}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleMic}
                  disabled={paused}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    micActive
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'bg-[#141822] hover:bg-white/[0.08] text-slate-200 border border-white/[0.08]'
                  }`}
                >
                  {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-cyan-400" />}
                  <span>{micActive ? 'Stop Microphone' : 'Speak Answer'}</span>
                </button>
              </div>

              <textarea
                rows={7}
                disabled={paused}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder={
                  paused
                    ? 'Interview is paused. Click Resume above to continue answering...'
                    : 'Speak using the microphone or type a structured engineering explanation with trade-offs and concrete examples...'
                }
                required
                className="w-full px-3.5 py-3 text-sm rounded-lg bg-[#090B10] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 disabled:opacity-60 leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Evaluates your answer, updates Interview DNA, and prepares the next adaptive question.
                </span>
                <Button type="submit" loading={submitting} disabled={paused || answerText.trim().length < 5}>
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit &amp; Next Question</span>
                </Button>
              </div>
            </form>
          ) : (
            activeDisplayTurn?.answer && (
              <div className="p-5 sm:p-6 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-medium text-slate-300">
                    Recorded Response ({activeDisplayTurn.answer.inputMode})
                  </div>
                  {!isCompleted && currentTurn && (
                    <Button size="sm" onClick={() => setSelectedReviewIndex(null)}>
                      <span>Return to Q{currentTurn.question.sequenceNo}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>

                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {activeDisplayTurn.answer.answerText}
                </p>

                {activeDisplayTurn.evaluation && (
                  <div className="p-4 rounded-lg bg-[#090B10] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-cyan-400">
                        Rubric Breakdown
                      </span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-white">
                        {activeDisplayTurn.evaluation.overallScore}/100 ·{' '}
                        {Math.round(activeDisplayTurn.evaluation.confidence * 100)}% conf.
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {Object.entries(activeDisplayTurn.evaluation.categoryScores).map(([k, v]) => (
                        <div
                          key={k}
                          className="p-2.5 rounded-lg bg-[#0E1118] border border-white/[0.06] flex items-center justify-between"
                        >
                          <span className="text-slate-400 capitalize truncate pr-2">
                            {k.replace(/([A-Z])/g, ' $1')}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-white">{v}</span>
                        </div>
                      ))}
                    </div>
                    {activeDisplayTurn.evaluation.correctConcepts.length > 0 && (
                      <div className="text-xs text-emerald-400">
                        Verified: {activeDisplayTurn.evaluation.correctConcepts.join(', ')}
                      </div>
                    )}
                    {activeDisplayTurn.evaluation.missingConcepts.length > 0 && (
                      <div className="text-xs text-amber-400">
                        Missing: {activeDisplayTurn.evaluation.missingConcepts.join(', ')}
                      </div>
                    )}
                    <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        {activeDisplayTurn.evaluation.challenged
                          ? 'Challenged — queued for human calibration'
                          : 'Need human review on this score?'}
                      </span>
                      {!activeDisplayTurn.evaluation.challenged && (
                        <button
                          type="button"
                          onClick={() => setChallengeEvalId(activeDisplayTurn.evaluation!.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-white cursor-pointer"
                        >
                          <Flag className="w-3 h-3" />
                          <span>Challenge Score</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Right 4 Cols: Transcript & Agent Trace */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 sm:p-5 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">
                Session Transcript ({turns.length})
              </h2>
              <span className="font-mono tabular-nums text-xs text-cyan-400">
                {completedTurns.length} done
              </span>
            </div>

            <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
              {turns.map((t, idx) => {
                const isSelected =
                  selectedReviewIndex === idx || (selectedReviewIndex === null && !t.answer);
                return (
                  <button
                    key={t.question.id}
                    type="button"
                    onClick={() => setSelectedReviewIndex(t.answer ? idx : null)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-violet-600/15 border-violet-500/50'
                        : 'bg-[#090B10] border-white/[0.06] hover:border-white/[0.15]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-200">
                        Q{t.question.sequenceNo} · {t.question.topic}
                      </span>
                      <span className="font-mono tabular-nums text-cyan-400">
                        {t.evaluation ? `${t.evaluation.overallScore}/100` : 'Active'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400 line-clamp-2">
                      {t.question.questionText}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-3">
            <h2 className="text-xs font-semibold text-slate-200">
              Evaluation Pipeline Trace
            </h2>
            <div className="space-y-1.5">
              {agentTrace.length === 0 ? (
                <div className="text-xs text-slate-500">
                  Submit an answer to inspect live retrieval, rubric scoring, and DNA updates.
                </div>
              ) : (
                agentTrace.map((step, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg bg-[#090B10] border border-white/[0.06] text-[11px] font-mono text-slate-300"
                  >
                    {step}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* End Interview Confirmation Dialog */}
      <ConfirmDialog
        open={endDialogOpen}
        title="End Interview & Generate Report?"
        description={`You have answered ${completedTurns.length} question(s). Ending the interview will lock this session and synthesize your full evidence-backed assessment report.`}
        confirmLabel="Finish & Generate Report"
        variant="primary"
        loading={completing}
        onConfirm={handleComplete}
        onCancel={() => setEndDialogOpen(false)}
      />

      {/* Challenge Evaluation Modal */}
      <Modal
        open={challengeEvalId !== null}
        title="Challenge AI Evaluation"
        onClose={() => setChallengeEvalId(null)}
      >
        <form onSubmit={handleSubmitChallenge} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Provide technical context explaining why this answer merits authorized human calibration.
          </p>
          <Textarea
            label="Justification"
            rows={4}
            required
            minLength={10}
            value={challengeReason}
            onChange={(e) => setChallengeReason(e.target.value)}
            placeholder="Explain which concepts or trade-offs you addressed that were under-credited..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setChallengeEvalId(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={challenging}>
              Submit Challenge
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// Voice & Multilingual Interview Studio (English + Telugu, Explicit Consent, Text Fallback)
export function VoiceInterviewPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [sessionId, setSessionId] = useState<number | null>(
    searchParams.get('session') ? Number(searchParams.get('session')) : null
  );
  const [language, setLanguage] = useState<'English' | 'Telugu'>('English');
  const [topic, setTopic] = useState('Java');
  const [consentGranted, setConsentGranted] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [micStatus, setMicStatus] = useState<'Idle' | 'Listening' | 'Paused' | 'Unsupported'>('Idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<{ start: () => void; stop: () => void; abort: () => void } | null>(null);

  const speakText = (text: string, lang: 'English' | 'Telugu') => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'Telugu' ? 'te-IN' : 'en-US';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const loadVoiceSession = async (sid: number) => {
    try {
      const res = await apiRequest<{
        interview: { language: 'English' | 'Telugu' };
        turns: InterviewTurn[];
      }>(`/api/v1/interviews/${sid}`);
      setLanguage(res.interview.language || 'English');
      setTurns(res.turns);
      const pending = res.turns.find((t) => !t.answer);
      if (pending) speakText(pending.question.questionText, res.interview.language || 'English');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load voice session.');
    }
  };

  useEffect(() => {
    if (sessionId) loadVoiceSession(sessionId);
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [sessionId]);

  const startNewVoiceSession = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ interviewId: number }>('/api/v1/interviews', {
        method: 'POST',
        body: {
          jobRole: 'Software Engineer',
          experienceLevel: 'Mid-Level (2–4 yrs)',
          difficulty: 'Intermediate',
          durationMinutes: 20,
          topics: [topic],
          language,
          interviewType: 'Technical',
          mode: 'VOICE',
        },
      });
      setSessionId(res.interviewId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start voice interview.');
    } finally {
      setBusy(false);
    }
  };

  const startRecording = () => {
    if (!consentGranted) {
      setError('Please confirm microphone & transcription consent before starting voice capture.');
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => Record<string, unknown>; webkitSpeechRecognition?: new () => Record<string, unknown> })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => Record<string, unknown> })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicStatus('Unsupported');
      setError(
        'Browser SpeechRecognition API is unavailable in this environment. Use Text Fallback Mode below to continue seamlessly.'
      );
      return;
    }

    setError(null);
    const rec = new SpeechRec() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };
    rec.lang = language === 'Telugu' ? 'te-IN' : 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let combined = '';
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript + ' ';
      }
      setLiveTranscript(combined.trim());
    };
    rec.onerror = (ev) => {
      setError(`Microphone transcription notice: ${ev.error}. Continue editing in Text Fallback Mode.`);
      setIsRecording(false);
      setMicStatus('Idle');
    };
    rec.onend = () => {
      setIsRecording(false);
      setMicStatus('Idle');
    };
    recognitionRef.current = rec;
    rec.start();
    setIsRecording(true);
    setIsPaused(false);
    setMicStatus('Listening');
  };

  const stopRecording = () => {
    recognitionRef.current?.stop();
    setIsRecording(false);
    setMicStatus('Paused');
    setIsPaused(true);
  };

  const currentTurn = turns.find((t) => !t.answer);

  const submitVoiceResponse = async () => {
    if (!sessionId || !currentTurn || liveTranscript.trim().length < 5) {
      setError('Record or type at least 5 characters before submitting your answer.');
      return;
    }
    stopRecording();
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/interviews/${sessionId}/answer`, {
        method: 'POST',
        body: {
          questionId: currentTurn.question.id,
          answerText: liveTranscript.trim(),
          inputMode: isRecording || consentGranted ? 'VOICE' : 'TEXT',
        },
      });
      setLiveTranscript('');
      await loadVoiceSession(sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate response.');
    } finally {
      setBusy(false);
    }
  };

  const finishVoiceInterview = async () => {
    if (!sessionId) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/interviews/${sessionId}/complete`, { method: 'POST' });
      navigate(`/reports/${sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete interview.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Voice & Multilingual Interview Studio"
        subtitle="Supports English and Telugu voice interviews with live transcription, AI interviewer playback, and seamless text fallback. Accent and vocal emotion are never scored."
        action={
          sessionId && (
            <Button variant="secondary" loading={busy} onClick={finishVoiceInterview}>
              Complete &amp; View Report
            </Button>
          )
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {!sessionId ? (
        <Surface className="p-6 sm:p-8 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Select
              label="Interview Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'English' | 'Telugu')}
            >
              <option value="English">English (en-US)</option>
              <option value="Telugu">Telugu (te-IN)</option>
            </Select>
            <Select label="Primary Technical Topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
              {TOPIC_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] cursor-pointer">
            <input
              type="checkbox"
              checked={consentGranted}
              onChange={(e) => setConsentGranted(e.target.checked)}
              className="mt-1 accent-violet-600"
            />
            <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              I consent to browser microphone capture for live speech-to-text transcription during this session. Voice capture is optional—Text Fallback Mode is always available, and audio is never evaluated for accent or emotion.
            </span>
          </label>

          <Button loading={busy} onClick={startNewVoiceSession} size="lg">
            <Mic className="w-4 h-4" />
            <span>Start {language} Voice Interview</span>
          </Button>
        </Surface>
      ) : (
        <div className="rounded-xl bg-[#0B0D13] text-slate-100 border border-white/[0.08] p-5 sm:p-6 space-y-5">
          {currentTurn && (
            <div className="p-5 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  Question {currentTurn.question.sequenceNo} · {currentTurn.question.topic} · {language} · Mic:{' '}
                  <strong className="text-cyan-400 font-medium">{micStatus}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakText(currentTurn.question.questionText, language)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141822] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Replay Question</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsEnabled(!ttsEnabled)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141822] border border-white/[0.08] text-xs text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{ttsEnabled ? 'TTS On' : 'Muted'}</span>
                  </button>
                </div>
              </div>

              <div className="text-lg font-medium text-white leading-relaxed">
                {currentTurn.question.questionText}
              </div>

              {!consentGranted && (
                <label className="flex items-center gap-2.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={consentGranted}
                    onChange={(e) => setConsentGranted(e.target.checked)}
                    className="accent-violet-600"
                  />
                  <span>Grant microphone consent for speech-to-text transcription</span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <Button onClick={startRecording} variant="primary">
                    <Mic className="w-4 h-4" />
                    <span>{isPaused ? 'Resume Microphone' : 'Start Speaking'}</span>
                  </Button>
                ) : (
                  <Button onClick={stopRecording} variant="danger">
                    <Pause className="w-4 h-4" />
                    <span>Pause Recording</span>
                  </Button>
                )}
                <Button
                  variant="secondary"
                  disabled={!liveTranscript.trim()}
                  loading={busy}
                  onClick={submitVoiceResponse}
                >
                  <Send className="w-4 h-4" />
                  <span>Submit Transcript</span>
                </Button>
              </div>

              <textarea
                rows={4}
                value={liveTranscript}
                onChange={(e) => setLiveTranscript(e.target.value)}
                placeholder="Spoken transcription appears here in real time, or type your answer directly in Text Fallback Mode..."
                className="w-full px-3.5 py-3 text-sm rounded-lg bg-[#090B10] border border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
              />
            </div>
          )}

          <div className="p-5 rounded-xl bg-[#0E1118] border border-white/[0.08] space-y-3">
            <h2 className="text-xs font-semibold text-slate-200">
              Transcript &amp; Evaluation History
            </h2>
            {turns.filter((t) => t.answer).length === 0 ? (
              <div className="text-xs text-slate-500">
                Completed voice responses and structured feedback will appear here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {turns
                  .filter((t) => t.answer)
                  .map((t) => (
                    <div
                      key={t.question.id}
                      className="p-4 rounded-lg bg-[#090B10] border border-white/[0.06] space-y-2 text-sm"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Q{t.question.sequenceNo} · {t.question.topic}</span>
                        {t.evaluation && (
                          <span className="font-mono tabular-nums font-semibold text-cyan-400">
                            {t.evaluation.overallScore}/100
                          </span>
                        )}
                      </div>
                      <div className="font-medium text-white">{t.question.questionText}</div>
                      <div className="text-slate-300 text-xs">{t.answer?.answerText}</div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Interview History & Reports Index
export function InterviewHistoryPage({ reportsOnly = false }: { reportsOnly?: boolean }) {
  const [interviews, setInterviews] = useState<
    Array<{
      id: number;
      job_role_title: string;
      interview_type: string;
      difficulty: string;
      language: string;
      mode: string;
      status: string;
      overall_score: number | null;
      answered_count: number;
      started_at: string;
    }>
  >([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ interviews: typeof interviews }>('/api/v1/interviews')
      .then((res) => setInterviews(res.interviews))
      .finally(() => setLoading(false));
  }, []);

  const filtered = interviews.filter((iv) => {
    if (reportsOnly && iv.status !== 'COMPLETED') return false;
    const matchSearch =
      iv.job_role_title.toLowerCase().includes(search.toLowerCase()) ||
      iv.interview_type.toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === 'ALL' || iv.interview_type === typeFilter;
    return matchSearch && matchType;
  });

  if (loading) return <LoadingBlock label="Loading interview records..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={reportsOnly ? 'Interview Assessment Reports' : 'Interview History'}
        subtitle={
          reportsOnly
            ? 'Inspect evidence-backed interview reports, rubric breakdowns, and printable PDF summaries.'
            : 'Resume interrupted sessions or open completed assessment reports.'
        }
        action={
          <Link
            to="/interview/setup"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>New Interview</span>
          </Link>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Filter by job role or interview track..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="ALL">All Types</option>
          <option value="Technical">Technical</option>
          <option value="HR">HR</option>
          <option value="Coding">Coding</option>
          <option value="SQL">SQL</option>
          <option value="System design">System Design</option>
          <option value="Full-stack">Full-Stack</option>
          <option value="AI/ML">AI/ML</option>
        </Select>
      </div>

      <Surface className="overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={reportsOnly ? 'No completed reports yet' : 'No matching interview sessions'}
              description="Complete an adaptive interview session to generate an evidence-backed assessment report."
              action={
                <Link
                  to="/interview/setup"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
                >
                  Start Interview
                </Link>
              }
            />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5 font-medium">Role &amp; Mode</th>
                <th className="py-3.5 px-4 font-medium">Track · Difficulty</th>
                <th className="py-3.5 px-4 font-medium">Answers</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium text-right">Score</th>
                <th className="py-3.5 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((iv) => (
                <tr key={iv.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/30">
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {iv.job_role_title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {iv.mode} · {iv.language} · {iv.started_at.slice(0, 10)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {iv.interview_type} · {iv.difficulty}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs">
                    {iv.answered_count}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-medium">
                    <span
                      className={
                        iv.status === 'COMPLETED'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {iv.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold">
                    {iv.overall_score !== null ? `${iv.overall_score}%` : '—'}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <Link
                      to={
                        iv.status === 'COMPLETED'
                          ? `/reports/${iv.id}`
                          : iv.mode === 'VOICE'
                            ? `/voice-interview?session=${iv.id}`
                            : `/interview/${iv.id}`
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
                    >
                      <span>{iv.status === 'COMPLETED' ? 'Open Report' : 'Resume'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Surface>
    </div>
  );
}

// Detailed Printable / PDF Interview Report
export function InterviewReportPage() {
  const { interviewId } = useParams();
  const [data, setData] = useState<{
    interview: {
      id: number;
      job_role_title: string;
      interview_type: string;
      experience_level: string;
      overall_score: number | null;
      candidate_name: string;
      started_at: string;
      completed_at: string | null;
    };
    report: {
      executiveSummary?: string;
      keyStrengths?: string[];
      priorityGaps?: string[];
      nextSteps?: string[];
      readinessBand?: string;
    } | null;
    breakdown: Array<{
      sequence_no: number;
      topic: string;
      difficulty: string;
      question_text: string;
      answer_text: string | null;
      finalScore: number | null;
      overall_score: number | null;
      human_override_score: number | null;
      human_override_notes: string | null;
      categoryScores?: Record<string, number>;
      correctConcepts: string[];
      missingConcepts: string[];
      supportingEvidence: string[];
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<NonNullable<typeof data>>(`/api/v1/reports/${interviewId}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load report.'))
      .finally(() => setLoading(false));
  }, [interviewId]);

  if (loading) return <LoadingBlock label="Loading evidence-backed report..." />;
  if (error || !data) return <ErrorBanner message={error || 'Report unavailable.'} />;

  // Compute average rubric dimensions across answered items if available
  const dimTotals: Record<string, { sum: number; count: number }> = {};
  for (const b of data.breakdown) {
    if (b.categoryScores) {
      for (const [k, v] of Object.entries(b.categoryScores)) {
        if (!dimTotals[k]) dimTotals[k] = { sum: 0, count: 0 };
        dimTotals[k].sum += Number(v) || 0;
        dimTotals[k].count += 1;
      }
    }
  }
  const avgDimensions = Object.entries(dimTotals).map(([k, val]) => ({
    key: k,
    label: k.replace(/([A-Z])/g, ' $1'),
    avg: Math.round(val.sum / val.count),
  }));

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={`Interview Assessment Report #${data.interview.id}`}
        subtitle={`${data.interview.candidate_name} · ${data.interview.job_role_title} · ${data.interview.interview_type} · ${data.interview.started_at.slice(0, 10)}`}
        action={
          <Button className="no-print" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>Download / Print PDF</span>
          </Button>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <StatTile
          label="Overall Assessment"
          value={data.interview.overall_score !== null ? `${data.interview.overall_score}/100` : '—'}
          meta="Derived strictly from recorded evidence"
          accent="violet"
          icon={<FileBarChart2 className="w-4 h-4" />}
        />
        <StatTile
          label="Readiness Band"
          value={data.report?.readinessBand || 'Evaluated'}
          meta={data.interview.experience_level}
          accent="cyan"
        />
        <StatTile
          label="Evaluated Turns"
          value={data.breakdown.filter((b) => b.answer_text).length}
          meta="Synced to deterministic Interview DNA"
          accent="emerald"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {avgDimensions.length > 0 && (
        <Surface className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Rubric Dimension Breakdown
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {avgDimensions.length} dimensions evaluated
            </span>
          </div>
          <div className="h-56 w-full no-print">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={avgDimensions} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(124,58,237,0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0E1118',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                  formatter={(value: unknown) => [`${String(value)}/100`, 'Score']}
                />
                <Bar dataKey="avg" fill="#7C3AED" radius={[5, 5, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
            {avgDimensions.map((d) => (
              <div key={d.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize font-medium text-slate-700 dark:text-slate-300">
                    {d.label}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-violet-600 dark:text-violet-400">
                    {d.avg}/100
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{ width: `${Math.max(4, d.avg)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Surface>
      )}

      {data.report && (
        <Surface className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Executive Summary
            </h2>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {data.report.executiveSummary}
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-sm">
            <div>
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
                Strong Areas
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {(data.report.keyStrengths || []).map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-2">
                Improvement Areas
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {(data.report.priorityGaps || []).map((g, i) => (
                  <li key={i}>• {g}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-violet-700 dark:text-cyan-400 mb-2">
                Recommended Next Steps
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {(data.report.nextSteps || []).map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          </div>
        </Surface>
      )}

      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Question-by-Question Evidence Breakdown
        </h2>
        {data.breakdown.map((item) => (
          <Surface key={item.sequence_no} className="p-5 space-y-3 text-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>
                Q{item.sequence_no} · {item.topic} · {item.difficulty}
              </span>
              <span className="font-mono tabular-nums font-bold text-violet-700 dark:text-violet-400">
                {item.finalScore !== null ? `${item.finalScore}/100` : 'Unanswered'}
                {item.human_override_score !== null ? ' · Human Calibrated' : ''}
              </span>
            </div>
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {item.question_text}
            </div>
            {item.answer_text && (
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                {item.answer_text}
              </div>
            )}
            {item.human_override_notes && (
              <div className="text-xs text-cyan-700 dark:text-cyan-300 font-medium">
                Human Reviewer Note: {item.human_override_notes}
              </div>
            )}
            {item.supportingEvidence.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Supporting RAG Evidence: {item.supportingEvidence.join(' · ')}
              </div>
            )}
          </Surface>
        ))}
      </div>
    </div>
  );
}
