import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Shield, Brain, ClipboardList, AlertTriangle, Activity,
  LayoutDashboard, GitBranch, TrendingUp, Settings, Tag,
  ChevronDown, ChevronRight, Menu, X,
} from 'lucide-react'
import { cn } from '../lib/utils'

const nav = [
  { to: '/',            label: 'Dashboard',    icon: LayoutDashboard },
  { to: '/governance',  label: 'Governance',   icon: Shield },
  { to: '/inference',   label: 'AI Inference', icon: Brain },
  { to: '/workflows',   label: 'Workflows',    icon: GitBranch },
  { to: '/audit',       label: 'Audit',        icon: ClipboardList },
  { to: '/escalation',  label: 'Escalation',   icon: AlertTriangle },
  { to: '/telemetry',   label: 'Telemetry',    icon: Activity },
  { to: '/roi',         label: 'ROI Intel',    icon: TrendingUp },
]

// Admin sub-items — add entries here to extend the sidebar Administration section
const adminNav = [
  { to: '/admin/tags', label: 'Tags', icon: Tag },
]

const ADMIN_EXPANDED_KEY = 'ioa:admin-nav-expanded'

function SidebarNav({ onNavClick, isInAdmin, adminExpanded, onToggleAdmin }) {
  return (
    <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
      {nav.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavClick}
          className={({ isActive }) => cn(
            'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
            isActive
              ? 'bg-indigo-50 text-indigo-700 font-medium'
              : 'text-gray-600 hover:bg-gray-100'
          )}
        >
          <Icon size={16} />
          {label}
        </NavLink>
      ))}

      {/* Administration — collapsible, persisted in localStorage */}
      <div className="pt-3 border-t border-gray-100 mt-2">
        <button
          onClick={onToggleAdmin}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
            isInAdmin
              ? 'bg-indigo-50 text-indigo-700 font-medium'
              : 'text-gray-600 hover:bg-gray-100'
          )}
        >
          <Settings size={16} />
          <span className="flex-1 text-left">Administration</span>
          {adminExpanded
            ? <ChevronDown size={13} className="text-gray-400" />
            : <ChevronRight size={13} className="text-gray-400" />}
        </button>
        {adminExpanded && (
          <div className="mt-0.5 space-y-0.5">
            {adminNav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onNavClick}
                className={({ isActive }) => cn(
                  'flex items-center gap-2 pl-9 pr-3 py-1.5 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-medium'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                )}
              >
                <Icon size={13} />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </div>
    </nav>
  )
}

export function Layout() {
  const location  = useLocation()
  const isInAdmin = location.pathname.startsWith('/admin')

  const [drawerOpen,    setDrawerOpen]    = useState(false)
  const [adminExpanded, setAdminExpanded] = useState(
    () => isInAdmin || localStorage.getItem(ADMIN_EXPANDED_KEY) === 'true'
  )

  function toggleAdmin() {
    setAdminExpanded(v => {
      const next = !v
      localStorage.setItem(ADMIN_EXPANDED_KEY, String(next))
      return next
    })
  }

  const sharedNavProps = {
    isInAdmin,
    adminExpanded,
    onToggleAdmin: toggleAdmin,
  }

  return (
    <div className="flex h-screen bg-gray-50">

      {/* ── Desktop sidebar (md+) ── */}
      <aside className="hidden md:flex w-56 bg-white border-r border-gray-200 flex-col shrink-0">
        <div className="px-6 py-5 border-b border-gray-200">
          <span className="text-sm font-bold text-indigo-600 tracking-wide uppercase">IOA Governance</span>
        </div>
        <SidebarNav onNavClick={() => {}} {...sharedNavProps} />
      </aside>

      {/* ── Mobile drawer backdrop ── */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Mobile drawer ── */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col transition-transform duration-200 ease-in-out md:hidden',
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Navigation"
      >
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <span className="text-sm font-bold text-indigo-600 tracking-wide uppercase">IOA Governance</span>
          <button
            onClick={() => setDrawerOpen(false)}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <SidebarNav onNavClick={() => setDrawerOpen(false)} {...sharedNavProps} />
      </aside>

      {/* ── Main column ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Mobile top bar */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shrink-0">
          <button
            onClick={() => setDrawerOpen(true)}
            className="p-1 text-gray-500 hover:text-gray-700 transition-colors"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="text-sm font-bold text-indigo-600 tracking-wide uppercase">IOA Governance</span>
        </div>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
