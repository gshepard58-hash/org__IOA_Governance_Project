import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { telemetry } from '../lib/api'
import { Card, CardHeader, CardContent } from '../components/ui/Card'
import { Table, Th, Td, Tr } from '../components/ui/Table'
import { Input, Label, Select } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'

const COLORS = ['#6366f1','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4']

function SummaryCards({ data }) {
  if (!data?.length) return <p className="text-sm text-gray-400">No summary data available</p>
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
      {data.map((row, i) => (
        <Card key={i}>
          <CardContent className="py-4">
            <p className="text-xs text-gray-500 uppercase tracking-wide">{row.service_name} · {row.metric_name}</p>
            <div className="flex gap-4 mt-2">
              <div><p className="text-xs text-gray-400">avg</p><p className="text-lg font-semibold text-gray-800">{row.avg}</p></div>
              <div><p className="text-xs text-gray-400">min</p><p className="text-lg font-semibold text-green-600">{row.min}</p></div>
              <div><p className="text-xs text-gray-400">max</p><p className="text-lg font-semibold text-red-500">{row.max}</p></div>
            </div>
            <p className="text-xs text-gray-400 mt-1">{row.samples} samples</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function MetricsChart({ data }) {
  if (!data?.length) return null

  // Group by metric_name, series per service
  const metricNames = [...new Set(data.map(d => d.metric_name))]

  return (
    <div className="space-y-6">
      {metricNames.map(metric => {
        const points = data
          .filter(d => d.metric_name === metric)
          .map(d => ({ time: new Date(d.time).toLocaleTimeString(), value: d.value, service: d.service_name }))

        const services = [...new Set(points.map(p => p.service))]

        // pivot: [{time, [service]: value}]
        const pivoted = Object.values(
          points.reduce((acc, p) => {
            if (!acc[p.time]) acc[p.time] = { time: p.time }
            acc[p.time][p.service] = p.value
            return acc
          }, {})
        )

        return (
          <Card key={metric}>
            <CardHeader><p className="text-sm font-medium text-gray-700">{metric}</p></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={pivoted}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  {services.map((svc, i) => (
                    <Line key={svc} type="monotone" dataKey={svc} stroke={COLORS[i % COLORS.length]} dot={false} strokeWidth={2} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export function Telemetry() {
  const [tab, setTab] = useState('summary')
  const [filters, setFilters] = useState({ service_name: '', metric_name: '', limit: '200' })
  const [applied, setApplied] = useState(filters)
  const set = k => e => setFilters(f => ({ ...f, [k]: e.target.value }))

  const activeFilters = Object.fromEntries(Object.entries(applied).filter(([, v]) => v))

  const { data: summary = [] } = useQuery({
    queryKey: ['telemetry-summary'],
    queryFn: () => telemetry.summary(),
    enabled: tab === 'summary',
    refetchInterval: 30_000,
  })

  const { data: metrics = [], isLoading } = useQuery({
    queryKey: ['telemetry-metrics', applied],
    queryFn: () => telemetry.query(activeFilters),
    enabled: tab === 'chart' || tab === 'raw',
    refetchInterval: tab === 'chart' ? 15_000 : false,
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Telemetry</h1>
        <p className="text-sm text-gray-500 mt-1">Service metrics and observability</p>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {['summary','chart','raw'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm capitalize transition-colors ${tab === t ? 'border-b-2 border-indigo-600 text-indigo-700 font-medium' : 'text-gray-500 hover:text-gray-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab !== 'summary' && (
        <Card>
          <CardHeader>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div><Label>Service</Label><Input value={filters.service_name} onChange={set('service_name')} placeholder="e.g. governance-service" /></div>
              <div><Label>Metric</Label><Input value={filters.metric_name} onChange={set('metric_name')} placeholder="e.g. request_count" /></div>
              <div><Label>Limit</Label>
                <Select value={filters.limit} onChange={set('limit')}>
                  {['100','200','500','1000'].map(v => <option key={v}>{v}</option>)}
                </Select>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <Button size="sm" onClick={() => setApplied(filters)}>Apply</Button>
            </div>
          </CardHeader>
        </Card>
      )}

      {tab === 'summary' && <SummaryCards data={summary} />}

      {tab === 'chart' && <MetricsChart data={metrics} />}

      {tab === 'raw' && (
        <Card>
          <Table>
            <thead><tr><Th>Time</Th><Th>Service</Th><Th>Metric</Th><Th>Value</Th><Th>Labels</Th></tr></thead>
            <tbody>
              {isLoading && <tr><Td colSpan={5} className="text-center text-gray-400">Loading…</Td></tr>}
              {metrics.map((m, i) => (
                <Tr key={i}>
                  <Td className="text-xs text-gray-500">{new Date(m.time).toLocaleString()}</Td>
                  <Td>{m.service_name}</Td>
                  <Td className="font-mono text-xs">{m.metric_name}</Td>
                  <Td className="font-semibold">{m.value}</Td>
                  <Td className="font-mono text-xs text-gray-400">{JSON.stringify(m.labels_json)}</Td>
                </Tr>
              ))}
              {!isLoading && metrics.length === 0 && <tr><Td colSpan={5} className="text-center text-gray-400">No data</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  )
}
