import { useQuery } from '@tanstack/react-query'
import { Shield, Brain, ClipboardList, AlertTriangle } from 'lucide-react'
import { Card, CardContent } from '../components/ui/Card'
import { governance, escalation, audit, inference } from '../lib/api'

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-5">
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon size={20} className="text-white" />
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-semibold text-gray-900">{value ?? '—'}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const policies   = useQuery({ queryKey: ['policies'],          queryFn: () => governance.listPolicies() })
  const active     = useQuery({ queryKey: ['policies','active'], queryFn: () => governance.listPolicies('active') })
  const incidents  = useQuery({ queryKey: ['incidents','open'],  queryFn: () => escalation.listIncidents({ status: 'open' }) })
  const models     = useQuery({ queryKey: ['models','active'],   queryFn: () => inference.listModels('active') })

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">IOA Governance Platform overview</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Shield}        label="Total Policies"   value={policies.data?.length}  color="bg-indigo-500" />
        <StatCard icon={Shield}        label="Active Policies"  value={active.data?.length}    color="bg-green-500" />
        <StatCard icon={AlertTriangle} label="Open Incidents"   value={incidents.data?.length} color="bg-red-500" />
        <StatCard icon={Brain}         label="Active Models"    value={models.data?.length}    color="bg-purple-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="px-6 py-4 border-b border-gray-200 flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-500" />
            <h2 className="text-sm font-semibold text-gray-900">Open Incidents</h2>
          </div>
          <CardContent className="p-0">
            {incidents.data?.length === 0 && (
              <p className="px-6 py-4 text-sm text-gray-400">No open incidents</p>
            )}
            {incidents.data?.map(inc => (
              <div key={inc.id} className="px-6 py-3 border-b border-gray-100 last:border-0">
                <p className="text-sm font-medium text-gray-800">{inc.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">{inc.severity} · {new Date(inc.triggered_at).toLocaleString()}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <div className="px-6 py-4 border-b border-gray-200 flex items-center gap-2">
            <Shield size={16} className="text-indigo-500" />
            <h2 className="text-sm font-semibold text-gray-900">Recent Policies</h2>
          </div>
          <CardContent className="p-0">
            {policies.data?.slice(0, 5).map(p => (
              <div key={p.id} className="px-6 py-3 border-b border-gray-100 last:border-0">
                <p className="text-sm font-medium text-gray-800">{p.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">{p.status} · v{p.version}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
