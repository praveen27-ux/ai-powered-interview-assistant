import React, { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  Plus,
  Send,
  Sparkles,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import {
  Button,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  Select,
  SuccessBanner,
  Surface,
  Textarea,
  useToast,
} from '../components/ui';

// Modern 3-Pane Coding Assessment Workspace
export function CodingInterviewPage() {
  const { theme } = useTheme();
  const { pushToast } = useToast();

  const [problems, setProblems] = useState<
    Array<{
      id: number;
      title: string;
      difficulty: string;
      skillName: string;
      languages: string[];
      description: string;
      examples: Array<{ input: string; output: string; explanation: string }>;
      starterCode: Record<string, string>;
      visibleTestCount: number;
      hiddenTestCount: number;
    }>
  >([]);
  const [submissions, setSubmissions] = useState<
    Array<{
      id: number;
      problem_title: string;
      language: string;
      status: string;
      passed_count: number;
      total_count: number;
      score: number;
      execution_time_ms: number;
      created_at: string;
    }>
  >([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [language, setLanguage] = useState<'javascript' | 'python' | 'sql' | 'java'>('javascript');
  const [code, setCode] = useState('');
  const [leftTab, setLeftTab] = useState<'description' | 'history'>('description');
  const [rightTab, setRightTab] = useState<'tests' | 'ai'>('tests');
  const [runningMode, setRunningMode] = useState<'run' | 'submit' | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [execResult, setExecResult] = useState<{
    submissionId: number | null;
    mode: 'run' | 'submit';
    execution: {
      status: string;
      sandboxAvailable: boolean;
      passedCount: number;
      totalCount: number;
      score: number;
      executionTimeMs: number;
      memoryEstimateKb: number;
      stdout: string;
      errorMessage?: string;
      testResults: Array<{
        testId: string;
        description: string;
        isHidden: boolean;
        passed: boolean;
        actual: string;
        expected: string;
        runtimeMs: number;
        error?: string;
      }>;
    };
  } | null>(null);

  const [aiAnalysis, setAiAnalysis] = useState<{
    timeComplexity: string;
    spaceComplexity: string;
    codeQualityScore: number;
    strengths: string[];
    improvements: string[];
    explanation: string;
    generatedUnitTests: string;
  } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        apiRequest<{ problems: typeof problems }>('/api/v1/coding/problems'),
        apiRequest<{ submissions: typeof submissions }>('/api/v1/coding/submissions'),
      ]);
      setProblems(pRes.problems);
      setSubmissions(sRes.submissions);
      if (pRes.problems.length > 0 && activeId === null) {
        const first = pRes.problems[0];
        const lang = first.languages[0] as typeof language;
        setActiveId(first.id);
        setLanguage(lang);
        setCode(first.starterCode[lang] || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coding challenges.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const activeProblem = problems.find((p) => p.id === activeId);

  const selectProblem = (probId: number) => {
    const prob = problems.find((p) => p.id === probId);
    if (!prob) return;
    const lang = prob.languages[0] as typeof language;
    setActiveId(prob.id);
    setLanguage(lang);
    setCode(prob.starterCode[lang] || '');
    setExecResult(null);
    setAiAnalysis(null);
    setError(null);
  };

  const changeLanguage = (nextLang: typeof language) => {
    setLanguage(nextLang);
    if (activeProblem) {
      setCode(activeProblem.starterCode[nextLang] || '');
    }
    setExecResult(null);
  };

  const executeSandbox = async (mode: 'run' | 'submit') => {
    if (!activeProblem) return;
    setRunningMode(mode);
    setError(null);
    setRightTab('tests');
    try {
      const res = await apiRequest<{
        submissionId: number | null;
        execution: NonNullable<typeof execResult>['execution'];
      }>('/api/v1/coding/execute', {
        method: 'POST',
        body: { problemId: activeProblem.id, language, code },
      });
      setExecResult({ ...res, mode });
      const sRes = await apiRequest<{ submissions: typeof submissions }>('/api/v1/coding/submissions');
      setSubmissions(sRes.submissions);
      if (res.execution.status === 'PASSED') {
        pushToast(
          mode === 'submit'
            ? `Solution accepted (${res.execution.score}%) — Interview DNA updated at 0.85x weight.`
            : `All ${res.execution.totalCount} sandbox tests passed in ${res.execution.executionTimeMs}ms.`,
          'success'
        );
      } else {
        pushToast(
          `Sandbox finished: ${res.execution.passedCount}/${res.execution.totalCount} tests passed.`,
          'info'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sandbox execution failed.');
    } finally {
      setRunningMode(null);
    }
  };

  const handleAnalyzeCode = async () => {
    if (!activeProblem) return;
    setAnalyzing(true);
    setError(null);
    setRightTab('ai');
    try {
      const summary = execResult
        ? `${execResult.execution.status} (${execResult.execution.passedCount}/${execResult.execution.totalCount} tests, ${execResult.execution.executionTimeMs}ms)`
        : 'Static review requested prior to execution';
      const res = await apiRequest<{ analysis: NonNullable<typeof aiAnalysis> }>(
        '/api/v1/coding/analyze',
        {
          method: 'POST',
          body: {
            problemId: activeProblem.id,
            submissionId: execResult?.submissionId ?? null,
            language,
            code,
            executionSummary: summary,
          },
        }
      );
      setAiAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) return <LoadingBlock label="Initializing isolated coding sandbox and Monaco IDE..." />;

  const displayedTests = execResult
    ? execResult.mode === 'run'
      ? execResult.execution.testResults.filter((t) => !t.isHidden)
      : execResult.execution.testResults
    : [];

  return (
    <div className="space-y-4">
      {/* Compact IDE Action Bar */}
      <Surface className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <select
            aria-label="Select coding challenge"
            value={String(activeId || '')}
            onChange={(e) => selectProblem(Number(e.target.value))}
            className="px-3 py-1.5 text-sm font-medium rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-slate-100 max-w-xs truncate focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          >
            {problems.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.difficulty})
              </option>
            ))}
          </select>

          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] gap-0.5">
            {activeProblem?.languages.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => changeLanguage(lang as typeof language)}
                className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === lang
                    ? 'bg-white dark:bg-violet-600 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" loading={analyzing} onClick={handleAnalyzeCode}>
            <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>AI Feedback</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={runningMode === 'run'}
            disabled={runningMode !== null}
            onClick={() => executeSandbox('run')}
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Code</span>
          </Button>
          <Button
            size="sm"
            loading={runningMode === 'submit'}
            disabled={runningMode !== null}
            onClick={() => executeSandbox('submit')}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit Solution</span>
          </Button>
        </div>
      </Surface>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* 3-Pane Developer Workspace: Left Description · Center Monaco · Right Tests & AI */}
      <div className="grid xl:grid-cols-12 gap-4 items-stretch">
        {/* Left Pane: Problem Description & Submissions */}
        <Surface className="xl:col-span-3 flex flex-col overflow-hidden min-h-[540px] max-h-[720px]">
          <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLeftTab('description')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                leftTab === 'description'
                  ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Description
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('history')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                leftTab === 'history'
                  ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Submissions ({submissions.length})
            </button>
          </div>

          <div className="p-4 overflow-y-auto flex-1 space-y-4 text-sm">
            {leftTab === 'description' && activeProblem && (
              <>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {activeProblem.title}
                  </h2>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {activeProblem.difficulty} · {activeProblem.skillName} · {activeProblem.visibleTestCount} visible / {activeProblem.hiddenTestCount} hidden tests
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeProblem.description}
                </p>

                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Examples
                  </div>
                  {activeProblem.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] font-mono text-xs space-y-1"
                    >
                      <div className="text-slate-800 dark:text-slate-200">
                        <span className="text-slate-400">Input: </span>
                        {ex.input}
                      </div>
                      <div className="text-violet-700 dark:text-cyan-400">
                        <span className="text-slate-400">Output: </span>
                        {ex.output}
                      </div>
                      <div className="text-slate-500 font-sans pt-0.5 leading-snug">
                        {ex.explanation}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Isolated sandbox execution verifies all visible and hidden test cases and writes evidence to Interview DNA at 0.85x weight.
                </div>
              </>
            )}

            {leftTab === 'history' && (
              <div className="space-y-2">
                {submissions.length === 0 ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                    Run or submit code to record your first isolated sandbox submission.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {submissions.slice(0, 12).map((s) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {s.problem_title}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                            {s.language.toUpperCase()} · {s.passed_count}/{s.total_count} · {s.execution_time_ms}ms
                          </div>
                        </div>
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            s.score === 100
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-violet-600 dark:text-violet-400'
                          }`}
                        >
                          {s.score}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Surface>

        {/* Center Pane: Full-Height Monaco Code Editor */}
        <Surface className="xl:col-span-5 flex flex-col overflow-hidden min-h-[540px] max-h-[720px]">
          <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
              solution.{language === 'javascript' ? 'js' : language === 'python' ? 'py' : language}
            </span>
            <span className="font-mono">Isolated Sandbox · Read-Only FS</span>
          </div>
          <div className="flex-1 min-h-[480px]">
            <Editor
              height="100%"
              language={language}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={code}
              onChange={(val) => setCode(val || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 13.5,
                lineHeight: 21,
                fontFamily: 'JetBrains Mono, monospace',
                scrollBeyondLastLine: false,
                padding: { top: 16, bottom: 16 },
                smoothScrolling: true,
              }}
            />
          </div>
        </Surface>

        {/* Right Pane: Test Cases, Runtime/Memory & AI Feedback */}
        <Surface className="xl:col-span-4 flex flex-col overflow-hidden min-h-[540px] max-h-[720px]">
          <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRightTab('tests')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                  rightTab === 'tests'
                    ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Test Results
              </button>
              <button
                type="button"
                onClick={() => setRightTab('ai')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg cursor-pointer ${
                  rightTab === 'ai'
                    ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                AI Review
              </button>
            </div>
            {execResult && (
              <span
                className={`text-xs font-mono font-bold ${
                  execResult.execution.status === 'PASSED'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {execResult.execution.status}
              </span>
            )}
          </div>

          <div className="p-4 overflow-y-auto flex-1 space-y-4">
            {rightTab === 'tests' && (
              <>
                {!execResult ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <Terminal className="w-7 h-7 mx-auto text-slate-400" />
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Ready to execute
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                      Click Run Code to test visible cases or Submit Solution to run the full visible + hidden suite and update your Interview DNA.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Runtime & Memory Telemetry */}
                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500">Score</div>
                        <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-violet-600 dark:text-violet-400">
                          {execResult.execution.score}%
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Runtime</span>
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                          {execResult.execution.executionTimeMs}ms
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500 flex items-center gap-1">
                          <Cpu className="w-3 h-3" />
                          <span>Memory</span>
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                          {execResult.execution.memoryEstimateKb}KB
                        </div>
                      </div>
                    </div>

                    {execResult.execution.errorMessage && (
                      <ErrorBanner message={execResult.execution.errorMessage} />
                    )}

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {execResult.mode === 'run'
                          ? `Visible Test Cases (${displayedTests.filter((t) => t.passed).length}/${displayedTests.length} passed)`
                          : `Full Suite (${execResult.execution.passedCount}/${execResult.execution.totalCount} passed)`}
                      </div>

                      <div className="space-y-2 text-xs">
                        {displayedTests.map((tr) => (
                          <div
                            key={tr.testId}
                            className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06] space-y-1"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                {tr.passed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                                )}
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {tr.description} {tr.isHidden ? '(Hidden)' : ''}
                                </span>
                              </div>
                              <span className="font-mono tabular-nums text-slate-500 shrink-0">
                                {tr.runtimeMs}ms
                              </span>
                            </div>
                            {!tr.passed && (
                              <div className="pl-6 font-mono text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                                <div>Expected: {tr.expected}</div>
                                <div className="text-rose-600 dark:text-rose-400">
                                  Actual: {tr.error || tr.actual}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {execResult.execution.stdout && (
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Console Output (stdout)
                        </div>
                        <pre className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto">
                          {execResult.execution.stdout}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {rightTab === 'ai' && (
              <>
                {!aiAnalysis ? (
                  <div className="py-12 px-4 text-center space-y-3">
                    <Sparkles className="w-7 h-7 mx-auto text-cyan-500" />
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      AI Complexity &amp; Code Quality Review
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                      Request time/space complexity analysis, edge-case feedback, and generated unit tests for your current code.
                    </p>
                    <Button size="sm" loading={analyzing} onClick={handleAnalyzeCode}>
                      Run AI Code Analysis
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500">Time</div>
                        <div className="mt-0.5 font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                          {aiAnalysis.timeComplexity}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500">Space</div>
                        <div className="mt-0.5 font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                          {aiAnalysis.spaceComplexity}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]">
                        <div className="text-slate-500">Quality</div>
                        <div className="mt-0.5 font-mono font-semibold text-violet-600 dark:text-violet-400">
                          {aiAnalysis.codeQualityScore}/100
                        </div>
                      </div>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {aiAnalysis.explanation}
                    </p>

                    <div className="space-y-2">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Code Strengths
                      </div>
                      <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                        {aiAnalysis.strengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2">
                      <div className="font-semibold text-amber-700 dark:text-amber-400">
                        Optimization Suggestions
                      </div>
                      <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                        {aiAnalysis.improvements.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        Generated Unit Tests
                      </div>
                      <pre className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto">
                        {aiAnalysis.generatedUnitTests}
                      </pre>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Surface>
      </div>
    </div>
  );
}

// Interactive System Design Workspace
interface DiagramNode {
  id: string;
  label: string;
  kind: string;
  x: number;
  y: number;
}
interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

const NODE_PALETTE = [
  'Client',
  'CDN',
  'Load Balancer',
  'API Gateway',
  'Microservice',
  'Redis Cache',
  'PostgreSQL',
  'Message Queue',
];

export function SystemDesignWorkspacePage() {
  const { pushToast } = useToast();
  const [templates, setTemplates] = useState<
    Array<{ key: string; title: string; scaleTarget: string; prompt: string }>
  >([]);
  const [selectedKey, setSelectedKey] = useState('url-shortener');
  const [nodes, setNodes] = useState<DiagramNode[]>([
    { id: 'n1', label: 'Client', kind: 'Client', x: 50, y: 120 },
    { id: 'n2', label: 'Load Balancer', kind: 'Load Balancer', x: 210, y: 120 },
    { id: 'n3', label: 'URL Service', kind: 'Microservice', x: 390, y: 120 },
    { id: 'n4', label: 'Redis Cache', kind: 'Redis Cache', x: 580, y: 55 },
    { id: 'n5', label: 'PostgreSQL', kind: 'PostgreSQL', x: 580, y: 185 },
  ]);
  const [edges, setEdges] = useState<DiagramEdge[]>([
    { from: 'n1', to: 'n2', label: 'HTTPS' },
    { from: 'n2', to: 'n3', label: 'HTTP/2' },
    { from: 'n3', to: 'n4', label: 'Read-Through' },
    { from: 'n3', to: 'n5', label: 'Primary/Replica' },
  ]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [sections, setSections] = useState<Record<string, string>>({
    requirements: 'Support 50k reads/sec, 100M URLs/month, custom aliases, P95 redirect < 15ms.',
    apiDesign: 'POST /api/v1/urls (idempotency key), GET /:shortCode -> 302 redirect.',
    databaseDesign: 'Sharded PostgreSQL table (id BIGINT, short_code VARCHAR UNIQUE INDEX, target_url, expires_at).',
    cachingAndScaling: 'Redis cluster cache-aside with jittered TTL + singleflight protection against hot-key stampede.',
    reliabilityAndSecurity: 'Rate limiting per IP, malicious URL scanning, multi-AZ read replicas, automated failover.',
    tradeoffs: '302 redirect preserves analytics visibility at slight extra origin hop vs 301 browser caching.',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<{
    overallScore: number;
    rubricScores: Record<string, number>;
    strengths: string[];
    bottlenecks: string[];
    recommendations: string[];
    summary: string;
  } | null>(null);

  useEffect(() => {
    apiRequest<{ templates: typeof templates }>('/api/v1/system-design/templates')
      .then((res) => setTemplates(res.templates))
      .catch(() => {});
  }, []);

  const activeTemplate = templates.find((t) => t.key === selectedKey);

  const addNode = (kind: string) => {
    const id = `n${Date.now().toString().slice(-4)}`;
    const x = 90 + ((nodes.length * 110) % 520);
    const y = 60 + ((nodes.length * 65) % 180);
    setNodes((prev) => [...prev, { id, label: kind, kind, x, y }]);
  };

  const handleNodeClick = (nodeId: string) => {
    if (connectFromId && connectFromId !== nodeId) {
      setEdges((prev) =>
        prev.some((e) => e.from === connectFromId && e.to === nodeId)
          ? prev
          : [...prev, { from: connectFromId, to: nodeId, label: 'RPC' }]
      );
      setConnectFromId(null);
      setSelectedNodeId(nodeId);
    } else {
      setSelectedNodeId(nodeId);
    }
  };

  const moveSelected = (dx: number, dy: number) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? { ...n, x: Math.max(20, Math.min(620, n.x + dx)), y: Math.max(20, Math.min(240, n.y + dy)) }
          : n
      )
    );
  };

  const removeSelected = () => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) => prev.filter((e) => e.from !== selectedNodeId && e.to !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const handleEvaluate = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ review: NonNullable<typeof review> }>(
        '/api/v1/system-design/evaluate',
        {
          method: 'POST',
          body: {
            scenarioKey: selectedKey,
            scenarioTitle: activeTemplate?.title || selectedKey,
            diagram: { nodes, edges },
            sections,
          },
        }
      );
      setReview(res.review);
      pushToast(`Architecture reviewed (${res.review.overallScore}/100) and synced to Interview DNA.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Architecture review failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Design Workspace"
        subtitle="Build visual architecture diagrams and evaluate scalability, caching, reliability, security, and trade-offs."
        action={
          <Button loading={submitting} onClick={handleEvaluate}>
            <Sparkles className="w-4 h-4" />
            <span>Generate Architecture Review</span>
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <Surface className="p-5 space-y-4">
        <div className="grid lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <Select
              label="System Design Scenario"
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
          {activeTemplate && (
            <div className="lg:col-span-7 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                {activeTemplate.scaleTarget}
              </div>
              <div>{activeTemplate.prompt}</div>
            </div>
          )}
        </div>

        {/* Palette & Interactive SVG Canvas */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {NODE_PALETTE.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => addNode(kind)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200 dark:border-white/[0.08] hover:bg-violet-600 hover:text-white hover:border-violet-600 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{kind}</span>
              </button>
            ))}
          </div>
          {selectedNodeId && (
            <div className="flex items-center gap-1.5 text-xs">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setConnectFromId(connectFromId ? null : selectedNodeId)}
              >
                {connectFromId ? 'Click Target Node...' : 'Connect Edge'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => moveSelected(-30, 0)}>←</Button>
              <Button size="sm" variant="ghost" onClick={() => moveSelected(30, 0)}>→</Button>
              <Button size="sm" variant="ghost" onClick={() => moveSelected(0, -25)}>↑</Button>
              <Button size="sm" variant="ghost" onClick={() => moveSelected(0, 25)}>↓</Button>
              <Button size="sm" variant="danger" onClick={removeSelected}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#090B10] overflow-x-auto">
          <svg viewBox="0 0 760 280" className="w-full min-w-[640px] h-[280px]">
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
              </marker>
            </defs>
            {edges.map((e, idx) => {
              const src = nodes.find((n) => n.id === e.from);
              const dst = nodes.find((n) => n.id === e.to);
              if (!src || !dst) return null;
              return (
                <g key={idx}>
                  <line
                    x1={src.x + 60}
                    y1={src.y + 22}
                    x2={dst.x + 60}
                    y2={dst.y + 22}
                    stroke="#7c3aed"
                    strokeWidth="1.6"
                    strokeOpacity="0.7"
                    markerEnd="url(#arrow)"
                  />
                  {e.label && (
                    <text
                      x={(src.x + dst.x) / 2 + 60}
                      y={(src.y + dst.y) / 2 + 16}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                    >
                      {e.label}
                    </text>
                  )}
                </g>
              );
            })}
            {nodes.map((n) => {
              const selected = n.id === selectedNodeId;
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x}, ${n.y})`}
                  onClick={() => handleNodeClick(n.id)}
                  className="cursor-pointer"
                >
                  <rect
                    width="124"
                    height="44"
                    rx="10"
                    className={
                      selected
                        ? 'fill-violet-600/15 stroke-violet-600'
                        : 'fill-white dark:fill-[#111A2E] stroke-slate-300 dark:stroke-slate-700'
                    }
                    strokeWidth={selected ? '2' : '1.2'}
                  />
                  <text
                    x="62"
                    y="20"
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-slate-100 text-[11px] font-semibold"
                  >
                    {n.label}
                  </text>
                  <text
                    x="62"
                    y="34"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    {n.kind}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </Surface>

      {/* Architecture Specification */}
      <div className="grid md:grid-cols-2 gap-4">
        {[
          { key: 'requirements', label: 'Functional & Non-Functional Requirements' },
          { key: 'apiDesign', label: 'API Design & Contracts' },
          { key: 'databaseDesign', label: 'Database Schema, Partitioning & Indexing' },
          { key: 'cachingAndScaling', label: 'Caching, Queues & Horizontal Scaling' },
          { key: 'reliabilityAndSecurity', label: 'Reliability, Failover & Security' },
          { key: 'tradeoffs', label: 'Architectural Trade-offs (CAP / Latency / Cost)' },
        ].map((f) => (
          <Surface key={f.key} className="p-4">
            <Textarea
              label={f.label}
              rows={3}
              value={sections[f.key] || ''}
              onChange={(e) => setSections({ ...sections, [f.key]: e.target.value })}
            />
          </Surface>
        ))}
      </div>

      {review && (
        <Surface className="p-6 space-y-5">
          <SuccessBanner
            message={`Architecture Review Complete — Overall Score ${review.overallScore}/100 recorded to Interview DNA (System Design · 0.80x Practical Weight).`}
          />
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{review.summary}</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 text-xs">
            {Object.entries(review.rubricScores).map(([k, v]) => (
              <div
                key={k}
                className="p-3 rounded-lg bg-slate-50 dark:bg-[#141822] border border-slate-200/80 dark:border-white/[0.06]"
              >
                <div className="text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}</div>
                <div className="mt-1 font-mono tabular-nums text-base font-semibold text-violet-600 dark:text-violet-400">
                  {v}
                </div>
              </div>
            ))}
          </div>
          <div className="grid md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">Strengths</div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                {review.strengths.map((s, i) => <li key={i}>• {s}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-rose-700 dark:text-rose-400 mb-1.5">Bottlenecks</div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                {review.bottlenecks.map((s, i) => <li key={i}>• {s}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-cyan-700 dark:text-cyan-400 mb-1.5">Recommendations</div>
              <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                {review.recommendations.map((s, i) => <li key={i}>• {s}</li>)}
              </ul>
            </div>
          </div>
        </Surface>
      )}
    </div>
  );
}
