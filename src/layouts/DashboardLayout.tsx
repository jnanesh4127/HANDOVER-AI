import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CheckSquare,
  FilePlus2,
  FolderKanban,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useWorkspace } from '../contexts/WorkspaceContext.tsx';
import type { UserRole } from '../types/handover.ts';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/handovers', label: 'My Handovers', icon: FolderKanban },
  { to: '/app/create', label: 'Create Handover', icon: FilePlus2 },
  { to: '/app/knowledge', label: 'Knowledge Center', icon: BookOpen },
  { to: '/app/tasks', label: 'Task Management', icon: CheckSquare },
  { to: '/app/gaps', label: 'AI Intelligence', icon: Sparkles },
  { to: '/app/dependencies', label: 'Dependency Map', icon: GitBranch },
  { to: '/app/readiness', label: 'Successor Readiness', icon: GraduationCap },
  { to: '/app/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/app/approvals', label: 'Approval Center', icon: ShieldCheck },
  { to: '/app/archive', label: 'Knowledge Archive', icon: Archive },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout() {
  const { profile, isDemoMode, logout, updateRole } = useAuth();
  const {
    organizations,
    handovers,
    tasks,
    documents,
    notifications,
    selectedOrgId,
    setSelectedOrgId,
    setSelectedHandoverId,
    searchQuery,
    setSearchQuery,
    markNotificationRead,
  } = useWorkspace();

  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return {
      handovers: handovers.filter((h) => h.title.toLowerCase().includes(q) || h.department.toLowerCase().includes(q)).slice(0, 4),
      tasks: tasks.filter((t) => t.title.toLowerCase().includes(q)).slice(0, 4),
      documents: documents.filter((d) => d.fileName.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [documents, handovers, searchQuery, tasks]);

  const initials = useMemo(() => {
    const name = profile?.name || 'NP';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  }, [profile?.name]);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#111827] text-slate-300 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <Link to="/" className="text-lg font-bold tracking-tight text-white">
          Handover <span className="text-[#6366F1]">AI</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#4338CA] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-800/80 text-xs">
        {isDemoMode ? (
          <div className="rounded-lg bg-slate-800/70 p-3 space-y-2">
            <div className="font-medium text-slate-200">Interactive Demo Mode</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Changes save to LocalStorage. Sign in with Google for Cloud Firestore sync.
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() => navigate('/auth')}
            >
              Sign In with Google
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative max-w-md w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search handovers, tasks, documents..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50/60 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#4338CA]"
              />
              {searchResults && (
                <div className="absolute left-0 right-0 top-11 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40 max-h-80 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>Search results</span>
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="hover:text-[#111827] cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  {searchResults.handovers.length === 0 &&
                  searchResults.tasks.length === 0 &&
                  searchResults.documents.length === 0 ? (
                    <p className="text-xs text-[#64748B] py-2">No matching records found.</p>
                  ) : (
                    <>
                      {searchResults.handovers.map((h) => (
                        <button
                          key={h.handoverId}
                          type="button"
                          onClick={() => {
                            setSelectedHandoverId(h.handoverId);
                            setSearchQuery('');
                            navigate('/app/handovers');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-[#111827] truncate">{h.title}</span>
                          <span className="text-[#4338CA] shrink-0 ml-2">Handover</span>
                        </button>
                      ))}
                      {searchResults.tasks.map((t) => (
                        <button
                          key={t.taskId}
                          type="button"
                          onClick={() => {
                            setSelectedHandoverId(t.handoverId);
                            setSearchQuery('');
                            navigate('/app/tasks');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-[#111827] truncate">{t.title}</span>
                          <span className="text-[#64748B] shrink-0 ml-2">Task</span>
                        </button>
                      ))}
                      {searchResults.documents.map((d) => (
                        <button
                          key={d.documentId}
                          type="button"
                          onClick={() => {
                            setSelectedHandoverId(d.handoverId);
                            setSearchQuery('');
                            navigate('/app/knowledge');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span className="font-medium text-[#111827] truncate">{d.fileName}</span>
                          <span className="text-[#64748B] shrink-0 ml-2">Document</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Select organization"
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="hidden sm:block h-9 rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 text-xs font-medium text-[#4338CA] focus:outline-none max-w-[220px] truncate cursor-pointer"
            >
              <option value="all">All Organizations ({organizations.length})</option>
              {organizations.map((org) => (
                <option key={org.organizationId} value={org.organizationId}>
                  {org.name}
                </option>
              ))}
            </select>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-[#111827] flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#64748B]" />
                <span className="tabular-nums hidden md:inline">
                  {unreadCount} notification{unreadCount === 1 ? '' : 's'}
                </span>
                {unreadCount > 0 && (
                  <span className="md:hidden tabular-nums text-[#4338CA] font-semibold">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-[#111827]">Smart Notifications</span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">{unreadCount} unread</span>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#64748B] py-4 text-center">No active alerts.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.notificationId}
                          type="button"
                          onClick={async () => {
                            await markNotificationRead(n.notificationId);
                            if (n.handoverId) setSelectedHandoverId(n.handoverId);
                            setNotifOpen(false);
                            if (n.type === 'gap') navigate('/app/gaps');
                            else if (n.type === 'deadline' || n.type === 'task') navigate('/app/tasks');
                            else if (n.type === 'approval') navigate('/app/approvals');
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                            n.read ? 'bg-white border-slate-100' : 'bg-indigo-50/40 border-indigo-100'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#111827]">{n.title}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile & Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="w-9 h-9 rounded-full bg-[#4338CA] text-white text-xs font-semibold flex items-center justify-center cursor-pointer"
                title={profile?.name || 'Profile'}
              >
                {initials}
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-11 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-40 space-y-3">
                  <div className="border-b border-slate-100 pb-2">
                    <div className="text-sm font-semibold text-[#111827] truncate">{profile?.name}</div>
                    <div className="text-xs text-[#64748B] truncate">{profile?.email}</div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                      Active View Role
                    </label>
                    <select
                      value={profile?.role || 'Successor'}
                      onChange={(e) => updateRole(e.target.value as UserRole)}
                      className="w-full h-8 rounded-lg border border-slate-200 px-2 text-xs text-[#111827]"
                    >
                      <option value="Organization Admin">Organization Admin</option>
                      <option value="Manager">Manager</option>
                      <option value="Outgoing Member">Outgoing Member</option>
                      <option value="Successor">Successor</option>
                      {profile?.role === 'Super Admin' && (
                        <option value="Super Admin">Super Admin</option>
                      )}
                    </select>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/app/settings');
                      }}
                      className="text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
                    >
                      Workspace Settings
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        navigate('/');
                      }}
                      className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-5 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
