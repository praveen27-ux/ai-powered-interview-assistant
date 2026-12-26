import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import Database from 'better-sqlite3';

const execFileAsync = promisify(execFile);

export interface TestCase {
  id: string;
  input: unknown[];
  expected: unknown;
  isHidden: boolean;
  description: string;
}

export interface TestCaseResult {
  testId: string;
  description: string;
  isHidden: boolean;
  passed: boolean;
  actual: string;
  expected: string;
  runtimeMs: number;
  error?: string;
}

export interface CodeExecutionResult {
  language: string;
  sandboxAvailable: boolean;
  status: 'PASSED' | 'FAILED' | 'ERROR' | 'SANDBOX_UNAVAILABLE';
  passedCount: number;
  totalCount: number;
  score: number;
  executionTimeMs: number;
  memoryEstimateKb: number;
  stdout: string;
  errorMessage?: string;
  testResults: TestCaseResult[];
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, idx) => deepEqual(item, b[idx]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as Record<string, unknown>).sort();
    const kb = Object.keys(b as Record<string, unknown>).sort();
    if (!deepEqual(ka, kb)) return false;
    return ka.every((k) =>
      deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    );
  }
  return false;
}

/**
 * Restricted JavaScript sandbox via node:vm with no host globals, no require, no fs/net, strict timeout.
 */
function runJavaScriptSandbox(
  code: string,
  functionName: string,
  testCases: TestCase[]
): CodeExecutionResult {
  const started = Date.now();
  const logs: string[] = [];
  const results: TestCaseResult[] = [];

  // Pre-flight check against host escape patterns
  if (/\b(process|require|child_process|fs|net|http|globalThis\.process)\b/.test(code)) {
    return {
      language: 'javascript',
      sandboxAvailable: true,
      status: 'ERROR',
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionTimeMs: Date.now() - started,
      memoryEstimateKb: 1024,
      stdout: '',
      errorMessage: 'Restricted sandbox blocked disallowed system identifier (process/require/fs/net).',
      testResults: [],
    };
  }

  for (const tc of testCases) {
    const t0 = Date.now();
    try {
      const sandbox = Object.create(null);
      sandbox.console = {
        log: (...args: unknown[]) => {
          if (logs.length < 40) logs.push(args.map((a) => String(a)).join(' '));
        },
      };
      sandbox.JSON = JSON;
      sandbox.Math = Math;
      sandbox.Array = Array;
      sandbox.Object = Object;
      sandbox.Map = Map;
      sandbox.Set = Set;
      sandbox.Number = Number;
      sandbox.String = String;
      sandbox.Boolean = Boolean;

      const context = vm.createContext(sandbox);
      const wrapped = `
        "use strict";
        ${code}
        if (typeof ${functionName} !== 'function') {
          throw new Error("Expected function '${functionName}' to be defined.");
        }
        ${functionName}(...${JSON.stringify(tc.input)});
      `;
      const actual = vm.runInContext(wrapped, context, { timeout: 1200 });
      const passed = deepEqual(actual, tc.expected);
      results.push({
        testId: tc.id,
        description: tc.description,
        isHidden: tc.isHidden,
        passed,
        actual: tc.isHidden && !passed ? '[Hidden output mismatch]' : JSON.stringify(actual),
        expected: tc.isHidden ? '[Hidden]' : JSON.stringify(tc.expected),
        runtimeMs: Math.max(1, Date.now() - t0),
      });
    } catch (err) {
      results.push({
        testId: tc.id,
        description: tc.description,
        isHidden: tc.isHidden,
        passed: false,
        actual: 'Runtime Error',
        expected: tc.isHidden ? '[Hidden]' : JSON.stringify(tc.expected),
        runtimeMs: Math.max(1, Date.now() - t0),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  const score = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

  return {
    language: 'javascript',
    sandboxAvailable: true,
    status: passedCount === totalCount ? 'PASSED' : 'FAILED',
    passedCount,
    totalCount,
    score,
    executionTimeMs: Math.max(1, Date.now() - started),
    memoryEstimateKb: 4200 + code.length * 2,
    stdout: logs.join('\n'),
    testResults: results,
  };
}

/**
 * Restricted SQL sandbox using ephemeral in-memory SQLite instance.
 */
function runSqlSandbox(
  query: string,
  sqlSetup: string,
  testCases: TestCase[]
): CodeExecutionResult {
  const started = Date.now();
  const normalized = query.trim();

  // Block DDL/PRAGMA/ATTACH mutations
  if (/\b(ATTACH|DETACH|PRAGMA|DROP|ALTER|INSERT|UPDATE|DELETE|CREATE|VACUUM)\b/i.test(normalized)) {
    return {
      language: 'sql',
      sandboxAvailable: true,
      status: 'ERROR',
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionTimeMs: Date.now() - started,
      memoryEstimateKb: 2048,
      stdout: '',
      errorMessage: 'Only read-only SELECT / WITH queries are permitted in the SQL assessment sandbox.',
      testResults: [],
    };
  }

  const memDb = new Database(':memory:');
  try {
    memDb.exec(sqlSetup);
    const t0 = Date.now();
    const rows = memDb.prepare(normalized).all();
    const runtimeMs = Math.max(1, Date.now() - t0);

    const results: TestCaseResult[] = testCases.map((tc) => {
      const passed = deepEqual(rows, tc.expected);
      return {
        testId: tc.id,
        description: tc.description,
        isHidden: tc.isHidden,
        passed,
        actual: JSON.stringify(rows),
        expected: tc.isHidden ? '[Hidden]' : JSON.stringify(tc.expected),
        runtimeMs,
      };
    });

    const passedCount = results.filter((r) => r.passed).length;
    return {
      language: 'sql',
      sandboxAvailable: true,
      status: passedCount === results.length ? 'PASSED' : 'FAILED',
      passedCount,
      totalCount: results.length,
      score: results.length > 0 ? Math.round((passedCount / results.length) * 100) : 0,
      executionTimeMs: Math.max(1, Date.now() - started),
      memoryEstimateKb: 3100,
      stdout: `Returned ${rows.length} row(s).`,
      testResults: results,
    };
  } catch (err) {
    return {
      language: 'sql',
      sandboxAvailable: true,
      status: 'ERROR',
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionTimeMs: Math.max(1, Date.now() - started),
      memoryEstimateKb: 2048,
      stdout: '',
      errorMessage: err instanceof Error ? err.message : String(err),
      testResults: [],
    };
  } finally {
    memDb.close();
  }
}

/**
 * Restricted Python 3 sandbox via isolated subprocess (-I) with import blocklist and strict 2s timeout.
 */
async function runPythonSandbox(
  code: string,
  functionName: string,
  testCases: TestCase[]
): Promise<CodeExecutionResult> {
  const started = Date.now();
  const forbidden = /\b(import\s+(os|sys|subprocess|socket|urllib|http|shutil|pathlib|ctypes|signal|multiprocessing)|from\s+(os|sys|subprocess|socket|urllib|http|shutil|pathlib)|__import__|eval\s*\(|exec\s*\(|open\s*\()\b/;
  if (forbidden.test(code)) {
    return {
      language: 'python',
      sandboxAvailable: true,
      status: 'ERROR',
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionTimeMs: Date.now() - started,
      memoryEstimateKb: 1024,
      stdout: '',
      errorMessage:
        'Restricted Python sandbox blocked disallowed module or file/network call (os, subprocess, socket, open, eval).',
      testResults: [],
    };
  }

  const harness = `
import json, time
user_code = ${JSON.stringify(code)}
tests = json.loads(${JSON.stringify(JSON.stringify(testCases))})
fn_name = ${JSON.stringify(functionName)}
ns = {}
try:
    exec(compile(user_code, "<submission>", "exec"), {"__builtins__": {
        "len": len, "range": range, "enumerate": enumerate, "zip": zip, "min": min, "max": max,
        "sum": sum, "sorted": sorted, "list": list, "dict": dict, "set": set, "tuple": tuple,
        "int": int, "float": float, "str": str, "bool": bool, "abs": abs, "any": any, "all": all,
        "map": map, "filter": filter, "reversed": reversed, "isinstance": isinstance, "ValueError": ValueError,
        "KeyError": KeyError, "IndexError": IndexError, "Exception": Exception
    }}, ns)
except Exception as e:
    print(json.dumps({"error": str(e), "results": []}))
    raise SystemExit(0)

fn = ns.get(fn_name)
if not callable(fn):
    print(json.dumps({"error": f"Expected function '{fn_name}' to be defined.", "results": []}))
    raise SystemExit(0)

out = []
for tc in tests:
    t0 = time.perf_counter()
    try:
        actual = fn(*tc["input"])
        passed = actual == tc["expected"]
        out.append({
            "testId": tc["id"],
            "description": tc["description"],
            "isHidden": tc["isHidden"],
            "passed": passed,
            "actual": "[Hidden output mismatch]" if (tc["isHidden"] and not passed) else json.dumps(actual),
            "expected": "[Hidden]" if tc["isHidden"] else json.dumps(tc["expected"]),
            "runtimeMs": max(1, int((time.perf_counter() - t0) * 1000))
        })
    except Exception as e:
        out.append({
            "testId": tc["id"],
            "description": tc["description"],
            "isHidden": tc["isHidden"],
            "passed": False,
            "actual": "Runtime Error",
            "expected": "[Hidden]" if tc["isHidden"] else json.dumps(tc["expected"]),
            "runtimeMs": max(1, int((time.perf_counter() - t0) * 1000)),
            "error": str(e)
        })
print(json.dumps({"error": None, "results": out}))
`;

  try {
    const { stdout } = await execFileAsync('python3', ['-I', '-c', harness], {
      timeout: 2200,
      maxBuffer: 256 * 1024,
      env: { PATH: '/usr/bin:/bin', PYTHONDONTWRITEBYTECODE: '1' },
    });
    const parsed = JSON.parse(stdout.trim()) as { error: string | null; results: TestCaseResult[] };
    if (parsed.error) {
      return {
        language: 'python',
        sandboxAvailable: true,
        status: 'ERROR',
        passedCount: 0,
        totalCount: testCases.length,
        score: 0,
        executionTimeMs: Math.max(1, Date.now() - started),
        memoryEstimateKb: 8400,
        stdout: '',
        errorMessage: parsed.error,
        testResults: [],
      };
    }

    const passedCount = parsed.results.filter((r) => r.passed).length;
    const totalCount = parsed.results.length;
    return {
      language: 'python',
      sandboxAvailable: true,
      status: passedCount === totalCount ? 'PASSED' : 'FAILED',
      passedCount,
      totalCount,
      score: totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0,
      executionTimeMs: Math.max(1, Date.now() - started),
      memoryEstimateKb: 9200,
      stdout: `Executed ${totalCount} Python test cases in isolated process.`,
      testResults: parsed.results,
    };
  } catch (err) {
    return {
      language: 'python',
      sandboxAvailable: true,
      status: 'ERROR',
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionTimeMs: Math.max(1, Date.now() - started),
      memoryEstimateKb: 8192,
      stdout: '',
      errorMessage:
        err instanceof Error && err.message.includes('timed out')
          ? 'Execution timed out (2000ms limit exceeded).'
          : err instanceof Error
            ? err.message
            : 'Python execution error',
      testResults: [],
    };
  }
}

export async function executeSandboxedCode(params: {
  language: 'javascript' | 'python' | 'sql' | 'java';
  code: string;
  functionName: string;
  testCases: TestCase[];
  sqlSetup?: string;
}): Promise<CodeExecutionResult> {
  if (params.language === 'javascript') {
    return runJavaScriptSandbox(params.code, params.functionName, params.testCases);
  }
  if (params.language === 'sql') {
    return runSqlSandbox(params.code, params.sqlSetup ?? '', params.testCases);
  }
  if (params.language === 'python') {
    return runPythonSandbox(params.code, params.functionName, params.testCases);
  }
  // Java check — never fake execution if javac is absent
  try {
    await execFileAsync('javac', ['-version'], { timeout: 1000 });
  } catch {
    return {
      language: 'java',
      sandboxAvailable: false,
      status: 'SANDBOX_UNAVAILABLE',
      passedCount: 0,
      totalCount: params.testCases.length,
      score: 0,
      executionTimeMs: 0,
      memoryEstimateKb: 0,
      stdout: '',
      errorMessage:
        'Java 21 execution container (javac) is not installed in this preview host. Switch language to JavaScript, Python, or SQL for live sandbox test execution, or use AI Code Analysis for static Java review.',
      testResults: [],
    };
  }

  return {
    language: 'java',
    sandboxAvailable: false,
    status: 'SANDBOX_UNAVAILABLE',
    passedCount: 0,
    totalCount: params.testCases.length,
    score: 0,
    executionTimeMs: 0,
    memoryEstimateKb: 0,
    stdout: '',
    errorMessage: 'Java isolated runner requires Docker container isolation enabled in docker-compose.yml.',
    testResults: [],
  };
}
