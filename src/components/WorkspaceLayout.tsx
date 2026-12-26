import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Database,
  Dna,
  FileBarChart2,
  FileSearch,
  GraduationCap,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Moon,
  Network,
  Play,
  ScrollText,
  Search,
  Settings,
  Shield,
  Sliders,
  Sun,
  User,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest } from '../lib/api';
import { BrandMark, cn } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string;
  keywords?: string;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const CANDIDATE_NAV: NavGroup[] = [
  {
    heading: 'Main',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, keywords: 'home dashboard summary' },
      { to: '/interview/setup', label: 'Start Interview', icon: Play, matchPrefix: '/interview/', keywords: 'new launch mock ai session' },
      { to: '/reports', label: 'My Interviews', icon: FileBarChart2, matchPrefix: '/reports', keywords: 'reports evaluations results' },
      { to: '/coding', label: 'Coding Assessments', icon: Code2, keywords: 'sandbox javascript python sql ide' },
      { to: '/dna', label: 'Performance Analytics', icon: Dna, keywords: 'interview dna skills chart score' },
      { to: '/interviews', label: 'Interview History', icon: History, keywords: 'past sessions records' },
    ],
  },
  {
    heading: 'Tools',
    items: [
      { to: '/resume/report', label: 'Resume Analyzer', icon: FileSearch, matchPrefix: '/resume', keywords: 'upload pdf docx resume' },
      { to: '/voice-interview', label: 'Voice Studio', icon: Mic, keywords: 'english telugu audio speech' },
      { to: '/system-design', label: 'System Design', icon: Workflow, keywords: 'architecture diagram' },
      { to: '/learning', label: 'Learning Coach', icon: GraduationCap, keywords: 'roadmap tasks quiz' },
      { to: '/jobs', label: 'Job Matching', icon: Briefcase, keywords: 'match coverage roles' },
      { to: '/skill-graph', label: 'Skill Graph', icon: Network, keywords: 'graphrag prerequisites' },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User, keywords: 'bio target role experience' },
      { to: '/settings', label: 'Settings', icon: Settings, matchPrefix: '/privacy', keywords: 'privacy consent theme export' },
    ],
  },
];

const RECRUITER_NAV: NavGroup[] = [
  {
    heading: 'Recruiter',
    items: [
      { to: '/recruiter', label: 'Overview', icon: LayoutDashboard, keywords: 'hiring dashboard' },
      { to: '/recruiter/jobs', label: 'Jobs & Rubrics', icon: Briefcase, keywords: 'roles requirements' },
      { to: '/recruiter/candidates', label: 'Candidates', icon: Users, keywords: 'compare dna' },
      { to: '/recruiter/schedule', label: 'Scheduling', icon: CalendarClock, keywords: 'invite templates' },
      { to: '/recruiter/reviews', label: 'Calibrations', icon: CheckSquare, keywords: 'override review' },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell, keywords: 'alerts updates' },
      { to: '/settings', label: 'Settings', icon: Settings, keywords: 'privacy preferences' },
    ],
  },
];

const ADMIN_NAV: NavGroup[] = [
  {
    heading: 'Governance',
    items: [
      { to: '/admin', label: 'Overview', icon: LayoutDashboard, keywords: 'users rbac' },
      { to: '/admin/questions', label: 'Question Bank', icon: HelpCircle, keywords: 'prompts rubric' },
      { to: '/admin/knowledge', label: 'Knowledge Base', icon: BookOpen, keywords: 'rag chunks' },
      { to: '/admin/models', label: 'Models & Prompts', icon: Cpu, keywords: 'gemini ollama' },
      { to: '/admin/evaluation', label: 'Rubric Weights', icon: Sliders, keywords: 'dna weights' },
      { to: '/admin/analytics', label: 'Monitoring', icon: BarChart3, keywords: 'latency metrics' },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText, keywords: 'security trail' },
      { to: '/admin/privacy', label: 'Privacy', icon: Shield, keywords: 'consent erasure' },
    ],
  },
  {
    heading: 'Portals',
    items: [
      { to: '/recruiter', label: 'Recruiter Portal', icon: Users, keywords: 'hiring' },
      { to: '/dashboard', label: 'Candidate View', icon: Activity, keywords: 'overview' },
      { to: '/skill-graph', label: 'Skill Graph', icon: Database, keywords: 'graphrag' },
    ],
  },
];

const BREADCRUMB_MAP: Record<string, string> = {
  '/dashboard': 'Overview',
  '/profile': 'Profile',
  '/resume/upload': 'Resume Analyzer / Upload',
  '/resume/report': 'Resume Analyzer',
  '/interview/setup': 'Start Interview',
  '/voice-interview': 'Voice Studio',
  '/coding': 'Coding Assessments',
  '/system-design': 'System Design',
  '/dna': 'Performance Analytics',
  '/skill-graph': 'Skill Graph',
  '/interviews': 'Interview History',
  '/reports': 'My Interviews & Reports',
  '/learning': 'Learning Coach',
  '/jobs': 'Job Matching',
  '/notifications': 'Notifications',
  '/settings': 'Settings & Privacy',
  '/privacy': 'Privacy & Consent',
  '/recruiter': 'Recruiter / Overview',
  '/recruiter/jobs': 'Recruiter / Jobs & Rubrics',
  '/recruiter/candidates': 'Recruiter / Candidates',
  '/recruiter/schedule': 'Recruiter / Scheduling',
  '/recruiter/reviews': 'Recruiter / Calibrations',
  '/admin': 'Admin / Overview',
  '/admin/questions': 'Admin / Question Bank',
  '/admin/knowledge': 'Admin / Knowledge Base',
  '/admin/models': 'Admin / Models & Prompts',
  '/admin/evaluation': 'Admin / Rubric Weights',
  '/admin/analytics': 'Admin / Monitoring',
  '/admin/audit-logs': 'Admin / Audit Logs',
  '/admin/privacy': 'Admin / Privacy',
};

export function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const navGroups =
    user?.role === 'ADMIN'
      ? ADMIN_NAV
      : user?.role === 'RECRUITER'
        ? RECRUITER_NAV
        : CANDIDATE_NAV;

  const searchableItems = useMemo(() => {
    const flat = navGroups.flatMap((g) => g.items);
    if (user?.role === 'CANDIDATE') {
      return [
        ...flat,
        { to: '/resume/upload', label: 'Upload Resume', icon: FileSearch, keywords: 'pdf docx upload' },
        { to: '/notifications', label: 'Notifications', icon: Bell, keywords: 'alerts updates' },
      ];
    }
    return flat;
  }, [navGroups, user?.role]);

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 6);
    return searchableItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.to.toLowerCase().includes(q) ||
          (item.keywords && item.keywords.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [searchQuery, searchableItems]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ notifications: Array<{ is_read: number }> }>('/api/v1/notifications')
      .then((res) => {
        if (!cancelled) {
          setUnreadCount(res.notifications.filter((n) => n.is_read === 0).length);
        }
      })
      .catch(() => {
        if (!cancelled) setUnreadCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isImmersiveInterview =
    /^\/interview\/\d+$/.test(location.pathname) || location.pathname === '/coding';

  const breadcrumb =
    BREADCRUMB_MAP[location.pathname] ||
    (location.pathname.startsWith('/interview/')
      ? 'Interview Session'
      : location.pathname.startsWith('/reports/')
        ? 'Interview Report'
        : 'Workspace');

  const avatarSrc =
    user?.role === 'RECRUITER'
      ? '/src/assets/images/avatar_recruiter_demo_1795881957187.jpg'
      : '/src/assets/images/avatar_candidate_demo_1795881953146.jpg';

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const renderSidebar = (isCompact: boolean) => (
    <div className="flex flex-col h-full select-none">
      <div
        className={cn(
          'h-14 flex items-center border-b border-slate-200/80 dark:border-white/[0.06] shrink-0',
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          to={user?.role === 'ADMIN' ? '/admin' : user?.role === 'RECRUITER' ? '/recruiter' : '/dashboard'}
          className="flex items-center"
          title="InterviewX.ai"
        >
          <BrandMark compact={isCompact} />
        </Link>

        {!isCompact && (
          <button
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isCompact && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-200/70 dark:border-white/[0.05]">
          <button
            onClick={() => setCollapsed(false)}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.heading}>
            {!isCompact && (
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.heading}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  location.pathname === item.to ||
                  Boolean(item.matchPrefix && location.pathname.startsWith(item.matchPrefix));
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={isCompact ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center rounded-lg text-[13px] transition-colors whitespace-nowrap',
                      isCompact ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-1.5',
                      active
                        ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0',
                        active ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'
                      )}
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-2.5 border-t border-slate-200/80 dark:border-white/[0.06] shrink-0">
        {isCompact ? (
          <div className="flex flex-col items-center gap-2">
            <Link to="/profile" title={user?.fullName || 'Profile'}>
              <img
                src={avatarSrc}
                alt={user?.fullName || 'User'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-white/[0.1] shrink-0"
              />
            </Link>
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-500 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-100/80 dark:hover:bg-white/[0.04] transition-colors">
            <Link to="/profile" className="shrink-0">
              <img
                src={avatarSrc}
                alt={user?.fullName || 'User'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-white/[0.1] bg-slate-200 dark:bg-slate-800"
              />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {user?.fullName}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {user?.role === 'ADMIN' ? 'Admin' : user?.role === 'RECRUITER' ? 'Recruiter' : 'Candidate'}
                {user?.isDemo ? ' · Demo' : ''}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] dark:bg-[#090B10] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'no-print hidden lg:flex lg:flex-col shrink-0 bg-white dark:bg-[#0B0D13] border-r border-slate-200/80 dark:border-white/[0.06] sticky top-0 h-screen transition-[width] duration-150',
          collapsed ? 'w-[64px]' : 'w-[244px]'
        )}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-white dark:bg-[#0B0D13] border-r border-slate-200 dark:border-white/[0.08] h-full z-10 shadow-2xl">
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-14 px-4 sm:px-7 flex items-center justify-between gap-4 bg-white/90 dark:bg-[#090B10]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.06] sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300 truncate">
              {breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Search */}
            <div ref={searchRef} className="relative hidden sm:block w-52 md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredSearchItems.length > 0) {
                    navigate(filteredSearchItems[0].to);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Jump to..."
                aria-label="Search workspace"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-100/80 dark:bg-[#0E1118] border border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-violet-500/35"
              />
              {searchOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 p-1 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50">
                  {filteredSearchItems.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-500">No matching pages</div>
                  ) : (
                    filteredSearchItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.to}
                          type="button"
                          onClick={() => {
                            navigate(item.to);
                            setSearchOpen(false);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <Link
              to="/notifications"
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-violet-600 text-white font-mono tabular-nums text-[9px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label="Toggle color theme"
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div ref={profileRef} className="relative pl-1">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 p-1 pr-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-expanded={profileMenuOpen}
                aria-label="Account menu"
              >
                <img
                  src={avatarSrc}
                  alt={user?.fullName || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-white/[0.1]"
                />
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-52 p-1 rounded-xl bg-white dark:bg-[#0E1118] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50 text-xs">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-white/[0.06]">
                    <div className="font-medium text-slate-900 dark:text-white truncate">{user?.fullName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                  </div>
                  <div className="py-1 space-y-0.5">
                    {user?.role === 'CANDIDATE' && (
                      <Link
                        to="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                      >
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>Profile</span>
                      </Link>
                    )}
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      <span>Settings</span>
                    </Link>
                  </div>
                  <div className="pt-1 border-t border-slate-100 dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          className={cn(
            'flex-1 w-full mx-auto',
            isImmersiveInterview ? 'p-3 sm:p-5 max-w-[1600px]' : 'p-4 sm:p-7 max-w-[1320px]'
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
