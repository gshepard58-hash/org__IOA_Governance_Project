import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { audit } from '../lib/api'
import { Card, CardHeader, CardContent } from '../components/ui/Card'
import { Table, Th, Td, Tr } from '../components/ui/Table'
import { Badge } from '../components/ui/Badge'
import { Input, Label, Select } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'

const outcomeVariant = { success: 'success', failure: 'danger', partial: 'warning' }

export function Audit() {
  const [filters, setFilters] = useState({ actor_id: '', resource_type: '', event_type: '', outcome: '', limit: '100' })
  const [applied, setApplied] = useState(filters)
  const [selected, setSelected] = useState(null)

  const set = k => e => setFilters(f => ({ ...f, [k]: e.target.value }))
  const activeFilters = Object.fromEntries(Object.entries(applied).filter(([, v]) => v))

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['audit-events', applied],
    queryFn: () => audit.listEvents(activeFilters),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
        <p className="text-sm text-gray-500 mt-1">Compliance event history</p>
      </div>

      <Card>
        <CardHeader>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div><Label>Actor ID</Label><Input value={filters.actor_id} onChange={set('actor_id')} placeholder="Filter by actor" /></div>
            <div><Label>Resource Type</Label><Input value={filters.resource_type} onChange={set('resource_type')} placeholder="e.g. policy" /></div>
            <div><Label>Event Type</Label><Input value={filters.event_type} onChange={set('event_type')} placeholder="e.g. policy.updated" /></div>
            <div>
              <Label>Outcome</Label>
              <Select value={filters.outcome} onChange={set('outcome')}>
                <option value="">All</option>
                <option>success</option><option>failure</option><option>partial</option>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button size="sm" onClick={() => setApplied(filters)}>Apply Filters</Button>
          </div>
        </CardHeader>
        <Table>
          <thead>
            <tr>
              <Th>Event Type</Th><Th>Actor</Th><Th>Resource</Th><Th>Action</Th><Th>Outcome</Th><Th>Time</Th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><Td colSpan={6} className="text-center text-gray-400">Loading…</Td></tr>}
            {events.map(e => (
              <Tr key={`${e.id}-${e.created_at}`} onClick={() => setSelected(e)}>
                <Td className="font-mono text-xs">{e.event_type}</Td>
                <Td className="text-xs">{e.actor_type}/{e.actor_id}</Td>
                <Td className="text-xs">{e.resource_type}/{e.resource_id}</Td>
                <Td className="text-xs">{e.action}</Td>
                <Td><Badge variant={outcomeVariant[e.outcome]}>{e.outcome}</Badge></Td>
                <Td className="text-xs text-gray-400">{new Date(e.created_at).toLocaleString()}</Td>
              </Tr>
            ))}
            {!isLoading && events.length === 0 && <tr><Td colSpan={6} className="text-center text-gray-400">No events</Td></tr>}
          </tbody>
        </Table>
      </Card>

      {selected && (
        <Modal title="Audit Event" onClose={() => setSelected(null)}>
          <dl className="space-y-3 text-sm">
            {Object.entries(selected).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-medium text-gray-500 uppercase">{k}</dt>
                <dd className="mt-0.5 text-gray-800 font-mono text-xs break-all">
                  {typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v)}
                </dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </div>
  )
}
