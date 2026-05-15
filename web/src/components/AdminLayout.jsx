import { NavLink, Outlet } from 'react-router-dom'
import { Tag } from 'lucide-react'

// Admin sub-nav items — add new entries here to extend the Administration section
const adminNav = [
  { to: '/admin/tags', label: 'Tags', icon: Tag, description: 'Govern tag roles, risk scores, and folder taxonomy' },
]

export function AdminLayout() {
  return (
    <div className="space-y-6">
      {/* Section header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Administration</h1>
        <p className="text-sm text-gray-500 mt-1">Platform configuration and governance settings</p>
      </div>

      {/* Horizontal sub-nav */}
      <div className="flex gap-1 border-b border-gray-200">
        {adminNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 text-sm transition-colors ${
                isActive
                  ? 'border-b-2 border-indigo-600 text-indigo-700 font-medium'
                  : 'text-gray-500 hover:text-gray-700'
              }`
            }
          >
            <Icon size={14} />
            {label}
          </NavLink>
        ))}
      </div>

      {/* Page content */}
      <Outlet />
    </div>
  )
}
