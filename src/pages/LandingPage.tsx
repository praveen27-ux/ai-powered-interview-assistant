import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  Dna,
  FileBarChart2,
  FileSearch,
  GraduationCap,
  Menu,
  Mic,
  Moon,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../lib/api';
import { BrandMark, Button, ErrorBanner, cn } from '../components/ui';

interface PublicStats {
  skillsCount: number;
  questionsCount: number;
  knowledgeChunksCount: number;
  codingProblemsCount: number;
  completedInterviewsCount: number;
  activeJobsCount: number;
  evaluationsCount: number;
}

const PREVIEW_SKILLS = [
  { skill: 'Java', score: 86, confidence: 82 },
  { skill: 'SQL', score: 84, confidence: 79 },
  { skill: 'System Design', score: 76, confidence: 72 },
  { skill: 'DSA', score: 81, confidence: 80 },
  { skill: 'React', score: 79, confidence: 71 },
];

const PREVIEW_TREND = [
  { round: 'Round 1', score: 62 },
  { round: 'Round 2', score: 68 },
  { round: 'Round 3', score: 74 },
  { round: 'Round 4', score: 79 },
  { round: 'Round 5', score: 85 },
];

const CAPABILITIES = [
  {
    index: '01',
    title: 'Adaptive AI Interviews',
    description:
      'Dynamic technical, HR STAR, and project-based rounds that adapt follow-up depth in real time based on your answers.',
    route: '/interview/setup',
    cta: 'Start Interview',
    icon: Mic,
    span: 'lg:col-span-7',
  },
  {
    index: '02',
    title: 'Technical Coding Assessments',
    description:
      'Full Monaco IDE with isolated JavaScript, Python, and ephemeral SQL execution against visible and hidden test cases.',
    route: '/coding',
    cta: 'Open Coding IDE',
    icon: Code2,
    span: 'lg:col-span-5',
  },
  {
    index: '03',
    title: 'Interview DNA Analytics',
    description:
      'Deterministic, recency-weighted skill proficiency computed from verified assessment evidence rather than opaque AI guesses.',
    route: '/dna',
    cta: 'View Interview DNA',
    icon: Dna,
    span: 'lg:col-span-5',
  },
  {
    index: '04',
    title: 'Evidence-Backed Results',
    description:
      'Multi-dimension rubric reports with per-question breakdowns, reference citations, printable PDF export, and human calibration.',
    route: '/reports',
    cta: 'Explore Reports',
    icon: FileBarChart2,
    span: 'lg:col-span-7',
  },
  {
    index: '05',
    title: 'Resume Intelligence',
    description:
      'Extract skills, projects, and experience from uploaded resumes to generate tailored project-grounded interview probes.',
    route: '/resume/upload',
    cta: 'Analyze Resume',
    icon: FileSearch,
    span: 'lg:col-span-4',
  },
  {
    index: '06',
    title: 'System Design Canvas',
    description:
      'Sketch distributed architectures and receive structured feedback across scalability, caching, reliability, and trade-offs.',
    route: '/system-design',
    cta: 'Open Studio',
    icon: Workflow,
    span: 'lg:col-span-4',
  },
  {
    index: '07',
    title: 'AI Learning Coach',
    description:
      'Convert weak areas into time-boxed weekly drills, daily practice tasks, and targeted reassessment checkpoints.',
    route: '/learning',
    cta: 'Open Coach',
    icon: GraduationCap,
    span: 'lg:col-span-4',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Configure role and track',
    detail: 'Choose your target role, experience level, interview track, duration, language (English or Telugu), and focus topics.',
    route: '/interview/setup',
  },
  {
    step: '02',
    title: 'Complete adaptive rounds',
    detail: 'Answer voice or text questions with live transcripts, or solve coding challenges inside an isolated test runner.',
    route: '/voice-interview',
  },
  {
    step: '03',
    title: 'Review rubric evaluation',
    detail: 'Inspect technical accuracy, conceptual depth, problem-solving, and reference-grounded strengths and gaps.',
    route: '/reports',
  },
  {
    step: '04',
    title: 'Close skill gaps',
    detail: 'Follow a prioritized learning roadmap generated directly from your lowest-scoring verified skills.',
    route: '/learning',
  },
];

const FAQS = [
  {
    q: 'How does InterviewX.ai evaluate candidate answers?',
    a: 'Every answer is scored across six structured technical rubric dimensions grounded in retrieved engineering references. Scores feed a deterministic Interview DNA engine that applies explicit source weights: Resume Claims (0.15x provisional), Theory Answers (0.55x), System Design (0.80x), Coding Sandbox Tests (0.85x), and Human Calibration (1.00x).',
  },
  {
    q: 'Which languages are supported for voice interviews?',
    a: 'Voice interviews support English and Telugu via browser speech recognition and speech synthesis, with an editable live transcript and instant text fallback at any point. Only technical content is evaluated — never accent, tone, or facial expressions.',
  },
  {
    q: 'How does the coding assessment runner execute code?',
    a: 'JavaScript runs in an isolated Node VM context with timeouts, Python runs in isolated mode (-I) with static import blocklists, and SQL executes inside ephemeral in-memory databases destroyed immediately after test verification.',
  },
  {
    q: 'Can candidates control who sees their interview results?',
    a: 'Yes. Candidates control recruiter visibility consent, export their complete data as JSON, delete their account, and challenge any evaluation score for authorized human review directly from Settings.',
  },
];

export function LandingPage() {
  const { user, loginDemo } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [stats, setStats] = useState<PublicStats | null>(null);
  const [heroTab, setHeroTab] = useState<'interview' | 'coding' | 'results'>('interview');
  const [voiceLang, setVoiceLang] = useState<'English' | 'Telugu'>('English');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<PublicStats>('/api/v1/public/stats', { skipAuth: true })
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  const workspaceHome =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'RECRUITER' ? '/recruiter' : '/dashboard';

  const handleDemo = async (role: 'CANDIDATE' | 'RECRUITER', targetRoute?: string) => {
    setError(null);
    const key = targetRoute ? `${role}:${targetRoute}` : role;
    setDemoLoading(key);
    try {
      await loginDemo(role);
      navigate(targetRoute ?? (role === 'RECRUITER' ? '/recruiter' : '/dashboard'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch demo workspace.');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleOpenModule = (route: string) => {
    if (user) {
      navigate(route);
    } else {
      handleDemo('CANDIDATE', route);
    }
  };

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
  const tickFill = theme === 'dark' ? '#64748b' : '#64748b';

  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#090B10] text-slate-900 dark:text-slate-100 overflow-x-clip">
      {/* Top Bar — Strict 3-Zone SaaS Contract */}
      <header className="sticky top-0 z-40 h-14 px-4 sm:px-6 lg:px-10 bg-white/90 dark:bg-[#090B10]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.07]">
        <div className="max-w-[1280px] h-full mx-auto flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0 whitespace-nowrap">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-600 dark:text-slate-400">
            <a href="#product" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Product
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#analytics" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Analytics
            </a>
            {!user && (
              <Link to="/login" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
                Sign In
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to={user ? workspaceHome : '/register'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>{user ? 'Dashboard' : 'Get Started'}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden overflow-hidden bg-white dark:bg-[#0E1118] border-b border-slate-200 dark:border-white/[0.08] px-5 py-4 space-y-3 text-sm"
          >
            <div className="flex flex-col gap-2.5 text-slate-700 dark:text-slate-300">
              <a href="#product" onClick={() => setMobileMenuOpen(false)}>Product</a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#analytics" onClick={() => setMobileMenuOpen(false)}>Analytics</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.07] flex items-center gap-2.5">
              {user ? (
                <Link
                  to={workspaceHome}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2 rounded-lg bg-violet-600 text-white font-medium text-xs"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs font-medium"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-2 rounded-lg bg-violet-600 text-white font-medium text-xs"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <section id="product" className="relative hero-lavender-mesh border-b border-slate-200/80 dark:border-white/[0.07]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-16 lg:pt-20 lg:pb-24">
          {error && (
            <div className="mb-6">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 space-y-6"
            >
              <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
                Autonomous Interview Platform
              </div>

              <h1 className="font-display text-4xl sm:text-[46px] lg:text-[50px] font-bold tracking-[-0.03em] leading-[1.08] text-slate-900 dark:text-white">
                Your Skills. Your Interview. Your Next Opportunity.
              </h1>

              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                Experience realistic AI-powered interviews, intelligent coding assessments, and personalized performance insights to become interview-ready.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={user ? '/interview/setup' : '/register'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Start Free Interview</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Button
                  variant="secondary"
                  size="lg"
                  loading={demoLoading === 'CANDIDATE'}
                  onClick={() => (user ? navigate(workspaceHome) : handleDemo('CANDIDATE'))}
                >
                  Explore Platform
                </Button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-500">
                <span>English &amp; Telugu Voice</span>
                <span aria-hidden="true">·</span>
                <span>JS, Python &amp; SQL Sandbox</span>
                <span aria-hidden="true">·</span>
                <span>Evidence-Backed Scoring</span>
              </div>
            </motion.div>

            {/* Right Column — Real UI Product Showcase */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0E1118] overflow-hidden shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
                {/* Application Window Chrome */}
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0A0C12] border-b border-slate-200 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">InterviewX.ai</span>
                    <span aria-hidden="true">/</span>
                    <span>Workspace Preview</span>
                  </div>

                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-white/[0.05]">
                    {(
                      [
                        { id: 'interview', label: 'Interview Room' },
                        { id: 'coding', label: 'Coding IDE' },
                        { id: 'results', label: 'Results' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHeroTab(tab.id)}
                        className={cn(
                          'px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer',
                          heroTab === tab.id
                            ? 'bg-white dark:bg-[#181C27] text-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Interactive UI Preview Body */}
                <div className="p-5 sm:p-6 min-h-[340px] flex flex-col justify-between">
                  {heroTab === 'interview' && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Senior Backend Engineer — Technical Round
                          </div>
                          <div className="mt-0.5">Question 3 of 6 · SQL &amp; Indexing · Intermediate</div>
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                          12:48
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-medium text-violet-600 dark:text-cyan-400">
                          AI Interviewer
                        </div>
                        <p className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 font-medium">
                          Your query scans 8 million orders per hour using a composite index on (status, created_at). Why might PostgreSQL still fall back to a sequential scan for recent pending orders?
                        </p>
                      </div>

                      <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-200/80 dark:border-white/[0.07] space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Candidate Transcript (Editable)</span>
                          <span className="font-mono">English · Voice Input</span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          When status has low selectivity or the estimated row fraction exceeds random_page_cost thresholds, the planner prefers sequential I/O over random heap lookups unless a partial or covering index removes table fetches.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                        <div className="text-slate-500 dark:text-slate-500">
                          Sample preview · Scores computed live in session
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenModule('/interview/setup')}
                          className="inline-flex items-center gap-1.5 font-medium text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                        >
                          <span>Launch Real Session</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {heroTab === 'coding' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs border-b border-slate-100 dark:border-white/[0.06] pb-3">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          sliding_window.js · Isolated Node VM
                        </span>
                        <span className="font-mono text-slate-500">JavaScript · O(n)</span>
                      </div>

                      <pre className="p-4 rounded-lg bg-slate-950 text-slate-200 font-mono text-xs leading-relaxed overflow-x-auto border border-white/[0.06]">
{`function maxWindowThroughput(requests, k) {
  if (requests.length < k || k <= 0) return 0;
  let sum = 0;
  for (let i = 0; i < k; i++) sum += requests[i];
  let best = sum;
  for (let i = k; i < requests.length; i++) {
    sum += requests[i] - requests[i - k];
    if (sum > best) best = sum;
  }
  return best;
}`}
                      </pre>

                      <div className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                        {[
                          { label: 'Case 1 · Peak burst window', meta: '1.1 ms', status: 'Passed' },
                          { label: 'Case 2 · Uniform traffic slice', meta: '0.8 ms', status: 'Passed' },
                          { label: 'Case 3 · Hidden edge test', meta: '1.4 ms', status: 'Passed' },
                        ].map((tc) => (
                          <div key={tc.label} className="py-2 flex items-center justify-between">
                            <span className="text-slate-700 dark:text-slate-300">{tc.label}</span>
                            <div className="flex items-center gap-3 font-mono tabular-nums">
                              <span className="text-slate-500">{tc.meta}</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                {tc.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {heroTab === 'results' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            Performance Snapshot
                          </div>
                          <div className="text-xs text-slate-500">Illustrative rubric profile across 5 skills</div>
                        </div>
                        <span className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                          81%
                        </span>
                      </div>

                      <div className="h-[210px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={PREVIEW_SKILLS} barGap={4}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                            <XAxis dataKey="skill" tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis domain={[0, 100]} tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: theme === 'dark' ? '#0e1118' : '#ffffff',
                                borderColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
                                borderRadius: '8px',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="score" name="Proficiency %" fill="#7c3aed" radius={[4, 4, 0, 0]} maxBarSize={26} />
                            <Bar dataKey="confidence" name="Confidence %" fill="#22d3ee" radius={[4, 4, 0, 0]} maxBarSize={26} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Illustrative preview data</span>
                        <button
                          type="button"
                          onClick={() => handleOpenModule('/dna')}
                          className="text-violet-600 dark:text-violet-400 font-medium hover:underline cursor-pointer"
                        >
                          View Your Real DNA →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Live Database Metrics Row */}
        {stats && (
          <section className="py-10 border-b border-slate-200/80 dark:border-white/[0.07]">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                { label: 'Tracked Skills', value: stats.skillsCount, sub: 'GraphRAG taxonomy' },
                { label: 'Coding Labs', value: stats.codingProblemsCount, sub: 'Automated test suites' },
                { label: 'Reference Chunks', value: stats.knowledgeChunksCount, sub: 'Hybrid RAG corpus' },
                { label: 'Active Job Rubrics', value: stats.activeJobsCount, sub: `${stats.questionsCount} benchmark prompts` },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">
                    {m.value}
                  </div>
                  <div className="text-xs font-medium text-slate-800 dark:text-slate-200">{m.label}</div>
                  <div className="text-xs text-slate-500">{m.sub}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Platform Capabilities — Asymmetric Bento Grid */}
        <section id="features" className="py-20 space-y-10">
          <div className="max-w-xl space-y-2.5">
            <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
              Platform Capabilities
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Everything required to run rigorous technical preparation
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.index}
                  className={cn(
                    cap.span,
                    'surface-interactive p-6 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] flex flex-col justify-between gap-6'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-500">
                      <span className="font-mono tabular-nums">{cap.index}</span>
                      <Icon className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {cap.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                      {cap.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenModule(cap.route)}
                    disabled={demoLoading === `CANDIDATE:${cap.route}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-500 dark:hover:text-cyan-300 transition-colors cursor-pointer self-start disabled:opacity-50"
                  >
                    <span>{demoLoading === `CANDIDATE:${cap.route}` ? 'Opening...' : cap.cta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* AI Interview Workflow */}
        <section id="how-it-works" className="py-20 border-t border-slate-200/80 dark:border-white/[0.07] space-y-10">
          <div className="max-w-xl space-y-2.5">
            <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
              AI Interview Workflow
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Structured end-to-end assessment in four stages
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-slate-200 dark:border-white/[0.08] divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-white/[0.08]">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="p-6 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-500">
                    {item.step}
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenModule(item.route)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-violet-600 dark:hover:text-cyan-400 transition-colors cursor-pointer self-start"
                >
                  <span>Open step</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Technical Coding Assessments + Voice Experience Split */}
        <section className="py-20 border-t border-slate-200/80 dark:border-white/[0.07] grid lg:grid-cols-2 gap-8 items-stretch">
          {/* Technical Coding */}
          <div className="p-7 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
                Technical Coding Assessments
              </div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Execute real code against automated test suites
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Practice algorithms and SQL queries in a distraction-free Monaco workspace with execution timing, hidden test checks, and optional AI complexity review.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-slate-950 border border-white/[0.06] font-mono text-xs space-y-2.5 text-slate-300">
              <div className="flex items-center justify-between text-[11px] text-slate-500 border-b border-white/[0.06] pb-2">
                <span>department_top_salaries.sql</span>
                <span>SQLite In-Memory</span>
              </div>
              <pre className="overflow-x-auto leading-relaxed">
{`SELECT d.name AS department, e.name, e.salary
FROM employees e
JOIN departments d ON d.id = e.department_id
ORDER BY e.salary DESC;`}
              </pre>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="text-xs text-slate-500">JavaScript · Python · SQL</div>
              <Button variant="secondary" size="sm" onClick={() => handleOpenModule('/coding')}>
                Open Coding IDE
              </Button>
            </div>
          </div>

          {/* English & Telugu Voice Support */}
          <div className="p-7 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
                English &amp; Telugu Voice Support
              </div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Natural spoken interviews with editable transcripts
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Switch between English and Telugu speech recognition and playback, review or edit your transcript before submission, or use text fallback anytime.
              </p>
            </div>

            <div className="space-y-3">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.05]">
                {(['English', 'Telugu'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setVoiceLang(lang)}
                    className={cn(
                      'px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer',
                      voiceLang === lang
                        ? 'bg-white dark:bg-[#1A202D] text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#090B10] border border-slate-200/80 dark:border-white/[0.07] space-y-2">
                <div className="text-[11px] text-slate-500">
                  Sample Prompt · {voiceLang === 'English' ? 'en-US / en-IN' : 'te-IN'}
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {voiceLang === 'English'
                    ? 'Walk me through how HashMap handles key collisions in Java 8 and why balanced trees matter under high load.'
                    : 'Java 8 లో HashMap collisions ను ఎలా నిర్వహిస్తుంది మరియు అధిక load లో balanced trees ఎందుకు ముఖ్యం?'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="text-xs text-slate-500">Zero accent or biometric scoring</div>
              <Button variant="secondary" size="sm" onClick={() => handleOpenModule('/voice-interview')}>
                Open Voice Studio
              </Button>
            </div>
          </div>
        </section>

        {/* Performance Analytics Section */}
        <section id="analytics" className="py-20 border-t border-slate-200/80 dark:border-white/[0.07] space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-xl space-y-2.5">
              <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
                Performance Analytics
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Track measurable improvement across every round
              </h2>
            </div>
            <Button variant="secondary" size="sm" onClick={() => handleOpenModule('/dna')}>
              Inspect Analytics Workspace
            </Button>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Score Progression Trend (Illustrative Preview)
                </span>
                <span className="font-mono text-slate-500">Rounds 1–5</span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={PREVIEW_TREND}>
                    <defs>
                      <linearGradient id="scoreTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis dataKey="round" tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[40, 100]} tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: theme === 'dark' ? '#0e1118' : '#ffffff',
                        borderColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : '#e2e8f0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Overall Score %"
                      stroke="#7c3aed"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#scoreTrendFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Evidence Source Weighting
                </div>
                <div className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
                  {[
                    { label: 'Resume Claims (Provisional)', weight: '0.15x' },
                    { label: 'Adaptive Theory Answers', weight: '0.55x' },
                    { label: 'System Design Practicals', weight: '0.80x' },
                    { label: 'Coding Sandbox Execution', weight: '0.85x' },
                    { label: 'Authorized Human Calibration', weight: '1.00x' },
                  ].map((row) => (
                    <div key={row.label} className="py-2.5 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {row.weight}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Recruiter visibility controlled by candidate consent</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Full JSON export and account deletion built in</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-20 border-t border-slate-200/80 dark:border-white/[0.07] space-y-8">
          <div className="max-w-xl space-y-2">
            <div className="text-xs font-medium text-violet-600 dark:text-cyan-400">
              Frequently Asked Questions
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Common questions on evaluation and privacy
            </h2>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/[0.08] border-t border-b border-slate-200 dark:border-white/[0.08]">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    className="w-full py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={cn(
                        'w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150',
                        open && 'rotate-180 text-violet-600 dark:text-cyan-400'
                      )}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.16 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="py-16">
          <div className="p-8 sm:p-12 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200 dark:border-white/[0.09] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Ready to run your next technical interview?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Launch an adaptive session, test solutions in the coding sandbox, or inspect the recruiter calibration workspace.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={user ? '/interview/setup' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors whitespace-nowrap"
              >
                <span>Start Free Interview</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Button
                variant="secondary"
                size="lg"
                loading={demoLoading === 'RECRUITER'}
                onClick={() => handleDemo('RECRUITER')}
              >
                Recruiter Demo
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 dark:border-white/[0.07] py-10 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-xs text-slate-500 dark:text-slate-500">
          <div className="space-y-2">
            <BrandMark />
            <p className="max-w-xs leading-relaxed">
              Autonomous AI interview, coding assessment, and evidence-backed talent intelligence platform.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-200">Features</a>
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-slate-200">Workflow</a>
            <a href="#analytics" className="hover:text-slate-900 dark:hover:text-slate-200">Analytics</a>
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-slate-200">Sign In</Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-slate-200">Get Started</Link>
          </div>
        </div>
        <div className="max-w-[1280px] mx-auto mt-8 pt-6 border-t border-slate-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} InterviewX.ai</span>
          <span>Candidate-consented evaluations · Zero biometric scoring</span>
        </div>
      </footer>
    </div>
  );
}
