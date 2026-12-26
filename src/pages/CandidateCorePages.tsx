import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Award,
  CalendarClock,
  CheckCircle2,
  Code2,
  Dna,
  FileText,
  FileUp,
  GraduationCap,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  StatTile,
  SuccessBanner,
  Surface,
  Textarea,
  useToast,
} from '../components/ui';

// Candidate Dashboard
export function CandidateDashboardPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { pushToast } = useToast();

  const [data, setData] = useState<{
    metrics: {
      overallDnaScore: number;
      verifiedSkillsCount: number;
      provisionalSkillsCount: number;
      interviewsCompleted: number;
      codingSubmissions: number;
      openLearningTasks: number;
    };
    topSkills: Array<{
      skillName: string;
      score: number;
      confidence: number;
      provisional: boolean;
      level: string;
    }>;
    skillGaps: Array<{
      skillName: string;
      score: number;
      provisional: boolean;
      reassessmentReason: string | null;
    }>;
    recentInterviews: Array<{
      id: number;
      job_role_title: string;
      interview_type: string;
      difficulty: string;
      status: string;
      overall_score: number | null;
      started_at: string;
    }>;
    learningTasks: Array<{
      id: number;
      skill_name: string;
      title: string;
      task_type: string;
      estimated_minutes: number;
      due_label: string;
      completed: number;
    }>;
    latestResume: {
      id: number;
      file_name: string;
      completeness_score: number;
      extraction_confidence: number;
      created_at: string;
    } | null;
    invitations: Array<{
      id: number;
      interview_type: string;
      scheduled_for: string;
      job_title: string | null;
      recruiter_name: string;
      notes: string;
    }>;
  } | null>(null);
  const [allInterviews, setAllInterviews] = useState<
    Array<{
      id: number;
      job_role_title: string;
      interview_type: string;
      difficulty: string;
      status: string;
      overall_score: number | null;
      started_at: string;
      answered_count: number;
    }>
  >([]);
  const [codingSubs, setCodingSubs] = useState<
    Array<{
      id: number;
      status: string;
      score: number;
      passed_count: number;
      total_count: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, intRes, codeRes] = await Promise.all([
        apiRequest<NonNullable<typeof data>>('/api/v1/dashboard'),
        apiRequest<{ interviews: typeof allInterviews }>('/api/v1/interviews').catch(() => ({ interviews: [] })),
        apiRequest<{ submissions: typeof codingSubs }>('/api/v1/coding/submissions').catch(() => ({ submissions: [] })),
      ]);
      setData(dashRes);
      setAllInterviews(intRes.interviews || []);
      setCodingSubs(codeRes.submissions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleDashboardTask = async (taskId: number, currentCompleted: number) => {
    try {
      await apiRequest(`/api/v1/learning/tasks/${taskId}`, {
        method: 'PATCH',
        body: { completed: currentCompleted === 0 },
      });
      pushToast(
        currentCompleted === 0 ? 'Learning task marked complete.' : 'Learning task reopened.',
        'success'
      );
      const res = await apiRequest<NonNullable<typeof data>>('/api/v1/dashboard');
      setData(res);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update task.', 'error');
    }
  };

  if (loading) return <LoadingBlock label="Loading overview metrics..." />;
  if (error || !data) return <ErrorBanner message={error || 'Unable to load dashboard.'} />;

  const totalInterviews = allInterviews.length;
  const completedInterviews = allInterviews.filter((iv) => iv.status === 'COMPLETED');
  const scoredCompleted = completedInterviews.filter((iv) => typeof iv.overall_score === 'number');
  const avgInterviewScore =
    scoredCompleted.length > 0
      ? Math.round(scoredCompleted.reduce((sum, iv) => sum + Number(iv.overall_score || 0), 0) / scoredCompleted.length)
      : null;
  const completionRate =
    totalInterviews > 0 ? Math.round((completedInterviews.length / totalInterviews) * 100) : null;
  const validCodingRuns = codingSubs.filter((s) => s.status !== 'SANDBOX_UNAVAILABLE');
  const avgCodingScore =
    validCodingRuns.length > 0
      ? Math.round(validCodingRuns.reduce((sum, s) => sum + Number(s.score || 0), 0) / validCodingRuns.length)
      : null;
  const passedCodingRuns = validCodingRuns.filter((s) => s.status === 'PASSED').length;

  const activeSession = allInterviews.find((iv) => iv.status !== 'COMPLETED');
  const firstName = user?.fullName?.trim().split(' ')[0] || 'there';

  const trendChartData = [...scoredCompleted]
    .reverse()
    .slice(-10)
    .map((iv, idx) => ({
      label: `#${idx + 1} · ${iv.started_at.slice(5, 10)}`,
      score: iv.overall_score ?? 0,
    }));

  const skillChartData = data.topSkills.slice(0, 6).map((s) => ({
    name: s.skillName.length > 11 ? `${s.skillName.slice(0, 10)}…` : s.skillName,
    score: s.score,
    confidence: Math.round(s.confidence * 100),
  }));

  const gridStroke = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
  const tickFill = '#64748b';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0E1118' : '#FFFFFF',
    borderColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        subtitle={
          user?.isDemo
            ? 'Demo Candidate workspace — metrics below are computed directly from live database records.'
            : 'Monitor your interview performance, coding assessments, and verified skill progression.'
        }
        action={
          <>
            {activeSession && (
              <Link
                to={`/interview/${activeSession.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume Session #{activeSession.id}</span>
              </Link>
            )}
            <Link
              to="/coding"
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#141822] hover:bg-slate-50 dark:hover:bg-[#1A202D] text-slate-800 dark:text-slate-200 whitespace-nowrap transition-colors"
            >
              Coding IDE
            </Link>
            <Link
              to="/resume/upload"
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#141822] hover:bg-slate-50 dark:hover:bg-[#1A202D] text-slate-800 dark:text-slate-200 whitespace-nowrap transition-colors"
            >
              Upload Resume
            </Link>
            <Link
              to="/interview/setup"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white whitespace-nowrap transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Interview</span>
            </Link>
          </>
        }
      />

      {/* Real-Data KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Total Interviews"
          value={totalInterviews}
          meta={`${completedInterviews.length} completed · ${totalInterviews - completedInterviews.length} in progress`}
          accent="violet"
          icon={<Award className="w-4 h-4" />}
        />
        <StatTile
          label="Average Interview Score"
          value={avgInterviewScore !== null ? `${avgInterviewScore}%` : '—'}
          meta={
            scoredCompleted.length > 0
              ? `Across ${scoredCompleted.length} scored sessions`
              : 'Complete an interview to compute average'
          }
          accent="cyan"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatTile
          label="Coding Assessment Avg"
          value={avgCodingScore !== null ? `${avgCodingScore}%` : '—'}
          meta={
            validCodingRuns.length > 0
              ? `${passedCodingRuns} of ${validCodingRuns.length} runs passed all tests`
              : 'Run a coding problem to record results'
          }
          accent="emerald"
          icon={<Code2 className="w-4 h-4" />}
        />
        <StatTile
          label="Completion Rate"
          value={completionRate !== null ? `${completionRate}%` : '—'}
          meta={
            totalInterviews > 0
              ? `${data.metrics.verifiedSkillsCount} verified skills in DNA`
              : 'No sessions launched yet'
          }
          accent="blue"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {/* Upcoming Invitations */}
      {data.invitations.length > 0 && (
        <Surface className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <CalendarClock className="w-4 h-4 text-violet-500" />
              <span>Upcoming Invitations</span>
            </div>
            <Link to="/interview/setup" className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline">
              Configure Session →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {data.invitations.map((inv) => (
              <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {inv.job_title || `${inv.interview_type} Assessment`}
                  </div>
                  <div className="text-xs text-slate-500">
                    Invited by {inv.recruiter_name} · {inv.interview_type} · {inv.scheduled_for}
                  </div>
                </div>
                <Link
                  to={`/interview/setup?type=${encodeURIComponent(inv.interview_type)}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
                >
                  <span>Start</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </Surface>
      )}

      {/* Performance Trend & Skill Proficiency */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Performance Trend
              </h2>
              <p className="text-xs text-slate-500">Scores across completed interviews</p>
            </div>
            <Link to="/reports" className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap">
              All Reports →
            </Link>
          </div>

          {trendChartData.length === 0 ? (
            <EmptyState
              title="No completed interview scores yet"
              description="Finish your first AI interview session to track your performance trend over time."
              action={
                <Link
                  to="/interview/setup"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                >
                  Start First Interview
                </Link>
              }
            />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChartData}>
                  <defs>
                    <linearGradient id="dashTrend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis dataKey="label" tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Score %"
                    stroke="#7c3aed"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#dashTrend)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Skill Proficiency
              </h2>
              <p className="text-xs text-slate-500">
                Verified score vs. evidence confidence ({data.metrics.overallDnaScore > 0 ? `${data.metrics.overallDnaScore}% overall DNA` : 'no evidence yet'})
              </p>
            </div>
            <Link to="/dna" className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap">
              Full Analytics →
            </Link>
          </div>

          {skillChartData.length === 0 ? (
            <EmptyState
              title="No skill evidence recorded yet"
              description="Upload a resume or complete an interview or coding assessment to populate your skill profile."
              action={
                <Link
                  to="/resume/upload"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                >
                  Upload Resume
                </Link>
              }
            />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillChartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis dataKey="name" tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: tickFill, fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="score" name="Proficiency %" fill="#7c3aed" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="confidence" name="Confidence %" fill="#22d3ee" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      </div>

      {/* Recent Interviews + Learning Focus */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Surface className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Interviews
            </h2>
            <Link to="/interviews" className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline">
              View History →
            </Link>
          </div>
          {allInterviews.length === 0 ? (
            <EmptyState
              title="No interviews started yet"
              description="Configure a Technical, HR STAR, SQL, or System Design interview to begin adaptive evaluation."
              action={
                <Link
                  to="/interview/setup"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                >
                  Start Interview
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.07] text-left text-xs text-slate-500">
                    <th className="pb-2.5 font-medium">Role &amp; Track</th>
                    <th className="pb-2.5 font-medium">Status</th>
                    <th className="pb-2.5 font-medium text-right">Score</th>
                    <th className="pb-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {allInterviews.slice(0, 6).map((iv) => (
                    <tr key={iv.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 pr-3">
                        <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100">
                          {iv.job_role_title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {iv.interview_type} · {iv.difficulty} · {iv.started_at.slice(0, 10)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        <span
                          className={
                            iv.status === 'COMPLETED'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {iv.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-[13px] font-medium text-slate-900 dark:text-slate-100">
                        {iv.overall_score !== null ? `${iv.overall_score}%` : '—'}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to={iv.status === 'COMPLETED' ? `/reports/${iv.id}` : `/interview/${iv.id}`}
                          className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
                        >
                          {iv.status === 'COMPLETED' ? 'Results' : 'Resume'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recommended Practice
            </h2>
            <Link to="/learning" className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline">
              Learning Coach →
            </Link>
          </div>
          {data.learningTasks.length === 0 ? (
            <EmptyState
              title="No practice tasks queued"
              description="Open the Learning Coach to generate targeted drills from your verified skill gaps."
              action={
                <Link
                  to="/learning"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                >
                  Open Coach
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {data.learningTasks.map((t) => (
                <label
                  key={t.id}
                  className="py-3 flex items-start gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={t.completed === 1}
                    onChange={() => toggleDashboardTask(t.id, t.completed)}
                    className="mt-1 accent-violet-600 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[13px] font-medium ${
                        t.completed
                          ? 'line-through text-slate-400 dark:text-slate-600'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t.skill_name} · {t.estimated_minutes} min · {t.due_label}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}

// Candidate Profile
export function CandidateProfilePage() {
  const { refreshUser } = useAuth();
  const { pushToast } = useToast();
  const [form, setForm] = useState({
    fullName: '',
    headline: '',
    bio: '',
    targetRole: 'Software Engineer',
    experienceYears: 0,
    location: '',
    githubUrl: '',
    linkedinUrl: '',
    preferredLanguage: 'English',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest<{
      user: { fullName: string };
      candidateProfile: Record<string, unknown> | null;
    }>('/api/v1/auth/me')
      .then((res) => {
        const p = res.candidateProfile || {};
        setForm({
          fullName: res.user.fullName || '',
          headline: String(p.headline || ''),
          bio: String(p.bio || ''),
          targetRole: String(p.target_role || 'Software Engineer'),
          experienceYears: Number(p.experience_years || 0),
          location: String(p.location || ''),
          githubUrl: String(p.github_url || ''),
          linkedinUrl: String(p.linkedin_url || ''),
          preferredLanguage: String(p.preferred_language || 'English'),
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await apiRequest('/api/v1/users/me', {
        method: 'PATCH',
        body: {
          ...form,
          experienceYears: Number(form.experienceYears) || 0,
        },
      });
      await refreshUser();
      setSaved(true);
      pushToast('Candidate profile updated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading candidate profile..." />;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="My Profile"
        subtitle="Your target engineering role, language preference, and background guide the Interview Planner and Learning Coach."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {saved && (
        <SuccessBanner
          message="Profile saved and synced with Interview Planner."
          onDismiss={() => setSaved(false)}
        />
      )}

      <Surface className="p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
            <Input
              label="Target Engineering Role"
              value={form.targetRole}
              onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              placeholder="Senior Full-Stack Engineer"
            />
          </div>

          <Input
            label="Professional Headline"
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="Java Spring Boot & React Engineer"
          />

          <Textarea
            label="Engineering Bio"
            rows={4}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Describe your primary stack, production architecture experience, and goals."
          />

          <div className="grid sm:grid-cols-3 gap-4">
            <Input
              label="Experience (Years)"
              type="number"
              step="0.5"
              min="0"
              max="50"
              value={form.experienceYears}
              onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
            />
            <Input
              label="Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Hyderabad / Remote"
            />
            <Select
              label="Preferred Interview Language"
              value={form.preferredLanguage}
              onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
            >
              <option value="English">English</option>
              <option value="Telugu">Telugu</option>
            </Select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="GitHub URL"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              placeholder="https://github.com/username"
            />
            <Input
              label="LinkedIn URL"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/username"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={saving}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Surface>
    </div>
  );
}

// Resume Intelligence Upload (True Drag-and-Drop + Live Processing Progress)
export function ResumeUploadPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [targetRole, setTargetRole] = useState('Full-Stack Software Engineer');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setFile(dropped);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file && resumeText.trim().length < 30) {
      setError('Drop or select a PDF, DOCX, TXT, or MD file — or paste at least 30 characters of resume text.');
      return;
    }

    setLoading(true);
    setProgress(18);
    setStageLabel('Uploading and sanitizing document text...');

    const timer = window.setInterval(() => {
      setProgress((p) => {
        if (p < 45) {
          setStageLabel('Extracting skills, projects, and education with Resume Intelligence Agent...');
          return p + 12;
        }
        if (p < 82) {
          setStageLabel('Generating personalized project-grounded interview questions...');
          return p + 7;
        }
        return p;
      });
    }, 550);

    try {
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('targetRole', targetRole);
        await apiRequest('/api/v1/resumes/upload', { method: 'POST', formData: fd });
      } else {
        await apiRequest('/api/v1/resumes/upload', {
          method: 'POST',
          body: { resumeText, targetRole, fileName: 'Pasted_Resume.txt' },
        });
      }
      setProgress(100);
      setStageLabel('Analysis complete — synced to provisional Interview DNA.');
      pushToast('Resume analyzed and skills extracted successfully.', 'success');
      navigate('/resume/report');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume parsing failed.');
      setProgress(0);
      setStageLabel('');
    } finally {
      window.clearInterval(timer);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Resume Intelligence Upload"
        subtitle="Drag and drop PDF or DOCX resumes. Extracted skills initialize provisional Interview DNA records and generate tailored project questions."
        action={
          <Link
            to="/resume/report"
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#131C31] hover:bg-violet-50/60 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            View Parsed Report
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <Surface className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Target Role for Completeness & Gap Comparison"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Senior Java & React Engineer"
          />

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Drag &amp; Drop Resume File (PDF, DOCX, TXT, MD · Max 5 MB)
            </span>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center gap-2.5 p-9 rounded-2xl border-2 border-dashed transition-all cursor-pointer ${
                dragging
                  ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/30'
                  : 'border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#141822] hover:border-violet-400'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-cyan-400 flex items-center justify-center">
                <FileUp className="w-6 h-6" />
              </div>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 text-center">
                {file
                  ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
                  : 'Drop your PDF or DOCX resume here, or click to browse'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Sanitized against prompt injection · Editable after extraction
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <Textarea
            label="Or Paste Resume Text Directly"
            rows={6}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your experience, projects (e.g., Built Spring Boot + PostgreSQL + React order service), education, and technical skills..."
          />

          {loading && (
            <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-[#0E162B] border border-violet-200/70 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-violet-800 dark:text-cyan-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{stageLabel}</span>
                </span>
                <span className="font-mono tabular-nums font-semibold text-violet-700 dark:text-violet-300">
                  {progress}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-violet-200/60 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Resume claims are weighted at 0.15x Provisional until verified in an assessment.
            </span>
            <Button type="submit" loading={loading} size="lg">
              <Sparkles className="w-4 h-4" />
              <span>Analyze Resume with AI</span>
            </Button>
          </div>
        </form>
      </Surface>
    </div>
  );
}

// Resume Intelligence Report (with inline Summary & Skills Corrections)
export function ResumeAnalysisReportPage() {
  const { pushToast } = useToast();
  const [resumes, setResumes] = useState<
    Array<{
      id: number;
      file_name: string;
      completeness_score: number;
      extraction_confidence: number;
      created_at: string;
      parsed: {
        summary?: string;
        education?: Array<{ degree: string; institution: string; year: string }>;
        experience?: Array<{ role: string; company: string; duration: string; highlights: string[] }>;
        projects?: Array<{ name: string; techStack: string[]; description: string }>;
        certifications?: string[];
        skills?: Array<{ name: string; category: string; confidence: number }>;
        missingSkillsSuggestions?: string[];
        improvementSuggestions?: string[];
        personalizedProjectQuestions?: string[];
      };
    }>
  >([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [correctedSummary, setCorrectedSummary] = useState('');
  const [editedSkills, setEditedSkills] = useState<
    Array<{ name: string; category: string; confidence: number }>
  >([]);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState('Backend');
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ resumes: typeof resumes }>('/api/v1/resumes');
      setResumes(res.resumes);
      if (res.resumes[0]?.parsed) {
        setCorrectedSummary(res.resumes[0].parsed.summary || '');
        setEditedSkills(res.resumes[0].parsed.skills || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load resume reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingBlock label="Loading resume intelligence report..." />;
  if (error) return <ErrorBanner message={error} />;

  const active = resumes[selectedIdx];
  if (!active) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Resume Intelligence"
          subtitle="Upload a PDF or DOCX resume to extract skills, education, projects, and tailored technical questions."
        />
        <EmptyState
          title="No resumes analyzed yet"
          description="Drag and drop a PDF, DOCX, or text resume to inspect extracted projects, confidence scores, and tailored project questions."
          action={
            <Link
              to="/resume/upload"
              className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white"
            >
              Upload First Resume
            </Link>
          }
        />
      </div>
    );
  }

  const p = active.parsed;

  const beginEdit = () => {
    setCorrectedSummary(p.summary || '');
    setEditedSkills(p.skills || []);
    setEditing(true);
  };

  const addSkillRow = () => {
    if (!newSkillName.trim()) return;
    setEditedSkills((prev) => [
      ...prev,
      { name: newSkillName.trim(), category: newSkillCategory.trim() || 'Technical', confidence: 0.9 },
    ]);
    setNewSkillName('');
  };

  const saveCorrection = async () => {
    setSavingCorrection(true);
    setSavedMsg(null);
    try {
      await apiRequest(`/api/v1/resumes/${active.id}/corrections`, {
        method: 'PATCH',
        body: {
          summary: correctedSummary,
          skills: editedSkills,
        },
      });
      setEditing(false);
      setSavedMsg('Resume corrections saved and logged to audit trail.');
      pushToast('Extracted resume information updated.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save correction.');
    } finally {
      setSavingCorrection(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resume Intelligence"
        subtitle={`${active.file_name} · Processed ${active.created_at.slice(0, 10)} · Status: Parsed & Indexed`}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {resumes.length > 1 && (
              <Select
                value={String(selectedIdx)}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSelectedIdx(idx);
                  setCorrectedSummary(resumes[idx]?.parsed?.summary || '');
                  setEditedSkills(resumes[idx]?.parsed?.skills || []);
                  setEditing(false);
                }}
              >
                {resumes.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.file_name} ({r.created_at.slice(0, 10)})
                  </option>
                ))}
              </Select>
            )}
            <Button variant="secondary" size="sm" onClick={editing ? () => setEditing(false) : beginEdit}>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{editing ? 'Cancel Edit' : 'Edit Extracted Info'}</span>
            </Button>
            <Link
              to="/resume/upload"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Upload New Resume</span>
            </Link>
          </div>
        }
      />

      {savedMsg && <SuccessBanner message={savedMsg} onDismiss={() => setSavedMsg(null)} />}

      <div className="grid sm:grid-cols-3 gap-4">
        <StatTile
          label="Resume Completeness"
          value={`${active.completeness_score}%`}
          meta="Structure, quantified impact & clarity"
          accent="violet"
          icon={<FileText className="w-4 h-4" />}
        />
        <StatTile
          label="Extraction Confidence"
          value={`${Math.round(active.extraction_confidence * 100)}%`}
          meta="Inline editable with audit trail"
          accent="cyan"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <StatTile
          label="Extracted Skills"
          value={p.skills?.length || 0}
          meta="Synced as 0.15x Provisional DNA"
          accent="emerald"
          icon={<Dna className="w-4 h-4" />}
        />
      </div>

      {/* Executive Summary + Inline Editor */}
      <Surface className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Extracted Executive Summary
          </h2>
          {editing && (
            <Button size="sm" loading={savingCorrection} onClick={saveCorrection}>
              Save All Corrections
            </Button>
          )}
        </div>

        {editing ? (
          <Textarea
            rows={3}
            value={correctedSummary}
            onChange={(e) => setCorrectedSummary(e.target.value)}
          />
        ) : (
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{p.summary}</p>
        )}
      </Surface>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Extracted Skills (Editable when editing=true) */}
        <Surface className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Extracted Technical Skills
          </h2>

          {editing ? (
            <div className="space-y-3">
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {editedSkills.map((sk, idx) => (
                  <div
                    key={`${sk.name}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{sk.name}</span>
                      <span className="ml-2 text-slate-500">{sk.category}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditedSkills((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label={`Remove ${sk.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                  placeholder="Add skill (e.g. Docker)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1]"
                />
                <input
                  value={newSkillCategory}
                  onChange={(e) => setNewSkillCategory(e.target.value)}
                  placeholder="Category"
                  className="w-24 px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1]"
                />
                <Button type="button" size="sm" variant="secondary" onClick={addSkillRow}>
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {(p.skills || []).map((sk) => (
                <div key={sk.name} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{sk.name}</span>
                    <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                      {sk.category}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-xs text-violet-700 dark:text-cyan-400 font-semibold">
                    {Math.round(sk.confidence * 100)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </Surface>

        {/* Resume-Based Interview Questions */}
        <Surface className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Resume-Based Interview Questions
            </h2>
            <Link
              to="/interview/setup?type=Project-based"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              <span>Practice Project Interview</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            {(p.personalizedProjectQuestions || []).map((q, i) => (
              <li
                key={i}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] leading-relaxed"
              >
                <span className="font-mono text-xs font-bold text-violet-600 dark:text-cyan-400 mr-2">
                  0{i + 1}.
                </span>
                {q}
              </li>
            ))}
          </ol>
        </Surface>
      </div>

      {/* Education, Projects, Experience & Suggestions */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Surface className="p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Projects, Experience &amp; Education
          </h2>
          <div className="space-y-4 text-sm">
            {(p.projects || []).map((proj) => (
              <div
                key={proj.name}
                className="pb-4 border-b border-slate-100 dark:border-slate-800/80 last:border-0 last:pb-0"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100">{proj.name}</div>
                <div className="text-xs text-cyan-700 dark:text-cyan-400 mt-0.5 font-medium">
                  {proj.techStack.join(' · ')}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {proj.description}
                </p>
              </div>
            ))}
            {(p.experience || []).map((exp) => (
              <div
                key={`${exp.role}-${exp.company}`}
                className="pb-4 border-b border-slate-100 dark:border-slate-800/80 last:border-0 last:pb-0"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {exp.role} — {exp.company}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{exp.duration}</div>
                <ul className="mt-1.5 list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  {exp.highlights.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
            {(p.education || []).length > 0 && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Education
                </div>
                {(p.education || []).map((ed, idx) => (
                  <div key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{ed.degree}</span> ·{' '}
                    {ed.institution} ({ed.year})
                  </div>
                ))}
              </div>
            )}
          </div>
        </Surface>

        <Surface className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Skill Gaps &amp; Resume Recommendations
          </h2>
          <div className="space-y-4 text-sm">
            <div>
              <div className="text-xs font-semibold text-violet-700 dark:text-cyan-400 mb-2">
                Suggested Focus Areas
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                {(p.missingSkillsSuggestions || []).map((m, i) => (
                  <li key={i}>• {m}</li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-violet-700 dark:text-cyan-400 mb-2">
                Resume Enhancement Tips
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                {(p.improvementSuggestions || []).map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          </div>
        </Surface>
      </div>
    </div>
  );
}
