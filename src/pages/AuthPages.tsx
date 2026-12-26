import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Moon, Shield, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../lib/api';
import { BrandMark, Button, ErrorBanner, Input, Select, SuccessBanner, Surface } from '../components/ui';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#090B10] flex flex-col">
      <header className="h-16 px-6 lg:px-10 flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.06]">
        <Link to="/">
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 surface-grid-bg">
        <div className="max-w-md w-full mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
          </div>
          <Surface className="p-6 sm:p-8">
            {children}
          </Surface>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, loginDemo, claimAdmin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'CANDIDATE' | 'RECRUITER' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [adminClaimAvailable, setAdminClaimAvailable] = useState(false);
  const [showAdminClaim, setShowAdminClaim] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    apiRequest<{ adminClaimAvailable: boolean }>('/api/v1/auth/status', { skipAuth: true })
      .then((res) => setAdminClaimAvailable(res.adminClaimAvailable))
      .catch(() => setAdminClaimAvailable(false));
  }, []);

  const routeForRole = (role: string) =>
    role === 'ADMIN' ? '/admin' : role === 'RECRUITER' ? '/recruiter' : '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: 'CANDIDATE' | 'RECRUITER') => {
    setError(null);
    setDemoLoading(role);
    try {
      const user = await loginDemo(role);
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await claimAdmin({
        email: adminEmail,
        fullName: adminName,
        password: adminPassword,
      });
      navigate(routeForRole(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to access your Interview DNA, adaptive sessions, or recruiter console."
    >
      <div className="space-y-6">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {!showAdminClaim ? (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-violet-600 dark:text-cyan-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" loading={loading} size="lg" className="w-full">
                Sign In
              </Button>
            </form>

            <div className="pt-5 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Instant Demo Accounts (Sample Data)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={demoLoading === 'CANDIDATE'}
                  onClick={() => handleDemo('CANDIDATE')}
                >
                  Demo Candidate
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={demoLoading === 'RECRUITER'}
                  onClick={() => handleDemo('RECRUITER')}
                >
                  Demo Recruiter
                </Button>
              </div>
            </div>

            {adminClaimAvailable && (
              <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setShowAdminClaim(true)}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 hover:bg-cyan-100 dark:hover:bg-cyan-500/15 transition-colors cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>First-Run Setup: Claim Administrator Account</span>
                </button>
              </div>
            )}

            <p className="text-center text-xs text-slate-600 dark:text-slate-400">
              New to InterviewX.ai?{' '}
              <Link to="/register" className="font-medium text-violet-600 dark:text-cyan-400 hover:underline">
                Get started free
              </Link>
            </p>
          </>
        ) : (
          <form onSubmit={handleClaimAdmin} className="space-y-4">
            <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Initialize the primary Administrator account for this instance. Once claimed, this setup route locks permanently.
            </div>
            <Input
              label="Administrator Name"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Platform Admin"
            />
            <Input
              label="Administrator Email"
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@organization.com"
            />
            <Input
              label="Strong Password (min 10 characters)"
              type="password"
              required
              minLength={10}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Choose a strong password"
            />
            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" loading={loading} className="flex-1">
                Claim Admin Access
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowAdminClaim(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'RECRUITER'>('CANDIDATE');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const user = await register({ fullName, email, password, role });
      navigate(user.role === 'RECRUITER' ? '/recruiter' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Build your verified Interview DNA or run evidence-based engineering hiring."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <Input
          label="Full Name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Priya Sharma"
        />
        <Input
          label="Email Address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="priya@example.com"
        />
        <Select
          label="Account Role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'CANDIDATE' | 'RECRUITER')}
        >
          <option value="CANDIDATE">Candidate (Student / Developer / Engineer)</option>
          <option value="RECRUITER">Recruiter (Hiring &amp; Assessment Review)</option>
        </Select>
        <Input
          label="Password (min 8 characters)"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Create a secure password"
        />
        <Button type="submit" loading={loading} size="lg" className="w-full">
          Create Free Account
        </Button>
        <p className="text-center text-xs text-slate-600 dark:text-slate-400 pt-2">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-violet-600 dark:text-cyan-400 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: { email },
        skipAuth: true,
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your account email to generate a time-limited reset token."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {message && <SuccessBanner message={message} />}
        <Input
          label="Email Address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
        />
        <Button type="submit" loading={loading} size="lg" className="w-full">
          Request Password Reset
        </Button>
        <p className="text-center text-xs text-slate-600 dark:text-slate-400 pt-2">
          <Link to="/login" className="font-semibold text-violet-600 dark:text-cyan-400 hover:underline">
            Return to Sign In
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
