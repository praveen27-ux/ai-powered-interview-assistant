import React, { createContext, useCallback, useContext, useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, Loader2, X } from 'lucide-react';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-violet-600 text-white hover:bg-violet-500 active:bg-violet-700 border border-violet-500/40',
    secondary:
      'bg-white dark:bg-[#141822] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1] hover:bg-slate-50 dark:hover:bg-[#1A202D] hover:border-slate-300 dark:hover:border-white/[0.16]',
    outline:
      'bg-transparent text-violet-700 dark:text-violet-300 border border-violet-300 dark:border-violet-500/40 hover:bg-violet-50 dark:hover:bg-violet-500/10',
    ghost:
      'bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-transparent',
    danger:
      'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700 border border-rose-500/40',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs font-medium rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm font-medium rounded-lg gap-2',
    lg: 'px-5 py-2.5 text-sm font-semibold rounded-lg gap-2',
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function Surface({
  className,
  glass = false,
  children,
}: {
  className?: string;
  glass?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        glass
          ? 'bg-white dark:bg-[#0E1118] border border-slate-200 dark:border-white/[0.09] rounded-xl'
          : 'bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] rounded-xl',
        className
      )}
    >
      {children}
    </div>
  );
}

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span className="w-7 h-7 rounded-lg bg-violet-600 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M5 7l7 10 7-10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 7v10" strokeLinecap="round" strokeOpacity="0.55" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
          InterviewX<span className="text-violet-600 dark:text-violet-400">.ai</span>
        </span>
      )}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-white/[0.07]">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0 flex-wrap">{action}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  meta,
  accent,
  icon,
}: {
  label: string;
  value: string | number;
  meta?: string;
  accent?: 'violet' | 'cyan' | 'emerald' | 'amber' | 'blue' | 'default';
  icon?: React.ReactNode;
}) {
  const accentColor =
    accent === 'violet'
      ? 'text-slate-900 dark:text-white'
      : accent === 'blue'
        ? 'text-slate-900 dark:text-white'
        : accent === 'cyan'
          ? 'text-cyan-700 dark:text-cyan-300'
          : accent === 'emerald'
            ? 'text-emerald-700 dark:text-emerald-400'
            : accent === 'amber'
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-slate-900 dark:text-white';

  const iconColor =
    accent === 'violet'
      ? 'text-violet-600 dark:text-violet-400'
      : accent === 'blue'
        ? 'text-blue-600 dark:text-blue-400'
        : accent === 'cyan'
          ? 'text-cyan-600 dark:text-cyan-400'
          : accent === 'emerald'
            ? 'text-emerald-600 dark:text-emerald-400'
            : accent === 'amber'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="p-5 bg-white dark:bg-[#0E1118] border border-slate-200/90 dark:border-white/[0.08] rounded-xl">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
        {icon && <div className={cn('shrink-0', iconColor)}>{icon}</div>}
      </div>
      <div className={cn('mt-3 text-2xl sm:text-[28px] font-semibold font-mono tabular-nums tracking-tight leading-none', accentColor)}>
        {value}
      </div>
      {meta && <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-500 leading-snug">{meta}</div>}
    </div>
  );
}

export function Input({
  label,
  error,
  className,
  type,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <div className="relative">
        <input
          type={resolvedType}
          className={cn(
            'w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#090B10] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500 transition-colors',
            isPassword && 'pr-10',
            className
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      {error && <span className="block text-xs text-rose-600 dark:text-rose-400">{error}</span>}
    </label>
  );
}

export function Textarea({
  label,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <textarea
        className={cn(
          'w-full px-3 py-2.5 text-sm rounded-lg bg-white dark:bg-[#090B10] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500 transition-colors',
          className
        )}
        {...props}
      />
    </label>
  );
}

export function Select({
  label,
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}
      <select
        className={cn(
          'w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#090B10] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/35 focus:border-violet-500 transition-colors',
          className
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-sm text-rose-800 dark:text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer" aria-label="Dismiss error">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-sm text-emerald-800 dark:text-emerald-200">
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-200 cursor-pointer" aria-label="Dismiss notice">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading workspace data...' }: { label?: string }) {
  return (
    <div className="space-y-5 py-4" role="status" aria-label={label}>
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[106px] rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/80 dark:border-white/[0.06] p-5 space-y-3 animate-pulse"
          >
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/[0.07]" />
            <div className="h-7 w-16 rounded bg-slate-200 dark:bg-white/[0.09]" />
            <div className="h-2.5 w-32 rounded bg-slate-100 dark:bg-white/[0.05]" />
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-64 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/80 dark:border-white/[0.06] animate-pulse" />
        <div className="lg:col-span-5 h-64 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200/80 dark:border-white/[0.06] animate-pulse" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center border border-dashed border-slate-300 dark:border-white/[0.1] bg-slate-50/60 dark:bg-white/[0.015] rounded-xl">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white dark:bg-[#0E1118] border border-slate-200 dark:border-white/[0.1] rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-white/[0.07]">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button type="button" variant={variant} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastContextValue {
  pushToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismiss = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-lg border shadow-xl text-xs font-medium',
              t.tone === 'success'
                ? 'bg-white dark:bg-[#111622] border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                : t.tone === 'error'
                  ? 'bg-white dark:bg-[#111622] border-rose-300 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
                  : 'bg-white dark:bg-[#111622] border-slate-200 dark:border-white/[0.12] text-slate-900 dark:text-slate-100'
            )}
          >
            <div className="flex items-start gap-2">
              {t.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : t.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-violet-600 dark:text-cyan-400 shrink-0 mt-0.5" />
              )}
              <span className="leading-snug">{t.message}</span>
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
