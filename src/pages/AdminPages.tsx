import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BookOpen, Cpu, ScrollText, Search, Trash2, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import {
  Button,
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

// Admin Dashboard & User Role Governance
export function AdminDashboardPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<{
    counts: Record<string, number>;
    activeModel: { provider: string; model_name: string; hardware_profile: string } | null;
    users: Array<{ id: number; email: string; full_name: string; role: string; is_demo: number; created_at: string }>;
    services: Array<{ name: string; status: string; detail: string }>;
  } | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const res = await apiRequest<NonNullable<typeof data>>('/api/v1/admin/overview');
    setData(res);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const changeRole = async (userId: number, role: string) => {
    await apiRequest(`/api/v1/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    });
    setNotice('User role updated and recorded in audit logs.');
    pushToast(`User role changed to ${role}.`, 'success');
    await load();
  };

  if (loading || !data) return <LoadingBlock label="Loading admin governance console..." />;

  const filteredUsers = data.users.filter(
    (u) =>
      !userSearch ||
      u.full_name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.role.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Governance Console"
        subtitle="Manage RBAC roles, RAG knowledge corpus, deterministic DNA weights, AI model profiles, and live API telemetry."
      />

      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Registered Users"
          value={data.counts.totalUsers}
          accent="violet"
          icon={<Users className="w-4 h-4" />}
        />
        <StatTile
          label="Total Interviews"
          value={data.counts.totalInterviews}
          meta={`${data.counts.totalEvaluations} evaluations`}
          accent="cyan"
          icon={<Activity className="w-4 h-4" />}
        />
        <StatTile
          label="RAG Knowledge Chunks"
          value={data.counts.totalChunks}
          meta={`${data.counts.totalKnowledgeDocs} documents`}
          accent="emerald"
          icon={<BookOpen className="w-4 h-4" />}
        />
        <StatTile
          label="Audit Events"
          value={data.counts.totalAuditLogs}
          meta="Immutable security ledger"
          accent="amber"
          icon={<ScrollText className="w-4 h-4" />}
        />
      </div>

      <Surface className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Service Architecture Status
          </h2>
          {data.activeModel && (
            <span className="text-xs font-mono text-violet-700 dark:text-cyan-400">
              Active Model: {data.activeModel.model_name}
            </span>
          )}
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          {data.services.map((s) => (
            <div key={s.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">{s.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{s.detail}</div>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {s.status}
              </span>
            </div>
          ))}
        </div>
      </Surface>

      <Surface className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            User &amp; Role Management ({filteredUsers.length})
          </h2>
          <input
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Filter users by name, email, or role..."
            className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1] w-full sm:w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-left text-xs text-slate-500">
                <th className="pb-2.5 font-medium">Name &amp; Email</th>
                <th className="pb-2.5 font-medium">Account Type</th>
                <th className="pb-2.5 font-medium text-right">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/30">
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{u.full_name}</div>
                    <div className="text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 pr-3 text-slate-500">
                    {u.is_demo ? 'Demo Account' : 'Standard'} · {u.created_at.slice(0, 10)}
                  </td>
                  <td className="py-3 text-right">
                    <select
                      value={u.role}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1] text-xs font-semibold"
                    >
                      <option value="CANDIDATE">CANDIDATE</option>
                      <option value="RECRUITER">RECRUITER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Surface>
    </div>
  );
}

// Question Bank Management
export function AdminQuestionsPage() {
  const { pushToast } = useToast();
  const [questions, setQuestions] = useState<
    Array<{ id: number; topic: string; interview_type: string; difficulty: string; prompt: string; expectedConcepts: string[] }>
  >([]);
  const [topic, setTopic] = useState('Java');
  const [interviewType, setInterviewType] = useState('Technical');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [prompt, setPrompt] = useState('');
  const [concepts, setConcepts] = useState('HashMap, hashCode/equals, load factor, treeification');
  const [filterText, setFilterText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const res = await apiRequest<{ questions: typeof questions }>('/api/v1/admin/questions');
    setQuestions(res.questions);
  };

  useEffect(() => {
    load();
  }, []);

  const createQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/admin/questions', {
        method: 'POST',
        body: {
          topic,
          interviewType,
          difficulty,
          prompt,
          expectedConcepts: concepts.split(',').map((s) => s.trim()).filter(Boolean),
        },
      });
      setPrompt('');
      pushToast('Benchmark question added.', 'success');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const removeQuestion = async (id: number) => {
    await apiRequest(`/api/v1/admin/questions/${id}`, { method: 'DELETE' });
    pushToast('Question removed.', 'info');
    await load();
  };

  const visible = questions.filter(
    (q) =>
      !filterText ||
      q.topic.toLowerCase().includes(filterText.toLowerCase()) ||
      q.prompt.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Question Bank Management"
        subtitle="Curate structured technical and behavioral benchmark prompts across topics and difficulty tiers."
      />
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6">
          <form onSubmit={createQuestion} className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Add Benchmark Question
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Skill Topic" required value={topic} onChange={(e) => setTopic(e.target.value)} />
              <Select
                label="Difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </Select>
            </div>
            <Input
              label="Interview Type"
              required
              value={interviewType}
              onChange={(e) => setInterviewType(e.target.value)}
            />
            <Textarea
              label="Question Prompt"
              rows={3}
              required
              minLength={12}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <Input
              label="Expected Concepts (comma-separated)"
              required
              value={concepts}
              onChange={(e) => setConcepts(e.target.value)}
            />
            <Button type="submit" loading={saving} className="w-full">
              Add to Question Bank
            </Button>
          </form>
        </Surface>
        <Surface className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Curated Questions ({visible.length})
            </h2>
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter questions..."
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1]"
            />
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {visible.map((q) => (
              <div key={q.id} className="py-3.5 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-violet-700 dark:text-cyan-400">
                    {q.topic} · {q.interview_type} · {q.difficulty}
                  </div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">{q.prompt}</div>
                  <div className="text-xs text-slate-500">Expected: {q.expectedConcepts.join(', ')}</div>
                </div>
                <button
                  onClick={() => removeQuestion(q.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  aria-label="Delete question"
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

// Knowledge Base Management (RAG Ingestion)
export function AdminKnowledgeBasePage() {
  const { pushToast } = useToast();
  const [docs, setDocs] = useState<
    Array<{ id: number; title: string; topic: string; difficulty: string; chunk_count: number; created_at: string }>
  >([]);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('System Design');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const res = await apiRequest<{ documents: typeof docs }>('/api/v1/admin/knowledge');
    setDocs(res.documents);
  };

  useEffect(() => {
    load();
  }, []);

  const ingest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiRequest<{ chunkCount: number }>('/api/v1/admin/knowledge', {
        method: 'POST',
        body: { title, topic, difficulty, content },
      });
      setTitle('');
      setContent('');
      setNotice(`Document sanitized, recursively chunked into ${res.chunkCount} vector-searchable chunks, and indexed.`);
      pushToast(`Indexed ${res.chunkCount} RAG chunks.`, 'success');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const removeDoc = async (id: number) => {
    await apiRequest(`/api/v1/admin/knowledge/${id}`, { method: 'DELETE' });
    pushToast('Document removed from RAG corpus.', 'info');
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Base & RAG Ingestion"
        subtitle="Ingest technical reference documents with automatic prompt-injection sanitization and recursive overlapping chunking."
      />
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6">
          <form onSubmit={ingest} className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Ingest Technical Reference
            </h2>
            <Input
              label="Document Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kafka Partitioning & Consumer Groups"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Topic Metadata" required value={topic} onChange={(e) => setTopic(e.target.value)} />
              <Select
                label="Difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </Select>
            </div>
            <Textarea
              label="Reference Content (Markdown / Plain Text)"
              rows={7}
              required
              minLength={40}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste authoritative technical documentation..."
            />
            <Button type="submit" loading={saving} className="w-full">
              Sanitize, Chunk &amp; Index
            </Button>
          </form>
        </Surface>
        <Surface className="lg:col-span-7 p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Indexed Corpus ({docs.length} Documents)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {docs.map((d) => (
              <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{d.title}</div>
                  <div className="text-xs text-slate-500">
                    {d.topic} · {d.difficulty} · {d.chunk_count} chunks · {d.created_at.slice(0, 10)}
                  </div>
                </div>
                <button
                  onClick={() => removeDoc(d.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  aria-label="Delete document"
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

// Model & Prompt Configuration
export function AdminModelsPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<{
    models: Array<{ id: number; provider: string; model_name: string; hardware_profile: string; ram_requirement_gb: number; is_active: number; notes: string }>;
    prompts: Array<{ id: number; agent_name: string; version: string; system_prompt: string }>;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const res = await apiRequest<NonNullable<typeof data>>('/api/v1/admin/models');
    setData(res);
  };

  useEffect(() => {
    load();
  }, []);

  const activate = async (id: number) => {
    await apiRequest(`/api/v1/admin/models/${id}/activate`, { method: 'PATCH' });
    setNotice('Active inference profile updated.');
    pushToast('Active model profile updated.', 'success');
    await load();
  };

  if (!data) return <LoadingBlock label="Loading model and prompt registry..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Model & Prompt Configuration"
        subtitle="Select cloud Gemini or hardware-aware local Ollama Qwen quantized profiles and inspect versioned agent prompts."
      />
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      <Surface className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-violet-600 dark:text-cyan-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Model Registry</h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          {data.models.map((m) => (
            <div key={m.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {m.model_name}{' '}
                  <span className="text-xs font-normal text-slate-500">({m.provider})</span>
                </div>
                <div className="text-xs text-slate-500">
                  {m.hardware_profile} {m.ram_requirement_gb > 0 ? `· Min ${m.ram_requirement_gb} GB RAM` : '· Zero Local RAM'} — {m.notes}
                </div>
              </div>
              {m.is_active ? (
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Active Profile
                </span>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => activate(m.id)}>
                  Set Active
                </Button>
              )}
            </div>
          ))}
        </div>
      </Surface>

      <Surface className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Versioned Agent Prompts
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {data.prompts.map((p) => (
            <div key={p.id} className="py-3.5 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {p.agent_name}{' '}
                <span className="font-mono text-violet-700 dark:text-cyan-400">{p.version}</span>
              </div>
              <div className="text-slate-600 dark:text-slate-400 leading-relaxed">{p.system_prompt}</div>
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}

// Evaluation Configuration (Deterministic DNA Weights)
export function AdminEvaluationConfigPage() {
  const { pushToast } = useToast();
  const [weights, setWeights] = useState<Record<string, number> | null>(null);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ weights: Record<string, number>; calibrationStats: Record<string, number> }>(
      '/api/v1/admin/evaluation-config'
    ).then((res) => {
      setWeights(res.weights);
      setStats(res.calibrationStats);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weights) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/v1/admin/evaluation-config', { method: 'PATCH', body: weights });
      setNotice('Deterministic Interview DNA weights updated and audited.');
      pushToast('Evaluation weights updated.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save weights.');
    } finally {
      setSaving(false);
    }
  };

  if (!weights) return <LoadingBlock label="Loading evaluation configuration..." />;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Evaluation Rubrics & DNA Weights"
        subtitle="Configure deterministic scoring weights. Resume claims remain strictly bounded below 0.35x and never grant verified proficiency."
      />
      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} onDismiss={() => setNotice(null)} />}

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <StatTile label="Total Evaluations" value={stats.total || 0} accent="violet" />
          <StatTile
            label="Human Calibrations"
            value={stats.overridden || 0}
            meta={`${stats.challenged || 0} challenged`}
            accent="cyan"
          />
          <StatTile
            label="Mean AI-Human Delta"
            value={`${stats.mean_delta || 0} pts`}
            meta="Calibration agreement"
            accent="emerald"
          />
        </div>
      )}

      <Surface className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { k: 'RESUME_CLAIM', label: 'Resume Claim Weight (0.05 – 0.35)', step: 0.05 },
              { k: 'THEORY_ANSWER', label: 'Theory Answer Weight (0.20 – 1.00)', step: 0.05 },
              { k: 'PRACTICAL_TASK', label: 'System Design Practical Weight', step: 0.05 },
              { k: 'CODING_TEST', label: 'Sandboxed Coding Test Weight', step: 0.05 },
              { k: 'HUMAN_REVIEW', label: 'Authorized Human Review Weight', step: 0.05 },
              { k: 'recencyHalfLifeDays', label: 'Recency Half-Life (Days)', step: 1 },
              { k: 'provisionalConfidenceThreshold', label: 'Provisional Confidence Threshold', step: 0.05 },
            ].map((item) => (
              <Input
                key={item.k}
                label={item.label}
                type="number"
                step={item.step}
                value={weights[item.k]}
                onChange={(e) => setWeights({ ...weights, [item.k]: Number(e.target.value) })}
              />
            ))}
          </div>
          <Button type="submit" loading={saving}>
            Save Deterministic Weights
          </Button>
        </form>
      </Surface>
    </div>
  );
}

// System Monitoring & Platform Analytics (with Recharts Bar Chart)
export function AdminAnalyticsPage() {
  const { theme } = useTheme();
  const [data, setData] = useState<{
    summary: { totalRequests: number; avgLatencyMs: number; maxLatencyMs: number; errorRatePct: number };
    endpointBreakdown: Array<{ path: string; hits: number; avg_ms: number; errors: number }>;
    agentBreakdown: Array<{ agent_name: string; runs: number; avg_ms: number; successes: number }>;
  } | null>(null);

  useEffect(() => {
    apiRequest<NonNullable<typeof data>>('/api/v1/admin/analytics').then(setData);
  }, []);

  if (!data) return <LoadingBlock label="Loading live server telemetry..." />;

  const chartEndpoints = data.endpointBreakdown.slice(0, 8).map((ep) => ({
    route: ep.path.replace('/api/v1/', ''),
    avgMs: ep.avg_ms,
    hits: ep.hits,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Monitoring & Analytics"
        subtitle="Real-time metrics captured directly from live Express API latency and Multi-Agent execution logs."
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Tracked API Requests" value={data.summary.totalRequests} accent="violet" />
        <StatTile label="Mean API Latency" value={`${data.summary.avgLatencyMs} ms`} accent="cyan" />
        <StatTile label="Peak Latency" value={`${data.summary.maxLatencyMs} ms`} accent="amber" />
        <StatTile label="Error Rate" value={`${data.summary.errorRatePct}%`} accent="emerald" />
      </div>

      {chartEndpoints.length > 0 && (
        <Surface className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Top Endpoint Latency (ms)
          </h2>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartEndpoints}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="route"
                  tick={{ fill: theme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 10 }}
                />
                <YAxis
                  tick={{ fill: theme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 11 }}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0d1323' : '#ffffff',
                    borderColor: theme === 'dark' ? '#1e293b' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="avgMs" name="Avg Latency (ms)" fill="#7c3aed" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Surface>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Surface className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Endpoint Performance
          </h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-left text-slate-500">
                <th className="pb-2 font-medium">Route</th>
                <th className="pb-2 font-medium text-right">Hits</th>
                <th className="pb-2 font-medium text-right">Avg Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {data.endpointBreakdown.map((ep) => (
                <tr key={ep.path}>
                  <td className="py-2 pr-2 truncate max-w-[240px]">{ep.path}</td>
                  <td className="py-2 text-right tabular-nums">{ep.hits}</td>
                  <td className="py-2 text-right tabular-nums">{ep.avg_ms}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>

        <Surface className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Multi-Agent Execution Telemetry
          </h2>
          {data.agentBreakdown.length === 0 ? (
            <div className="text-xs text-slate-500 py-6">
              Run an AI interview, resume parse, or RAG query to record live agent execution timings.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-left text-slate-500">
                  <th className="pb-2 font-medium">Agent</th>
                  <th className="pb-2 font-medium text-right">Runs</th>
                  <th className="pb-2 font-medium text-right">Avg Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {data.agentBreakdown.map((ag) => (
                  <tr key={ag.agent_name}>
                    <td className="py-2 pr-2">{ag.agent_name}</td>
                    <td className="py-2 text-right tabular-nums">{ag.runs}</td>
                    <td className="py-2 text-right tabular-nums">{ag.avg_ms}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Surface>
      </div>
    </div>
  );
}

// Immutable Audit Logs
export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<
    Array<{
      id: number;
      action: string;
      resource_type: string;
      resource_id: string | null;
      actor_email: string | null;
      correlation_id: string | null;
      details_json: string;
      created_at: string;
    }>
  >([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (search = '') => {
    const res = await apiRequest<{ logs: typeof logs }>(
      `/api/v1/admin/audit-logs${search ? `?q=${encodeURIComponent(search)}` : ''}`
    );
    setLogs(res.logs);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock label="Loading immutable audit logs..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Governance Audit Logs"
        subtitle="Immutable record of authentications, role updates, human calibrations, uploads, and consent changes."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(q);
        }}
        className="flex gap-3 max-w-xl"
      >
        <div className="flex-1">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by action, resource, or actor email..."
          />
        </div>
        <Button type="submit" variant="secondary">
          <Search className="w-4 h-4" />
          <span>Search</span>
        </Button>
      </form>
      <Surface className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-left text-slate-500">
              <th className="py-3 px-4 font-medium">Timestamp</th>
              <th className="py-3 px-4 font-medium">Action</th>
              <th className="py-3 px-4 font-medium">Actor</th>
              <th className="py-3 px-4 font-medium">Resource</th>
              <th className="py-3 px-4 font-medium">Correlation ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
            {logs.map((l) => (
              <tr key={l.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/30">
                <td className="py-2.5 px-4 tabular-nums text-slate-500 whitespace-nowrap">
                  {l.created_at.replace('T', ' ').slice(0, 19)}
                </td>
                <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                  {l.action}
                </td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                  {l.actor_email || 'System'}
                </td>
                <td className="py-2.5 px-4 text-slate-500">
                  {l.resource_type}
                  {l.resource_id ? `#${l.resource_id}` : ''}
                </td>
                <td className="py-2.5 px-4 text-slate-500 truncate max-w-[140px]">
                  {l.correlation_id || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Surface>
    </div>
  );
}
