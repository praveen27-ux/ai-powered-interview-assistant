import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Briefcase,
  CalendarClock,
  CheckSquare,
  GitCompare,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import {
  Button,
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

// Recruiter Dashboard
export function RecruiterDashboardPage() {
  const [data, setData] = useState<{
    metrics: {
      activeJobs: number;
      consentedCandidates: number;
      totalInterviews: number;
      completionRatePct: number;
      pendingChallenges: number;
    };
    jobStats: Array<{
      id: number;
      title: string;
      department: string;
      experience_level: string;
      match_count: number;
      avg_coverage: number | null;
    }>;
    recentReviews: Array<{
      id: number;
      overall_score: number;
      human_override_score: number | null;
      challenged: number;
      topic: string;
      candidate_name: string;
      job_role_title: string;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<NonNullable<typeof data>>('/api/v1/recruiter/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load recruiter dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock label="Loading recruiter analytics..." />;
  if (error || !data) return <ErrorBanner message={error || 'Unable to load dashboard.'} />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Recruiter Intelligence Portal"
        subtitle="Manage structured job rubrics, compare consented candidate Interview DNA, schedule rounds, and calibrate challenged evaluations."
        action={
          <div className="flex items-center gap-2.5">
            <Link
              to="/recruiter/schedule"
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#131C31] hover:bg-violet-50/60 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Invite Candidate
            </Link>
            <Link
              to="/recruiter/jobs"
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white whitespace-nowrap"
            >
              Create Job Role
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Active Job Roles"
          value={data.metrics.activeJobs}
          accent="violet"
          icon={<Briefcase className="w-4 h-4" />}
        />
        <StatTile
          label="Consented Candidates"
          value={data.metrics.consentedCandidates}
          accent="cyan"
          icon={<Users className="w-4 h-4" />}
        />
        <StatTile
          label="Interview Completion"
          value={`${data.metrics.completionRatePct}%`}
          meta={`${data.metrics.totalInterviews} total sessions`}
          accent="emerald"
          icon={<CalendarClock className="w-4 h-4" />}
        />
        <StatTile
          label="Pending Challenges"
          value={data.metrics.pendingChallenges}
          meta="Awaiting human review"
          accent="amber"
          icon={<CheckSquare className="w-4 h-4" />}
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Job-Wise Assessment Statistics
            </h2>
            <Link
              to="/recruiter/jobs"
              className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
            >
              Manage Jobs →
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {data.jobStats.map((j) => (
              <div key={j.id} className="py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{j.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {j.department} · {j.experience_level}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums text-xs">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {j.match_count} matches
                  </div>
                  <div className="text-slate-500">
                    Avg coverage {j.avg_coverage !== null ? `${j.avg_coverage}%` : '—'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Surface>

        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Assessment Calibration Queue
            </h2>
            <Link
              to="/recruiter/reviews"
              className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
            >
              Review All →
            </Link>
          </div>
          {data.recentReviews.length === 0 ? (
            <EmptyState
              title="No evaluations submitted yet"
              description="Candidate interview answers and challenge requests will appear here for review."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {data.recentReviews.map((r) => (
                <div key={r.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {r.candidate_name} · {r.topic}
                    </div>
                    <div className="text-slate-500">
                      {r.job_role_title}
                      {r.challenged ? ' · Challenged by Candidate' : ''}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-violet-700 dark:text-violet-400">
                    {r.human_override_score ?? r.overall_score}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}

// Job Management
export function RecruiterJobsPage() {
  const { pushToast } = useToast();
  const [jobs, setJobs] = useState<
    Array<{
      id: number;
      title: string;
      company: string;
      department: string;
      experience_level: string;
      location: string;
      description: string;
      requirements: Array<{ skill_name: string; min_score: number }>;
    }>
  >([]);
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('Veridian Cloud Systems');
  const [department, setDepartment] = useState('Platform Engineering');
  const [experienceLevel, setExperienceLevel] = useState('Senior (3–6 yrs)');
  const [location, setLocation] = useState('Remote / Hybrid');
  const [description, setDescription] = useState('');
  const [skillsCsv, setSkillsCsv] = useState('Java:75, Spring Boot:72, SQL:70, System Design:75');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const res = await apiRequest<{ jobs: typeof jobs }>('/api/v1/jobs');
    setJobs(res.jobs);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const requirements = skillsCsv
      .split(',')
      .map((part) => {
        const [name, scoreStr] = part.split(':').map((s) => s.trim());
        return {
          skillName: name,
          minScore: Math.min(100, Math.max(20, Number(scoreStr) || 70)),
          isMandatory: true,
        };
      })
      .filter((r) => r.skillName.length > 0);

    setSaving(true);
    try {
      await apiRequest('/api/v1/recruiter/jobs', {
        method: 'POST',
        body: { title, company, department, experienceLevel, location, description, requirements },
      });
      setTitle('');
      setDescription('');
      setNotice('Job role created and published to candidate job matching.');
      pushToast('Job role published.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create job.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/v1/recruiter/jobs/${id}`, { method: 'DELETE' });
    pushToast('Job role removed.', 'info');
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Management & Skill Rubrics"
        subtitle="Define technical skill benchmarks that power deterministic candidate skill coverage."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Create New Job Posting
            </h2>
            <Input
              label="Job Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Principal Java Architect"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Company" required value={company} onChange={(e) => setCompany(e.target.value)} />
              <Input label="Department" required value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Experience Level"
                required
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
              />
              <Input label="Location" required value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <Input
              label="Skill Requirements (Skill:MinScore comma-separated)"
              required
              value={skillsCsv}
              onChange={(e) => setSkillsCsv(e.target.value)}
            />
            <Textarea
              label="Job Description"
              rows={4}
              required
              minLength={20}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline core architectural responsibilities and stack..."
            />
            <Button type="submit" loading={saving} className="w-full">
              Publish Job Role
            </Button>
          </form>
        </Surface>

        <Surface className="lg:col-span-7 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Active Roles ({jobs.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {jobs.map((j) => (
              <div key={j.id} className="py-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">{j.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {j.company} · {j.department} · {j.experience_level} · {j.location}
                  </div>
                  <div className="text-xs text-violet-700 dark:text-cyan-400 font-medium">
                    {j.requirements.map((r) => `${r.skill_name} ≥ ${r.min_score}%`).join(' · ')}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(j.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  aria-label="Delete job"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}

// Consented Candidates + Side-by-Side Skill Comparison
export function RecruiterCandidatesPage() {
  const { theme } = useTheme();
  const [candidates, setCandidates] = useState<
    Array<{
      id: number;
      full_name: string;
      email: string;
      target_role: string;
      experience_years: number;
      location: string;
      verifiedSkillsCount: number;
      provisionalSkillsCount: number;
      avgVerifiedScore: number;
      topSkills: Array<{ skillName: string; score: number; provisional: boolean }>;
      interviews: Array<{ id: number; job_role_title: string; status: string; overall_score: number | null }>;
    }>
  >([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ candidates: typeof candidates }>('/api/v1/recruiter/candidates')
      .then((res) => {
        setCandidates(res.candidates);
        if (res.candidates.length >= 2) {
          setCompareIds([res.candidates[0].id, res.candidates[1].id]);
        } else if (res.candidates.length === 1) {
          setCompareIds([res.candidates[0].id]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 3
          ? [...prev, id]
          : [...prev.slice(1), id]
    );
  };

  if (loading) return <LoadingBlock label="Loading consented candidates..." />;

  const filtered = candidates.filter(
    (c) =>
      !search ||
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.target_role || '').toLowerCase().includes(search.toLowerCase())
  );

  const selectedCandidates = candidates.filter((c) => compareIds.includes(c.id));
  const skillUnion = Array.from(
    new Set(selectedCandidates.flatMap((c) => c.topSkills.map((s) => s.skillName)))
  ).slice(0, 6);

  const comparisonData = skillUnion.map((skill) => {
    const row: Record<string, string | number> = { skill };
    for (const c of selectedCandidates) {
      const found = c.topSkills.find((s) => s.skillName === skill);
      row[c.full_name] = found ? found.score : 0;
    }
    return row;
  });

  const barColors = ['#7c3aed', '#06b6d4', '#2563eb'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consented Candidates & Skill Comparison"
        subtitle="Only candidates with active Recruiter Visibility Consent appear here. Select up to 3 candidates to compare verified Interview DNA side-by-side."
      />

      {/* Side-by-Side Skill Comparison Panel */}
      {selectedCandidates.length > 0 && comparisonData.length > 0 && (
        <Surface className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-violet-600 dark:text-cyan-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Side-by-Side Verified Skill Comparison ({selectedCandidates.length} selected)
              </h2>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {selectedCandidates.map((c) => `${c.full_name} (${c.avgVerifiedScore}%)`).join(' vs ')}
            </div>
          </div>

          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} barGap={6}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="skill"
                  tick={{ fill: theme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: theme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 11 }}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0d1323' : '#ffffff',
                    borderColor: theme === 'dark' ? '#1e293b' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                {selectedCandidates.map((c, idx) => (
                  <Bar
                    key={c.id}
                    dataKey={c.full_name}
                    fill={barColors[idx % barColors.length]}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>
      )}

      <div className="max-w-md">
        <Input
          placeholder="Search consented candidates by name or target role..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {filtered.map((c) => {
          const isCompared = compareIds.includes(c.id);
          return (
            <Surface key={c.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-base text-slate-900 dark:text-slate-50">
                    {c.full_name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {c.target_role || 'Software Engineer'} · {c.experience_years || 0} yrs ·{' '}
                    {c.location || 'Remote'} · {c.email}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <Button
                    size="sm"
                    variant={isCompared ? 'primary' : 'secondary'}
                    onClick={() => toggleCompare(c.id)}
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>{isCompared ? 'Comparing' : 'Compare'}</span>
                  </Button>
                  <div className="text-right">
                    <div className="font-mono tabular-nums text-xl font-bold text-violet-700 dark:text-violet-400">
                      {c.avgVerifiedScore > 0 ? `${c.avgVerifiedScore}%` : '—'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.verifiedSkillsCount} verified · {c.provisionalSkillsCount} provisional
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300">
                Top Skills:{' '}
                {c.topSkills.length > 0
                  ? c.topSkills
                      .map((s) => `${s.skillName} ${s.score}%${s.provisional ? ' (Provisional)' : ''}`)
                      .join(' · ')
                  : 'No skills recorded yet'}
              </div>

              {c.interviews.length > 0 && (
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-slate-500">Authorized Reports:</span>
                  {c.interviews.map((iv) => (
                    <Link
                      key={iv.id}
                      to={`/reports/${iv.id}`}
                      className="font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
                    >
                      #{iv.id} {iv.job_role_title} ({iv.overall_score !== null ? `${iv.overall_score}%` : iv.status})
                    </Link>
                  ))}
                </div>
              )}
            </Surface>
          );
        })}
      </div>
    </div>
  );
}

const INTERVIEW_TEMPLATES = [
  {
    name: 'Backend Architecture Loop',
    type: 'System design',
    notes: 'Focus on distributed caching, PostgreSQL partitioning, failover SLAs, and API idempotency.',
  },
  {
    name: 'Full-Stack Coding & React',
    type: 'Full-stack',
    notes: 'Include live isolated coding verification plus React rendering & REST contract trade-offs.',
  },
  {
    name: 'SQL & Data Performance',
    type: 'SQL',
    notes: 'Evaluate composite B-Tree indexing, query plans, window functions, and transaction isolation.',
  },
  {
    name: 'Engineering Leadership (STAR)',
    type: 'HR',
    notes: 'Structured STAR evaluation on incident leadership, technical mentorship, and ambiguity.',
  },
];

// Interview Scheduling & Reusable Templates
export function RecruiterSchedulePage() {
  const { pushToast } = useToast();
  const [candidates, setCandidates] = useState<Array<{ id: number; full_name: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: number; title: string }>>([]);
  const [invitations, setInvitations] = useState<
    Array<{
      id: number;
      candidate_name: string;
      job_title: string | null;
      interview_type: string;
      scheduled_for: string;
      status: string;
      notes: string;
    }>
  >([]);
  const [candidateId, setCandidateId] = useState('');
  const [jobRoleId, setJobRoleId] = useState('');
  const [interviewType, setInterviewType] = useState('Technical');
  const [scheduledFor, setScheduledFor] = useState('2026-12-05 14:00 UTC');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [cRes, jRes, iRes] = await Promise.all([
      apiRequest<{ candidates: typeof candidates }>('/api/v1/recruiter/candidates'),
      apiRequest<{ jobs: typeof jobs }>('/api/v1/jobs'),
      apiRequest<{ invitations: typeof invitations }>('/api/v1/recruiter/invitations'),
    ]);
    setCandidates(cRes.candidates);
    setJobs(jRes.jobs);
    setInvitations(iRes.invitations);
    if (cRes.candidates[0] && !candidateId) setCandidateId(String(cRes.candidates[0].id));
    if (jRes.jobs[0] && !jobRoleId) setJobRoleId(String(jRes.jobs[0].id));
  };

  useEffect(() => {
    load();
  }, []);

  const applyTemplate = (tpl: (typeof INTERVIEW_TEMPLATES)[number]) => {
    setInterviewType(tpl.type);
    setNotes(tpl.notes);
    pushToast(`Applied "${tpl.name}" template.`, 'info');
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/v1/recruiter/invitations', {
        method: 'POST',
        body: {
          candidateId: Number(candidateId),
          jobRoleId: jobRoleId ? Number(jobRoleId) : null,
          interviewType,
          scheduledFor,
          notes,
        },
      });
      setNotes('');
      setNotice('Invitation dispatched and candidate notification delivered.');
      pushToast('Interview invitation sent.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send invitation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview Scheduling & Templates"
        subtitle="Apply standardized interview templates and invite consented candidates to structured AI assessments."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      {/* Quick Interview Templates */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {INTERVIEW_TEMPLATES.map((tpl) => (
          <button
            key={tpl.name}
            type="button"
            onClick={() => applyTemplate(tpl)}
            className="text-left p-4 rounded-2xl bg-white dark:bg-[#0E1118] border border-slate-200/80 dark:border-white/[0.08] hover:border-violet-400 transition-colors space-y-1.5 cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-violet-700 dark:text-cyan-400">{tpl.type}</span>
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{tpl.name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{tpl.notes}</div>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6">
          <form onSubmit={handleInvite} className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Send Interview Invitation
            </h2>
            <Select label="Candidate" value={candidateId} onChange={(e) => setCandidateId(e.target.value)}>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                </option>
              ))}
            </Select>
            <Select label="Target Job Role" value={jobRoleId} onChange={(e) => setJobRoleId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </Select>
            <Select
              label="Interview Round Type"
              value={interviewType}
              onChange={(e) => setInterviewType(e.target.value)}
            >
              <option value="Technical">Technical Deep-Dive</option>
              <option value="Coding">Coding Assessment</option>
              <option value="System design">System Design</option>
              <option value="SQL">SQL &amp; Database Internals</option>
              <option value="HR">HR Behavioral (STAR)</option>
              <option value="Full-stack">Full-Stack</option>
            </Select>
            <Input
              label="Scheduled Window"
              required
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
            />
            <Textarea
              label="Candidate Instructions"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional preparation notes or focus areas..."
            />
            <Button type="submit" loading={saving} className="w-full">
              Schedule &amp; Notify Candidate
            </Button>
          </form>
        </Surface>

        <Surface className="lg:col-span-7 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Sent Invitations ({invitations.length})
          </h2>
          {invitations.length === 0 ? (
            <EmptyState
              title="No invitations scheduled"
              description="Select a template above or use the form on the left to invite a candidate."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {invitations.map((inv) => (
                <div key={inv.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {inv.candidate_name}
                    </span>
                    <span className="text-xs font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                      {inv.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {inv.job_title || 'General Assessment'} · {inv.interview_type} · {inv.scheduled_for}
                  </div>
                  {inv.notes && <div className="text-xs text-slate-600 dark:text-slate-300">{inv.notes}</div>}
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}

// Assessment Review & Human Calibration Override
export function RecruiterReviewsPage() {
  const { pushToast } = useToast();
  const [reviews, setReviews] = useState<
    Array<{
      id: number;
      interview_id: number;
      overall_score: number;
      human_override_score: number | null;
      human_override_notes: string | null;
      challenged: number;
      challenge_reason: string | null;
      topic: string;
      difficulty: string;
      question_text: string;
      answer_text: string;
      candidate_name: string;
      job_role_title: string;
    }>
  >([]);
  const [selectedEval, setSelectedEval] = useState<(typeof reviews)[number] | null>(null);
  const [overrideScore, setOverrideScore] = useState(80);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await apiRequest<{ reviews: typeof reviews }>('/api/v1/recruiter/reviews');
    setReviews(res.reviews);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const submitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEval) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/api/v1/recruiter/reviews/${selectedEval.id}/override`, {
        method: 'POST',
        body: { overrideScore: Number(overrideScore), notes },
      });
      setSelectedEval(null);
      setNotes('');
      setNotice('Human calibration applied — Candidate Interview DNA updated at 1.0x Human Review weight and logged to audit trail.');
      pushToast('Human score calibration saved.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save calibration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading candidate assessment reviews..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Review & Human Calibration"
        subtitle="Inspect AI evaluations, prioritize candidate challenges, and record audited human score overrides."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      {reviews.length === 0 ? (
        <EmptyState
          title="No interview evaluations to review yet"
          description="Once candidates submit answers in adaptive interviews, their evaluations and any challenged scores will appear here."
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <Surface key={r.id} className="p-5 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {r.candidate_name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    {r.job_role_title} · {r.topic} · {r.difficulty}
                    {r.challenged ? ' · CHALLENGED BY CANDIDATE' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300">
                    AI: {r.overall_score}/100
                    {r.human_override_score !== null ? ` → Human: ${r.human_override_score}/100` : ''}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSelectedEval(r);
                      setOverrideScore(r.human_override_score ?? r.overall_score);
                      setNotes(r.human_override_notes || '');
                    }}
                  >
                    Calibrate Score
                  </Button>
                </div>
              </div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Q: {r.question_text}</div>
              <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                A: {r.answer_text}
              </div>
              {r.challenge_reason && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
                  Candidate Challenge Justification: {r.challenge_reason}
                </div>
              )}
            </Surface>
          ))}
        </div>
      )}

      <Modal
        open={selectedEval !== null}
        title="Authorized Human Score Calibration"
        onClose={() => setSelectedEval(null)}
      >
        <form onSubmit={submitOverride} className="space-y-4">
          <Input
            label="Calibrated Score (0–100)"
            type="number"
            min={0}
            max={100}
            required
            value={overrideScore}
            onChange={(e) => setOverrideScore(Number(e.target.value))}
          />
          <Textarea
            label="Reviewer Justification (recorded in Audit Log & Candidate Report)"
            rows={4}
            required
            minLength={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Document concrete technical rationale for the calibrated score..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSelectedEval(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Apply Calibrated Score
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
