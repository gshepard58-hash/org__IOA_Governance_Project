import { NavLink, Outlet } from 'react-router-dom'
import { Shield, Brain, ClipboardList, AlertTriangle, Activity, LayoutDashboard, GitBranch, TrendingUp } from 'lucide-react'
import { cn } from '../lib/utils'

const nav = [
  { to: '/',            label: 'Dashboard',   icon: LayoutDashboard },
  { to: '/governance',  label: 'Governance',  icon: Shield },
  { to: '/inference',   label: 'AI Inference',icon: Brain },
  { to: '/workflows',   label: 'Workflows',   icon: GitBranch },
  { to: '/audit',       label: 'Audit',       icon: ClipboardList },
  { to: '/escalation',  label: 'Escalation',  icon: AlertTriangle },
  { to: '/telemetry',   label: 'Telemetry',   icon: Activity },
  { to: '/roi',         label: 'ROI Intel',   icon: TrendingUp },
]

export function Layout() {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col shrink-0">
        <div className="px-6 py-5 border-b border-gray-200">
          <span className="text-sm font-bold text-indigo-600 tracking-wide uppercase">IOA Governance</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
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
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
