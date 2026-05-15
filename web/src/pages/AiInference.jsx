import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { inference } from '../lib/api'
import { Card } from '../components/ui/Card'
import { Table, Th, Td, Tr } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input, Label, Select } from '../components/ui/Input'
import { InfoTip } from '../components/ui/InfoTip'
import { help } from '../lib/helpContent'

const modelStatusVariant   = { inactive: 'default', active: 'success', deprecated: 'danger' }
const requestStatusVariant = { pending: 'warning', completed: 'success', failed: 'danger' }

// ── Register Model ─────────────────────────────────────────────────────────
function RegisterModelModal({ onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ name: '', version: '', endpoint: '' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const register = useMutation({
    mutationFn: inference.registerModel,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['models'] }); onClose() },
  })

  return (
    <Modal title="Register Model" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); register.mutate(form) }} className="space-y-4">
        <div><Label>Model Name *</Label><Input value={form.name} onChange={set('name')} required /></div>
        <div><Label>Version *</Label><Input value={form.version} onChange={set('version')} placeholder="e.g. 1.0.0" required /></div>
        <div><Label>Endpoint</Label><Input value={form.endpoint} onChange={set('endpoint')} placeholder="https://…" /></div>
        {register.error && <p className="text-sm text-red-600">{register.error.message}</p>}
        <Button type="submit" disabled={register.isPending} className="w-full justify-center">
          {register.isPending ? 'Registering…' : 'Register Model'}
        </Button>
      </form>
    </Modal>
  )
}

// ── Submit Inference ───────────────────────────────────────────────────────
function SubmitInferenceModal({ models, onClose, onCreated }) {
  const [form, setForm] = useState({ model_id: models[0]?.id ?? '', input: '{}' })
  const [jsonError, setJsonError] = useState('')

  const submit = useMutation({
    mutationFn: inference.submit,
    onSuccess: result => { onCreated(result); onClose() },
  })

  function handleSubmit(e) {
    e.preventDefault()
    setJsonError('')
    let input
    try { input = JSON.parse(form.input) } catch { setJsonError('Input is not valid JSON'); return }
    submit.mutate({ model_id: form.model_id, input })
  }

  return (
    <Modal title="Submit Inference Request" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label>Active Model *</Label>
          <Select value={form.model_id} onChange={e => setForm(f => ({ ...f, model_id: e.target.value }))} required>
            {models.map(m => <option key={m.id} value={m.id}>{m.name} v{m.version}</option>)}
          </Select>
          {models.length === 0 && <p className="text-xs text-red-600 mt-1">No active models available</p>}
        </div>
        <div>
          <Label>Input JSON *</Label>
          <textarea
            className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={5}
            value={form.input}
            onChange={e => setForm(f => ({ ...f, input: e.target.value }))}
          />
          {jsonError && <p className="text-xs text-red-600">{jsonError}</p>}
        </div>
        {submit.error && <p className="text-sm text-red-600">{submit.error.message}</p>}
        <Button type="submit" disabled={submit.isPending || models.length === 0} className="w-full justify-center">
          {submit.isPending ? 'Submitting…' : 'Submit'}
        </Button>
      </form>
    </Modal>
  )
}

// ── Request Detail + Record Decision ──────────────────────────────────────
function RequestDetail({ requestId, onClose }) {
  const qc = useQueryClient()
  const [showDecisionForm, setShowDecisionForm] = useState(false)
  const [form, setForm] = useState({ outcome: '', confidence: '', policy_id: '' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const { data: req, isLoading } = useQuery({
    queryKey: ['inference-request', requestId],
    queryFn: () => inference.getRequest(requestId),
    refetchInterval: data => data?.status === 'pending' ? 3000 : false,
  })

  const recordDecision = useMutation({
    mutationFn: body => inference.recordDecision(requestId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inference-request', requestId] })
      qc.invalidateQueries({ queryKey: ['requests'] })
      qc.invalidateQueries({ queryKey: ['decisions'] })
      setShowDecisionForm(false)
      setForm({ outcome: '', confidence: '', policy_id: '' })
    },
  })

  return (
    <Modal title="Inference Request" onClose={onClose}>
      {isLoading ? <p className="text-sm text-gray-400">Loading…</p> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-xs text-gray-400">Status</p><Badge variant={requestStatusVariant[req.status]}>{req.status}</Badge></div>
            <div><p className="text-xs text-gray-400">Created</p><p>{new Date(req.created_at).toLocaleString()}</p></div>
            <div className="col-span-2"><p className="text-xs text-gray-400">Input Hash</p><p className="font-mono text-xs truncate">{req.input_hash}</p></div>
          </div>

          {/* Decisions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 uppercase">Decisions ({req.decisions?.length ?? 0})</h3>
              {req.status === 'pending' && (
                <button onClick={() => setShowDecisionForm(v => !v)} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                  <Plus size={12} />{showDecisionForm ? 'Cancel' : 'Record Decision'}
                </button>
              )}
            </div>

            {showDecisionForm && (
              <form onSubmit={e => { e.preventDefault(); recordDecision.mutate({ outcome: form.outcome, confidence: form.confidence ? Number(form.confidence) : undefined, policy_id: form.policy_id || undefined }) }}
                className="p-3 bg-indigo-50 rounded mb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Outcome *</Label><Input value={form.outcome} onChange={set('outcome')} placeholder="allow / deny / review" required /></div>
                  <div><Label>Confidence (0–1)</Label><Input type="number" step="0.01" min="0" max="1" value={form.confidence} onChange={set('confidence')} /></div>
                </div>
                <div><Label>Policy ID (optional)</Label><Input value={form.policy_id} onChange={set('policy_id')} placeholder="UUID" /></div>
                {recordDecision.error && <p className="text-xs text-red-600">{recordDecision.error.message}</p>}
                <Button type="submit" size="sm" disabled={recordDecision.isPending}>{recordDecision.isPending ? 'Saving…' : 'Record'}</Button>
              </form>
            )}

            {req.decisions?.length === 0 && !showDecisionForm && <p className="text-sm text-gray-400">No decisions recorded</p>}
            {req.decisions?.map(d => (
              <div key={d.id} className="p-3 bg-gray-50 rounded mb-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-800">{d.outcome}</p>
                  {d.confidence != null && <span className="text-xs text-gray-400">{(d.confidence * 100).toFixed(1)}% confidence</span>}
                </div>
                {d.policy_id && <p className="text-xs text-gray-400 mt-0.5">policy: {d.policy_id}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────
export function AiInference() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('models')
  const [showRegister, setShowRegister]   = useState(false)
  const [showSubmit, setShowSubmit]       = useState(false)
  const [selectedRequest, setSelectedRequest] = useState(null)

  const { data: models = [], isLoading: modelsLoading } = useQuery({
    queryKey: ['models'], queryFn: () => inference.listModels(),
  })

  const { data: activeModels = [] } = useQuery({
    queryKey: ['models', 'active'], queryFn: () => inference.listModels('active'),
    enabled: showSubmit,
  })

  const { data: requests = [], isLoading: reqLoading } = useQuery({
    queryKey: ['requests'], queryFn: () => inference.listRequests({ limit: 50 }),
    enabled: tab === 'requests',
    refetchInterval: tab === 'requests' ? 5000 : false,
  })

  const { data: decisions = [], isLoading: decisionsLoading } = useQuery({
    queryKey: ['decisions'], queryFn: () => inference.listDecisions({ limit: 50 }),
    enabled: tab === 'decisions',
  })

  const setModelStatus = useMutation({
    mutationFn: ({ id, status }) => inference.setModelStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['models'] }),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            AI Inference
            <InfoTip content={help.inference.pageTitle} side="right" size={15} />
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center">
            Model registry, inference requests, and decisions
            <InfoTip content={help.inference.subtitle} side="bottom" />
          </p>
        </div>
        <div className="flex gap-2">
          {tab === 'requests' && (
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setShowSubmit(true)}><Plus size={16} />Submit Request</Button>
              <InfoTip content={help.inference.submitRequest} side="bottom" />
            </div>
          )}
          {tab === 'models' && (
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowRegister(true)}><Plus size={16} />Register Model</Button>
              <InfoTip content={help.inference.registerModel} side="bottom" />
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {[
          { key: 'models',    label: 'Models',    tip: help.inference.modelsTab },
          { key: 'requests',  label: 'Requests',  tip: help.inference.requestsTab },
          { key: 'decisions', label: 'Decisions', tip: help.inference.decisionsTab },
        ].map(({ key, label, tip }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center px-4 py-2 text-sm capitalize transition-colors ${tab === key ? 'border-b-2 border-indigo-600 text-indigo-700 font-medium' : 'text-gray-500 hover:text-gray-700'}`}>
            {label}
            <InfoTip content={tip} side="bottom" />
          </button>
        ))}
      </div>

      {tab === 'models' && (
        <Card>
          <Table>
            <thead><tr>
              <Th><span className="flex items-center">Name<InfoTip content={help.inference.colName} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Version<InfoTip content={help.inference.colVersion} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Status<InfoTip content={help.inference.modelStatus} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Endpoint<InfoTip content={help.inference.colEndpoint} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Sanctioned<InfoTip content={help.inference.sanctioned} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Actions<InfoTip content={help.inference.colActions} side="bottom" /></span></Th>
            </tr></thead>
            <tbody>
              {modelsLoading && <tr><Td colSpan={5} className="text-center text-gray-400">Loading…</Td></tr>}
              {models.map(m => (
                <Tr key={m.id}>
                  <Td className="font-medium text-gray-900">{m.name}</Td>
                  <Td>{m.version}</Td>
                  <Td><Badge variant={modelStatusVariant[m.status]}>{m.status}</Badge></Td>
                  <Td className="text-xs text-gray-400 truncate max-w-xs">{m.endpoint ?? '—'}</Td>
                  <Td>
                    {m.is_sanctioned === false
                      ? <Badge variant="danger">shadow AI</Badge>
                      : m.is_sanctioned === true
                        ? <Badge variant="success">sanctioned</Badge>
                        : <span className="text-xs text-gray-400">—</span>}
                  </Td>
                  <Td>
                    <div className="flex gap-2">
                      {m.status !== 'active'     && <Button size="sm" variant="secondary" onClick={() => setModelStatus.mutate({ id: m.id, status: 'active' })}>Activate</Button>}
                      {m.status === 'active'     && <Button size="sm" variant="secondary" onClick={() => setModelStatus.mutate({ id: m.id, status: 'deprecated' })}>Deprecate</Button>}
                    </div>
                  </Td>
                </Tr>
              ))}
              {!modelsLoading && models.length === 0 && <tr><Td colSpan={5} className="text-center text-gray-400">No models registered</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}

      {tab === 'requests' && (
        <Card>
          <Table>
            <thead><tr>
              <Th><span className="flex items-center">ID<InfoTip content={help.inference.colId} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Model<InfoTip content={help.inference.colModel} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Status<InfoTip content={help.inference.colStatus} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Created<InfoTip content={help.inference.colCreated} side="bottom" /></span></Th>
            </tr></thead>
            <tbody>
              {reqLoading && <tr><Td colSpan={4} className="text-center text-gray-400">Loading…</Td></tr>}
              {requests.map(r => (
                <Tr key={r.id} onClick={() => setSelectedRequest(r.id)}>
                  <Td className="font-mono text-xs text-gray-500">{r.id.slice(0, 8)}…</Td>
                  <Td className="text-xs text-gray-600">{r.model_id.slice(0, 8)}…</Td>
                  <Td><Badge variant={requestStatusVariant[r.status]}>{r.status}</Badge></Td>
                  <Td className="text-sm text-gray-500">{new Date(r.created_at).toLocaleString()}</Td>
                </Tr>
              ))}
              {!reqLoading && requests.length === 0 && <tr><Td colSpan={4} className="text-center text-gray-400">No requests yet</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}

      {tab === 'decisions' && (
        <Card>
          <Table>
            <thead><tr>
              <Th><span className="flex items-center">Outcome<InfoTip content={help.inference.decisions} side="bottom" /></span></Th>
              <Th>Confidence</Th><Th>Policy</Th><Th>Created</Th>
            </tr></thead>
            <tbody>
              {decisionsLoading && <tr><Td colSpan={4} className="text-center text-gray-400">Loading…</Td></tr>}
              {decisions.map(d => (
                <Tr key={d.id}>
                  <Td className="font-medium">{d.outcome}</Td>
                  <Td>{d.confidence != null ? `${(d.confidence * 100).toFixed(1)}%` : '—'}</Td>
                  <Td className="text-xs text-gray-400">{d.policy_id ?? '—'}</Td>
                  <Td>{new Date(d.created_at).toLocaleString()}</Td>
                </Tr>
              ))}
              {!decisionsLoading && decisions.length === 0 && <tr><Td colSpan={4} className="text-center text-gray-400">No decisions recorded</Td></tr>}
            </tbody>
          </Table>
        </Card>
      )}

      {showRegister  && <RegisterModelModal onClose={() => setShowRegister(false)} />}
      {showSubmit    && <SubmitInferenceModal models={activeModels} onClose={() => setShowSubmit(false)} onCreated={r => setSelectedRequest(r.id)} />}
      {selectedRequest && <RequestDetail requestId={selectedRequest} onClose={() => setSelectedRequest(null)} />}
    </div>
  )
}
