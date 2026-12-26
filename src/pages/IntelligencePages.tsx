import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Code2,
  Dna,
  Download,
  GraduationCap,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Button,
  ConfirmDialog,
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

// Signature Feature: Interview DNA Dashboard
export function InterviewDNAPage() {
  const { theme } = useTheme();
  const [data, setData] = useState<{
    weights: Record<string, number>;
    coreSkills: Array<{
      skillId: number;
      skillName: string;
      score: number;
      confidence: number;
      provisional: boolean;
      level: string;
      evidenceCount: number;
      verifiedEvidenceCount: number;
      needsReassessment: boolean;
      reassessmentReason: string | null;
    }>;
    evidenceLog: Array<{
      id: number;
      skillName: string;
      sourceType: string;
      rawScore: number;
      confidence: number;
      summary: string;
      createdAt: string;
    }>;
    historicalProgress: Array<{ day: string; avgScore: number; count: number }>;
  } | null>(null);
  const [graphNodes, setGraphNodes] = useState<
    Array<{ id: number; name: string; score: number; provisional: boolean; evidenceCount: number }>
  >([]);
  const [graphEdges, setGraphEdges] = useState<
    Array<{ id: number; sourceId: number; targetId: number }>
  >([]);
  const [skillFilter, setSkillFilter] = useState<'ALL' | 'VERIFIED' | 'PROVISIONAL' | 'GAP'>('ALL');
  const [skillQuery, setSkillQuery] = useState('');
  const [evidenceQuery, setEvidenceQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<NonNullable<typeof data>>('/api/v1/dna'),
      apiRequest<{
        nodes: typeof graphNodes;
        edges: typeof graphEdges;
      }>('/api/v1/graph').catch(() => ({ nodes: [], edges: [] })),
    ])
      .then(([dnaRes, graphRes]) => {
        setData(dnaRes);
        setGraphNodes(graphRes.nodes || []);
        setGraphEdges(graphRes.edges || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load Interview DNA.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock label="Computing deterministic Interview DNA profile..." />;
  if (error || !data) return <ErrorBanner message={error || 'Unable to load DNA.'} />;

  const assessed = data.coreSkills.filter((s) => s.evidenceCount > 0);
  const verifiedSkills = assessed.filter((s) => !s.provisional);
  const provisionalSkills = assessed.filter((s) => s.provisional);
  const gapSkills = assessed.filter((s) => s.needsReassessment);
  const overallVerifiedScore =
    verifiedSkills.length > 0
      ? Math.round(verifiedSkills.reduce((acc, s) => acc + s.score, 0) / verifiedSkills.length)
      : 0;

  const radarData = (assessed.length >= 3 ? assessed.slice(0, 8) : data.coreSkills.slice(0, 8)).map(
    (s) => ({
      skill: s.skillName,
      score: s.score,
      confidencePct: Math.round(s.confidence * 100),
    })
  );

  const filteredSkills = data.coreSkills.filter((sk) => {
    if (skillQuery && !sk.skillName.toLowerCase().includes(skillQuery.toLowerCase())) return false;
    if (skillFilter === 'VERIFIED') return sk.evidenceCount > 0 && !sk.provisional;
    if (skillFilter === 'PROVISIONAL') return sk.evidenceCount > 0 && sk.provisional;
    if (skillFilter === 'GAP') return sk.evidenceCount > 0 && sk.needsReassessment;
    return true;
  });

  const filteredEvidence = data.evidenceLog.filter(
    (ev) =>
      !evidenceQuery ||
      ev.skillName.toLowerCase().includes(evidenceQuery.toLowerCase()) ||
      ev.sourceType.toLowerCase().includes(evidenceQuery.toLowerCase()) ||
      ev.summary.toLowerCase().includes(evidenceQuery.toLowerCase())
  );

  // Mini embedded Knowledge Graph coordinates
  const miniNodes = graphNodes.slice(0, 12).map((n, idx) => ({
    ...n,
    x: 65 + (idx % 4) * 140 + (Math.floor(idx / 4) % 2 === 1 ? 28 : 0),
    y: 44 + Math.floor(idx / 4) * 76,
  }));
  const miniMap = new Map(miniNodes.map((n) => [n.id, n]));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Interview DNA Intelligence"
        subtitle="Deterministic weighted proficiency computed strictly from verified assessment evidence. Resume claims remain provisional until proven in interviews or coding tests."
        action={
          <div className="flex items-center gap-2.5">
            <Link
              to="/skill-graph"
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#131C31] hover:bg-violet-50/60 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Full Knowledge Graph
            </Link>
            <Link
              to="/interview/setup"
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white whitespace-nowrap"
            >
              Verify Next Skill
            </Link>
          </div>
        }
      />

      {/* DNA Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Verified DNA Composite"
          value={overallVerifiedScore > 0 ? `${overallVerifiedScore}%` : '—'}
          meta="Recency-weighted verified average"
          accent="violet"
          icon={<Dna className="w-4 h-4" />}
        />
        <StatTile
          label="Verified Skills"
          value={verifiedSkills.length}
          meta={`${provisionalSkills.length} provisional (resume-only)`}
          accent="emerald"
          icon={<ShieldCheck className="w-4 h-4" />}
        />
        <StatTile
          label="Evidence Records"
          value={data.evidenceLog.length}
          meta="Immutable ledger entries"
          accent="cyan"
        />
        <StatTile
          label="Knowledge Gaps Flagged"
          value={gapSkills.length}
          meta="Recommended for reassessment"
          accent="amber"
          icon={<AlertTriangle className="w-4 h-4" />}
        />
      </div>

      {/* Charts Row: Interactive Radar + Improvement Timeline */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Interactive Skill Radar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proficiency score (violet) vs evidence confidence (cyan)
              </p>
            </div>
          </div>
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke={theme === 'dark' ? '#334155' : '#cbd5e1'} />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fill: theme === 'dark' ? '#94a3b8' : '#475569', fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#64748b', fontSize: 10 }}
                />
                <Radar
                  name="Proficiency %"
                  dataKey="score"
                  stroke="#7c3aed"
                  fill="#7c3aed"
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
                <Radar
                  name="Confidence %"
                  dataKey="confidencePct"
                  stroke="#06b6d4"
                  fill="#06b6d4"
                  fillOpacity={0.14}
                  strokeWidth={1.8}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0d1323' : '#ffffff',
                    borderColor: theme === 'dark' ? '#1e293b' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Skill Improvement Timeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verified interview, system design, and coding performance over time
              </p>
            </div>
          </div>
          {data.historicalProgress.length === 0 ? (
            <EmptyState
              title="No verified assessment timeline yet"
              description="Complete an adaptive interview or coding test to chart your historical progress."
            />
          ) : (
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.historicalProgress}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'}
                  />
                  <XAxis
                    dataKey="day"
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
                  <Area
                    type="monotone"
                    dataKey="avgScore"
                    stroke="#06b6d4"
                    fill="#06b6d4"
                    fillOpacity={0.2}
                    strokeWidth={2.2}
                    name="Avg Verified Score %"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Surface>
      </div>

      {/* Knowledge Gap Analysis + Embedded Knowledge Graph Preview */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Knowledge Gap Analysis &amp; Recommendations
            </h2>
            <Link
              to="/learning"
              className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
            >
              Coach →
            </Link>
          </div>

          {gapSkills.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No urgent skill gaps detected. Keep taking advanced assessments to raise confidence.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {gapSkills.slice(0, 5).map((g) => (
                <div key={g.skillId} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {g.skillName}{' '}
                      <span className="font-mono text-xs text-amber-600 dark:text-amber-400">
                        {g.score}%
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {g.reassessmentReason || 'Verify skill with an adaptive interview or coding test.'}
                    </div>
                  </div>
                  <Link
                    to={`/interview/setup?topic=${encodeURIComponent(g.skillName)}`}
                    className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline shrink-0"
                  >
                    Reassess
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-violet-600 dark:text-cyan-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Skill Knowledge Graph Preview
              </h2>
            </div>
            <Link
              to="/skill-graph"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
            >
              <span>Open Interactive Explorer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.08] overflow-x-auto">
            <svg viewBox="0 0 600 245" className="w-full min-w-[480px] h-[230px]">
              {graphEdges.map((e) => {
                const s = miniMap.get(e.sourceId);
                const t = miniMap.get(e.targetId);
                if (!s || !t) return null;
                return (
                  <line
                    key={e.id}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke="#7c3aed"
                    strokeOpacity="0.35"
                    strokeWidth="1.4"
                  />
                );
              })}
              {miniNodes.map((n) => {
                const strokeColor =
                  n.evidenceCount === 0
                    ? '#94a3b8'
                    : n.provisional
                      ? '#f59e0b'
                      : n.score >= 75
                        ? '#10b981'
                        : '#7c3aed';
                return (
                  <g key={n.id} transform={`translate(${n.x}, ${n.y})`}>
                    <circle
                      r="20"
                      className="fill-white dark:fill-[#0F172A]"
                      stroke={strokeColor}
                      strokeWidth="2"
                    />
                    <text
                      y="-2"
                      textAnchor="middle"
                      className="fill-slate-900 dark:fill-slate-100 text-[8.5px] font-semibold"
                    >
                      {n.name.length > 9 ? `${n.name.slice(0, 8)}…` : n.name}
                    </text>
                    <text
                      y="10"
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[8.5px] font-mono"
                    >
                      {n.evidenceCount > 0 ? `${n.score}%` : '—'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Surface>
      </div>

      {/* 15-Skill Proficiency & Confidence Matrix */}
      <Surface className="p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Technical Skill Proficiency &amp; Confidence Matrix
            </h2>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
              Weights: Resume {data.weights.RESUME_CLAIM}x · Theory {data.weights.THEORY_ANSWER}x · Practical {data.weights.PRACTICAL_TASK}x · Coding {data.weights.CODING_TEST}x · Human {data.weights.HUMAN_REVIEW}x
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={skillQuery}
              onChange={(e) => setSkillQuery(e.target.value)}
              placeholder="Search skills..."
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1]"
            />
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] text-xs">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'VERIFIED', label: 'Verified' },
                  { id: 'PROVISIONAL', label: 'Provisional' },
                  { id: 'GAP', label: 'Gaps' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSkillFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                    skillFilter === f.id
                      ? 'bg-white dark:bg-violet-600 text-violet-700 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredSkills.map((sk) => (
            <div
              key={sk.skillId}
              className="p-4 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50 dark:bg-[#141822] flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {sk.skillName}
                </span>
                <span
                  className={`font-mono tabular-nums text-sm font-bold ${
                    sk.evidenceCount === 0
                      ? 'text-slate-400'
                      : sk.provisional
                        ? 'text-amber-600 dark:text-amber-400'
                        : sk.score >= 75
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-violet-700 dark:text-violet-400'
                  }`}
                >
                  {sk.evidenceCount > 0 ? `${sk.score}%` : '—'}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                <div
                  className={
                    sk.evidenceCount === 0
                      ? 'h-full bg-slate-300 dark:bg-slate-700'
                      : sk.provisional
                        ? 'h-full bg-amber-500 rounded-full'
                        : 'h-full bg-violet-500 rounded-full'
                  }
                  style={{ width: `${sk.evidenceCount > 0 ? Math.max(5, sk.score) : 0}%` }}
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {sk.evidenceCount === 0
                  ? 'Not assessed yet'
                  : `${sk.level} · ${Math.round(sk.confidence * 100)}% conf. · ${sk.verifiedEvidenceCount}/${sk.evidenceCount} verified`}
              </div>
              {sk.needsReassessment && sk.evidenceCount > 0 && (
                <div className="pt-1 flex items-center justify-between text-xs border-t border-slate-200/60 dark:border-slate-800/80">
                  <span className="text-amber-600 dark:text-amber-400 truncate pr-2">
                    {sk.provisional ? 'Provisional claim' : 'Reassessment advised'}
                  </span>
                  <Link
                    to={`/interview/setup?topic=${encodeURIComponent(sk.skillName)}`}
                    className="font-semibold text-violet-600 dark:text-cyan-400 hover:underline shrink-0"
                  >
                    Verify →
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      </Surface>

      {/* Immutable Evidence History Ledger */}
      <Surface className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Evidence History Ledger ({filteredEvidence.length})
          </h2>
          <input
            value={evidenceQuery}
            onChange={(e) => setEvidenceQuery(e.target.value)}
            placeholder="Filter evidence by skill or source..."
            className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1] w-full sm:w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] text-left text-xs text-slate-500 dark:text-slate-400">
                <th className="pb-2.5 font-medium">Skill</th>
                <th className="pb-2.5 font-medium">Evidence Source</th>
                <th className="pb-2.5 font-medium">Summary</th>
                <th className="pb-2.5 font-medium text-right">Raw Score</th>
                <th className="pb-2.5 font-medium text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {filteredEvidence.map((ev) => (
                <tr key={ev.id} className="hover:bg-violet-50/40 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                    {ev.skillName}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-violet-700 dark:text-cyan-400">
                    {ev.sourceType}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">{ev.summary}</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-bold">
                    {ev.rawScore}%
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-500">
                    {ev.createdAt.slice(0, 10)}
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

// Interactive Skill Knowledge Graph + GraphRAG Explorer
export function SkillKnowledgeGraphPage() {
  const [graph, setGraph] = useState<{
    nodes: Array<{
      id: number;
      name: string;
      category: string;
      description: string;
      score: number;
      confidence: number;
      provisional: boolean;
      level: string;
      evidenceCount: number;
    }>;
    edges: Array<{
      id: number;
      sourceId: number;
      sourceName: string;
      targetId: number;
      targetName: string;
      relation: string;
    }>;
    ragPreview: {
      chunks: Array<{ documentTitle: string; topic: string; hybridScore: number; content: string }>;
      graphPaths: Array<{ from: string; relation: string; to: string }>;
      retrievalMs: number;
    } | null;
  } | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  const loadGraph = async (q = '') => {
    const res = await apiRequest<NonNullable<typeof graph>>(
      `/api/v1/graph${q ? `?q=${encodeURIComponent(q)}` : ''}`
    );
    setGraph(res);
    if (res.nodes.length > 0 && selectedNodeId === null) {
      setSelectedNodeId(res.nodes[0].id);
    }
  };

  useEffect(() => {
    loadGraph().finally(() => setLoading(false));
  }, []);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    try {
      await loadGraph(query);
    } finally {
      setSearching(false);
    }
  };

  if (loading || !graph) return <LoadingBlock label="Building interactive Skill Knowledge Graph..." />;

  const positioned = graph.nodes.map((n, idx) => {
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    return {
      ...n,
      x: 85 + col * 145 + (row % 2 === 1 ? 35 : 0),
      y: 55 + row * 92,
    };
  });
  const posById = new Map(positioned.map((n) => [n.id, n]));
  const selectedNode = positioned.find((n) => n.id === selectedNodeId);
  const relatedEdges = graph.edges.filter(
    (e) => e.sourceId === selectedNodeId || e.targetId === selectedNodeId
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skill Knowledge Graph"
        subtitle="Explore multi-hop concept lineage overlaid with your live Interview DNA proficiency and GraphRAG retrieval."
      />

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-8 p-4 overflow-x-auto bg-slate-50 dark:bg-[#090B10]">
          <svg viewBox="0 0 820 420" className="w-full min-w-[660px] h-[420px]">
            {graph.edges.map((e) => {
              const s = posById.get(e.sourceId);
              const t = posById.get(e.targetId);
              if (!s || !t) return null;
              const highlighted = e.sourceId === selectedNodeId || e.targetId === selectedNodeId;
              return (
                <line
                  key={e.id}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={highlighted ? '#06b6d4' : '#7c3aed'}
                  strokeWidth={highlighted ? 2.4 : 1.1}
                  strokeOpacity={highlighted ? 0.95 : 0.28}
                />
              );
            })}
            {positioned.map((n) => {
              const active = n.id === selectedNodeId;
              const strokeColor =
                n.evidenceCount === 0
                  ? '#94a3b8'
                  : n.provisional
                    ? '#f59e0b'
                    : n.score >= 75
                      ? '#10b981'
                      : '#7c3aed';
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x}, ${n.y})`}
                  onClick={() => setSelectedNodeId(n.id)}
                  className="cursor-pointer"
                >
                  <circle
                    r={active ? 27 : 21}
                    className="fill-white dark:fill-[#0F172A]"
                    stroke={strokeColor}
                    strokeWidth={active ? 3 : 2}
                  />
                  <text
                    y="-2"
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-slate-100 text-[9px] font-semibold"
                  >
                    {n.name.length > 11 ? `${n.name.slice(0, 10)}…` : n.name}
                  </text>
                  <text
                    y="11"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    {n.evidenceCount > 0 ? `${n.score}%` : '—'}
                  </text>
                </g>
              );
            })}
          </svg>
        </Surface>

        <Surface className="lg:col-span-4 p-5 space-y-4">
          {selectedNode ? (
            <>
              <div>
                <div className="text-xs text-violet-700 dark:text-cyan-400 font-medium">
                  {selectedNode.category} · {selectedNode.level}
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                  {selectedNode.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {selectedNode.description}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-slate-500">DNA Score</div>
                  <div className="font-mono text-base font-bold text-violet-700 dark:text-violet-400">
                    {selectedNode.evidenceCount > 0 ? `${selectedNode.score}%` : 'Unassessed'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Confidence</div>
                  <div className="font-mono text-base font-bold text-cyan-700 dark:text-cyan-400">
                    {Math.round(selectedNode.confidence * 100)}%
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Connected Concept Lineage
                </div>
                {relatedEdges.length === 0 ? (
                  <div className="text-xs text-slate-500">No direct edges.</div>
                ) : (
                  relatedEdges.map((e) => (
                    <div key={e.id} className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      {e.sourceName} —{e.relation}→ {e.targetName}
                    </div>
                  ))
                )}
              </div>
              <Link
                to={`/interview/setup?topic=${encodeURIComponent(selectedNode.name)}`}
                className="inline-block w-full text-center px-4 py-2.5 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white"
              >
                Practice {selectedNode.name} Interview
              </Link>
            </>
          ) : null}
        </Surface>
      </div>

      {/* Live Hybrid RAG + GraphRAG Query Explorer */}
      <Surface className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Hybrid RAG + GraphRAG Retrieval Explorer
        </h2>
        <form onSubmit={runSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Test multi-hop retrieval (e.g., How does Java HashMap collision treeification work?)"
            />
          </div>
          <Button type="submit" loading={searching}>
            <Search className="w-4 h-4" />
            <span>Query Knowledge Graph</span>
          </Button>
        </form>

        {graph.ragPreview && (
          <div className="space-y-4 pt-2">
            <div className="text-xs font-mono text-cyan-700 dark:text-cyan-400">
              Retrieved {graph.ragPreview.chunks.length} hybrid chunks &amp; {graph.ragPreview.graphPaths.length} concept paths in {graph.ragPreview.retrievalMs}ms
            </div>
            {graph.ragPreview.graphPaths.length > 0 && (
              <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                Paths: {graph.ragPreview.graphPaths.map((p) => `${p.from} → ${p.to}`).join(' · ')}
              </div>
            )}
            <div className="grid md:grid-cols-2 gap-3">
              {graph.ragPreview.chunks.map((c, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5 text-xs"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {c.documentTitle} · {c.topic} ({Math.round(c.hybridScore * 100)}%)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{c.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

// Personalized Learning Coach
export function LearningCoachPage() {
  const { pushToast } = useToast();
  const [data, setData] = useState<{
    gaps: Array<{ skillName: string; score: number; reassessmentReason: string | null }>;
    recommendations: Array<{
      id: number;
      focus_skill: string;
      rationale: string;
      roadmap: Array<{ week: number; focus: string; milestone: string }>;
    }>;
    tasks: Array<{
      id: number;
      skill_name: string;
      title: string;
      task_type: string;
      estimated_minutes: number;
      due_label: string;
      completed: number;
    }>;
    progressPct: number;
  } | null>(null);
  const [quiz, setQuiz] = useState<
    Array<{
      skill: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>
  >([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [taskFilter, setTaskFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiRequest<NonNullable<typeof data>>('/api/v1/learning');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load learning plan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const generatePlan = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiRequest<{ quiz?: typeof quiz }>('/api/v1/learning/generate', {
        method: 'POST',
      });
      if (res.quiz) {
        setQuiz(res.quiz);
        setQuizAnswers({});
      }
      pushToast('Fresh AI learning roadmap and diagnostic quiz generated.', 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI learning roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleTask = async (id: number, currentCompleted: number) => {
    try {
      await apiRequest(`/api/v1/learning/tasks/${id}`, {
        method: 'PATCH',
        body: { completed: currentCompleted === 0 },
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.');
    }
  };

  if (loading || !data) return <LoadingBlock label="Loading personalized learning coach..." />;

  const activeRec = data.recommendations[0];
  const visibleTasks = data.tasks.filter((t) => {
    if (taskFilter === 'OPEN') return t.completed === 0;
    if (taskFilter === 'DONE') return t.completed === 1;
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personalized Learning Coach"
        subtitle="Daily drills, weekly milestones, coding practice links, and diagnostic quizzes generated directly from your Interview DNA gaps."
        action={
          <Button loading={generating} onClick={generatePlan}>
            <Sparkles className="w-4 h-4" />
            <span>Generate Fresh AI Roadmap &amp; Quiz</span>
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid sm:grid-cols-3 gap-4">
        <StatTile
          label="Task Completion"
          value={`${data.progressPct}%`}
          meta={`${data.tasks.filter((t) => t.completed === 1).length} of ${data.tasks.length} tasks done`}
          accent="emerald"
          icon={<GraduationCap className="w-4 h-4" />}
        />
        <StatTile
          label="Skill Gaps Targeted"
          value={data.gaps.length}
          meta="Ordered by lowest verified confidence"
          accent="amber"
        />
        <StatTile
          label="Primary Focus Skill"
          value={activeRec?.focus_skill || 'Balanced'}
          meta="Ready for reassessment after practice"
          accent="violet"
        />
      </div>

      {/* Gap Reassessment & Coding Practice Bar */}
      {data.gaps.length > 0 && (
        <Surface className="p-5 flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#0E1118]">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-violet-700 dark:text-cyan-400">
              Recommended Coding &amp; Reassessment Practice
            </div>
            <div className="text-sm text-slate-700 dark:text-slate-300">
              Top priority gaps: {data.gaps.slice(0, 3).map((g) => `${g.skillName} (${g.score}%)`).join(' · ')}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/coding"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#131C31] hover:bg-violet-50 dark:hover:bg-slate-800"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Coding Practice</span>
            </Link>
            <Link
              to={`/interview/setup?topic=${encodeURIComponent(data.gaps[0].skillName)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-500 transition-colors text-white"
            >
              <span>Reassess {data.gaps[0].skillName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Surface>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Daily Learning Tasks
            </h2>
            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] text-xs">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'OPEN', label: 'Active' },
                  { id: 'DONE', label: 'Completed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTaskFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                    taskFilter === tab.id
                      ? 'bg-white dark:bg-violet-600 text-violet-700 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <EmptyState
              title="No tasks in this view"
              description="Generate a fresh AI roadmap above or switch filter tabs."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visibleTasks.map((t) => (
                <label
                  key={t.id}
                  className="py-3.5 flex items-start gap-3 cursor-pointer hover:bg-violet-50/40 dark:hover:bg-slate-800/30 px-2 rounded-xl"
                >
                  <input
                    type="checkbox"
                    checked={t.completed === 1}
                    onChange={() => toggleTask(t.id, t.completed)}
                    className="mt-1 accent-violet-600 cursor-pointer"
                  />
                  <div className="flex-1">
                    <div
                      className={`text-sm font-medium ${
                        t.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.skill_name} · {t.task_type} · {t.estimated_minutes} min · {t.due_label}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Personalized Study Roadmap
          </h2>
          {activeRec ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {activeRec.rationale}
              </p>
              <div className="space-y-3">
                {activeRec.roadmap.map((step) => (
                  <div
                    key={step.week}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] text-xs space-y-1"
                  >
                    <div className="font-semibold text-violet-700 dark:text-cyan-400">
                      Week {step.week}: {step.focus}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Milestone: {step.milestone}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              Click Generate Fresh AI Roadmap to build weekly milestones from your Interview DNA.
            </div>
          )}
        </Surface>
      </div>

      {quiz.length > 0 && (
        <Surface className="p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Interactive Diagnostic Quiz
          </h2>
          <div className="space-y-5">
            {quiz.map((q, qi) => {
              const picked = quizAnswers[qi];
              return (
                <div
                  key={qi}
                  className="space-y-2.5 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-0"
                >
                  <div className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                    {q.skill}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {qi + 1}. {q.question}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => {
                      const isPicked = picked === oi;
                      const isRight = oi === q.correctIndex;
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setQuizAnswers({ ...quizAnswers, [qi]: oi })}
                          className={`text-left px-3.5 py-2.5 rounded-xl text-xs border transition-colors cursor-pointer ${
                            picked === undefined
                              ? 'bg-white dark:bg-[#141822] border-slate-200 dark:border-white/[0.08] hover:border-violet-500'
                              : isRight
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                                : isPicked
                                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
                                  : 'opacity-60 border-slate-200 dark:border-white/[0.08]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {picked !== undefined && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Explanation: {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Surface>
      )}
    </div>
  );
}

// Job Matching
export function JobMatchingPage() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<
    Array<{
      id: number;
      title: string;
      company: string;
      experience_level: string;
      location: string;
      description: string;
      requirements: Array<{ skill_name: string; min_score: number }>;
    }>
  >([]);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [matching, setMatching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    jobTitle: string;
    skillCoveragePct: number;
    disclaimer: string;
    breakdown: Array<{
      skillName: string;
      priority: string;
      targetScore: number;
      currentScore: number;
      provisional: boolean;
      status: string;
      gap: number;
    }>;
    missingRequirements: string[];
    preparationPlan: string[];
    recommendedInterviewTopics: string[];
  } | null>(null);

  useEffect(() => {
    apiRequest<{ jobs: typeof jobs }>('/api/v1/jobs')
      .then((res) => setJobs(res.jobs))
      .finally(() => setLoading(false));
  }, []);

  const matchExisting = async (jobRoleId: number) => {
    setMatching(true);
    setError(null);
    try {
      const res = await apiRequest<NonNullable<typeof result>>('/api/v1/jobs/match', {
        method: 'POST',
        body: { jobRoleId },
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matching failed.');
    } finally {
      setMatching(false);
    }
  };

  const matchCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatching(true);
    setError(null);
    try {
      const res = await apiRequest<NonNullable<typeof result>>('/api/v1/jobs/match', {
        method: 'POST',
        body: { customTitle: customTitle || 'Target Role', customDescription: customDesc },
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze job description.');
    } finally {
      setMatching(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading open roles..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Matching & Skill Coverage"
        subtitle="Compare your verified Interview DNA against live roles or paste any external job description to generate a tailored mock interview."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-5">
          <Surface className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Active Platform Roles
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {jobs.map((j) => (
                <div key={j.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {j.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {j.company} · {j.experience_level} · {j.location}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={matching}
                      onClick={() => matchExisting(j.id)}
                    >
                      Compare DNA
                    </Button>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Benchmarks: {j.requirements.map((r) => `${r.skill_name} (${r.min_score}%)`).join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </Surface>

          <Surface className="p-6">
            <form onSubmit={matchCustom} className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Analyze Custom Job Description
              </h2>
              <Input
                label="Job Title"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Staff Backend Engineer"
              />
              <Textarea
                label="Paste Job Description"
                rows={4}
                required
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Paste requirements, stack, and responsibilities..."
              />
              <Button type="submit" loading={matching}>
                Extract Skills &amp; Match DNA
              </Button>
            </form>
          </Surface>
        </div>

        <div className="lg:col-span-6">
          {result ? (
            <Surface className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-violet-700 dark:text-cyan-400">
                    Deterministic Skill Coverage
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                    {result.jobTitle}
                  </h2>
                </div>
                <div className="text-right">
                  <div className="font-mono tabular-nums text-3xl font-bold text-violet-700 dark:text-violet-400">
                    {result.skillCoveragePct}%
                  </div>
                  <div className="text-xs text-slate-500">Skill Coverage</div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-600 dark:text-slate-400">
                {result.disclaimer}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {result.breakdown.map((b) => (
                  <div key={b.skillName} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {b.skillName}
                      </span>
                      <span className="ml-2 text-slate-500">{b.priority}</span>
                    </div>
                    <div className="font-mono tabular-nums">
                      <span
                        className={
                          b.status === 'MET'
                            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                            : 'text-amber-600 dark:text-amber-400 font-bold'
                        }
                      >
                        {b.currentScore}%
                      </span>
                      <span className="text-slate-400"> / {b.targetScore}% target</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Personalized Preparation Plan
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {result.preparationPlan.map((step, i) => (
                    <li key={i}>• {step}</li>
                  ))}
                </ul>
              </div>

              <Button
                className="w-full"
                onClick={() =>
                  navigate(
                    `/interview/setup?role=${encodeURIComponent(result.jobTitle)}&topic=${encodeURIComponent(result.recommendedInterviewTopics[0] || 'System Design')}`
                  )
                }
              >
                Launch Job-Specific Mock Interview
              </Button>
            </Surface>
          ) : (
            <EmptyState
              title="Select a role or paste a job description"
              description="INTERVIEWX AI will compute deterministic skill coverage against your Interview DNA and build a tailored mock interview."
            />
          )}
        </div>
      </div>
    </div>
  );
}

// Notifications
export function NotificationsPage() {
  const [items, setItems] = useState<
    Array<{
      id: number;
      category: string;
      title: string;
      message: string;
      is_read: number;
      link_path: string;
      created_at: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await apiRequest<{ notifications: typeof items }>('/api/v1/notifications');
    setItems(res.notifications);
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const markRead = async (id: number) => {
    await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
    await load();
  };

  const markAllRead = async () => {
    await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading notifications..." />;

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle="Assessment reports, DNA updates, recruiter invitations, and human calibration notices."
        action={
          items.some((i) => !i.is_read) && (
            <Button variant="secondary" size="sm" onClick={markAllRead}>
              Mark All Read
            </Button>
          )
        }
      />

      <Surface className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No notifications yet"
              description="Updates from interviews and recruiters will appear here."
            />
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="p-5 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Bell className="w-3.5 h-3.5 text-violet-600 dark:text-cyan-400" />
                  <span>{n.category}</span>
                  <span>·</span>
                  <span>{n.created_at.slice(0, 10)}</span>
                  {!n.is_read && (
                    <span className="font-semibold text-violet-700 dark:text-cyan-400">· Unread</span>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {n.title}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {n.message}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  to={n.link_path || '/dashboard'}
                  className="text-xs font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
                >
                  Open
                </Link>
                {!n.is_read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </Surface>
    </div>
  );
}

// Settings, Privacy & Consent Management
export function SettingsPrivacyPage() {
  const { theme, setTheme } = useTheme();
  const { logout } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [recruiterConsent, setRecruiterConsent] = useState(true);
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [retentionDays, setRetentionDays] = useState(7);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{
      recruiterVisibilityConsent: boolean;
      voiceRecordingConsent: boolean;
      audioRetentionDays: number;
    }>('/api/v1/privacy')
      .then((res) => {
        setRecruiterConsent(res.recruiterVisibilityConsent);
        setVoiceConsent(res.voiceRecordingConsent);
        setRetentionDays(res.audioRetentionDays);
      })
      .catch(() => {});
  }, []);

  const savePrivacy = async () => {
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      await apiRequest('/api/v1/privacy', {
        method: 'PATCH',
        body: {
          recruiterVisibilityConsent: recruiterConsent,
          voiceRecordingConsent: voiceConsent,
          audioRetentionDays: Number(retentionDays),
        },
      });
      setSaved('Privacy & consent preferences updated and recorded in audit logs.');
      pushToast('Privacy preferences saved.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const exportPersonalData = async () => {
    const bundle = await apiRequest<Record<string, unknown>>('/api/v1/privacy/export');
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'interviewx-personal-data-export.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Personal data exported as JSON.', 'info');
  };

  const deleteAccount = async () => {
    setDeleting(true);
    setError(null);
    try {
      await apiRequest('/api/v1/privacy/account', { method: 'DELETE' });
      await logout();
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account.');
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Settings, Privacy & Consent"
        subtitle="Control interface appearance, recruiter visibility consent, voice recording retention, and data portability."
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {saved && <SuccessBanner message={saved} onDismiss={() => setSaved(null)} />}

      <Surface className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Appearance Theme
        </h2>
        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] gap-1">
          {(['light', 'dark'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg capitalize cursor-pointer transition-colors ${
                theme === t
                  ? 'bg-white dark:bg-violet-600 text-violet-700 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t} Mode
            </button>
          ))}
        </div>
      </Surface>

      <Surface className="p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Consent &amp; Data Retention Controls
        </h2>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={recruiterConsent}
            onChange={(e) => setRecruiterConsent(e.target.checked)}
            className="mt-1 accent-violet-600"
          />
          <div className="text-sm">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Authorized Recruiter Visibility Consent
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Allow authorized recruiters on the platform to view your verified Interview DNA and assessment reports.
            </div>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={voiceConsent}
            onChange={(e) => setVoiceConsent(e.target.checked)}
            className="mt-1 accent-violet-600"
          />
          <div className="text-sm">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Voice Transcription Consent
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Enable microphone capture during optional voice interviews. Accent and vocal emotion are never evaluated.
            </div>
          </div>
        </label>

        <div className="max-w-xs">
          <Select
            label="Voice Transcript & Audio Retention Window"
            value={String(retentionDays)}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
          >
            <option value="0">Immediate deletion after session</option>
            <option value="7">7 Days</option>
            <option value="30">30 Days</option>
            <option value="90">90 Days</option>
          </Select>
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" size="sm" onClick={exportPersonalData}>
            <Download className="w-3.5 h-3.5" />
            <span>Export Personal Data (JSON)</span>
          </Button>
          <Button loading={saving} onClick={savePrivacy}>
            Save Consent Preferences
          </Button>
        </div>
      </Surface>

      <Surface className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-rose-200/80 dark:border-rose-900/50">
        <div>
          <div className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            Delete Account &amp; Personal Data
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Permanently erases your profile, resumes, interview records, and DNA history.
          </div>
        </div>
        <Button variant="danger" size="sm" onClick={() => setDeleteConfirmOpen(true)}>
          Erase Account
        </Button>
      </Surface>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Permanently Delete Account?"
        description="This action irreversibly erases your profile, uploaded resumes, interview transcripts, and Interview DNA history."
        confirmLabel="Erase Permanently"
        variant="danger"
        loading={deleting}
        onConfirm={deleteAccount}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </div>
  );
}
