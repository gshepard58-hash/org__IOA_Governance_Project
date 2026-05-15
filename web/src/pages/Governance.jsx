import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, ChevronRight, Pencil } from 'lucide-react'
import { governance } from '../lib/api'
import { Card, CardHeader } from '../components/ui/Card'
import { Table, Th, Td, Tr } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Input, Label, Select } from '../components/ui/Input'
import { InfoTip } from '../components/ui/InfoTip'
import { help } from '../lib/helpContent'
import { useConfirm } from '../hooks/useConfirm.jsx'

const statusVariant = { draft: 'default', active: 'success', inactive: 'warning', archived: 'danger' }
const STATUS_NEXT   = { draft: ['active'], active: ['inactive'], inactive: ['active', 'archived'], archived: [] }

// ── Shared form field helper ───────────────────────────────────────────────
function Field({ label, children }) {
  return <div><Label>{label}</Label>{children}</div>
}

// ── Create Policy ──────────────────────────────────────────────────────────
function CreatePolicyModal({ onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ name: '', description: '', status: 'draft' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const create = useMutation({
    mutationFn: governance.createPolicy,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['policies'] }); onClose() },
  })

  return (
    <Modal title="New Policy" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); create.mutate(form) }} className="space-y-4">
        <Field label="Name *"><Input value={form.name} onChange={set('name')} required /></Field>
        <Field label="Description"><Input value={form.description} onChange={set('description')} /></Field>
        <Field label="Status">
          <Select value={form.status} onChange={set('status')}>
            {['draft','active','inactive','archived'].map(s => <option key={s}>{s}</option>)}
          </Select>
        </Field>
        {create.error && <p className="text-sm text-red-600">{create.error.message}</p>}
        <Button type="submit" disabled={create.isPending} className="w-full justify-center">
          {create.isPending ? 'Creating…' : 'Create Policy'}
        </Button>
      </form>
    </Modal>
  )
}

// ── Edit Policy ────────────────────────────────────────────────────────────
function EditPolicyModal({ policy, onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ name: policy.name, description: policy.description ?? '' })
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const update = useMutation({
    mutationFn: body => governance.updatePolicy(policy.id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['policies'] })
      qc.invalidateQueries({ queryKey: ['policy', policy.id] })
      onClose()
    },
  })

  return (
    <Modal title="Edit Policy" onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); update.mutate(form) }} className="space-y-4">
        <Field label="Name *"><Input value={form.name} onChange={set('name')} required /></Field>
        <Field label="Description"><Input value={form.description} onChange={set('description')} /></Field>
        {update.error && <p className="text-sm text-red-600">{update.error.message}</p>}
        <Button type="submit" disabled={update.isPending} className="w-full justify-center">
          {update.isPending ? 'Saving…' : 'Save Changes'}
        </Button>
      </form>
    </Modal>
  )
}

// ── Policy Detail (rules + bindings) ──────────────────────────────────────
function PolicyDetail({ policy: init, onClose }) {
  const qc = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [showEditPolicy, setShowEditPolicy] = useState(false)
  const [showAddRule, setShowAddRule]       = useState(false)
  const [showAddBinding, setShowAddBinding] = useState(false)
  const [ruleForm, setRuleForm]             = useState({ action: '', condition_json: '{}', priority: '0' })
  const [bindingForm, setBindingForm]       = useState({ entity_type: '', entity_id: '' })
  const [jsonError, setJsonError]           = useState('')

  const { data: p = init } = useQuery({
    queryKey: ['policy', init.id],
    queryFn: () => governance.getPolicy(init.id),
  })

  const setStatus = useMutation({
    mutationFn: ({ id, status }) => governance.setStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['policies'] })
      qc.invalidateQueries({ queryKey: ['policy', init.id] })
    },
  })

  const addRule = useMutation({
    mutationFn: body => governance.addRule(p.id, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['policy', init.id] }); setShowAddRule(false); setRuleForm({ action: '', condition_json: '{}', priority: '0' }) },
  })

  const deleteRule = useMutation({
    mutationFn: ruleId => governance.deleteRule(p.id, ruleId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['policy', init.id] }),
  })

  const addBinding = useMutation({
    mutationFn: body => governance.addBinding(p.id, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['policy', init.id] }); setShowAddBinding(false); setBindingForm({ entity_type: '', entity_id: '' }) },
  })

  const deleteBinding = useMutation({
    mutationFn: bindingId => governance.deleteBinding(p.id, bindingId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['policy', init.id] }),
  })

  function submitRule(e) {
    e.preventDefault()
    setJsonError('')
    let condition_json
    try { condition_json = JSON.parse(ruleForm.condition_json) } catch { setJsonError('condition_json is not valid JSON'); return }
    addRule.mutate({ action: ruleForm.action, condition_json, priority: Number(ruleForm.priority) })
  }

  return (
    <>
      <Modal title={p.name} onClose={onClose}>
        <div className="space-y-6">
          {/* Status + actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={statusVariant[p.status]}>{p.status}</Badge>
            <InfoTip content={help.governance.policyStatus} side="bottom" size={12} />
            <span className="text-xs text-gray-400">v{p.version}</span>
            <InfoTip content={help.governance.colVersion} side="bottom" size={12} />
            <button onClick={() => setShowEditPolicy(true)} className="text-gray-400 hover:text-indigo-600 ml-auto"><Pencil size={14} /></button>
            {STATUS_NEXT[p.status]?.map(s => (
              <Button key={s} size="sm" variant="secondary" onClick={() => setStatus.mutate({ id: p.id, status: s })}>→ {s}</Button>
            ))}
          </div>
          {p.description && <p className="text-sm text-gray-600">{p.description}</p>}

          {/* Rules */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                Rules ({p.rules?.length ?? 0})
                <InfoTip content={help.governance.rules} side="right" size={11} />
              </h3>
              <button onClick={() => setShowAddRule(v => !v)} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                <Plus size={12} />{showAddRule ? 'Cancel' : 'Add Rule'}
                {!showAddRule && <InfoTip content={help.governance.addRule} side="left" size={11} />}
              </button>
            </div>

            {showAddRule && (
              <form onSubmit={submitRule} className="p-3 bg-indigo-50 rounded mb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="flex items-center">Action *<InfoTip content={help.governance.ruleAction} side="right" size={11} /></Label>
                    <Input value={ruleForm.action} onChange={e => setRuleForm(f => ({ ...f, action: e.target.value }))} required />
                  </div>
                  <div>
                    <Label className="flex items-center">Priority<InfoTip content={help.governance.rulePriority} side="right" size={11} /></Label>
                    <Input type="number" value={ruleForm.priority} onChange={e => setRuleForm(f => ({ ...f, priority: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <Label className="flex items-center">Condition JSON *<InfoTip content={help.governance.ruleCondition} side="right" size={11} /></Label>
                  <textarea
                    className="w-full px-3 py-2 text-xs font-mono border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    rows={3}
                    value={ruleForm.condition_json}
                    onChange={e => setRuleForm(f => ({ ...f, condition_json: e.target.value }))}
                  />
                  {jsonError && <p className="text-xs text-red-600">{jsonError}</p>}
                </div>
                <Button type="submit" size="sm" disabled={addRule.isPending}>{addRule.isPending ? 'Adding…' : 'Add Rule'}</Button>
              </form>
            )}

            {p.rules?.length === 0 && !showAddRule && <p className="text-sm text-gray-400">No rules</p>}
            {p.rules?.map(r => (
              <div key={r.id} className="flex items-start justify-between p-3 bg-gray-50 rounded mb-2 gap-2">
                <div>
                  <p className="text-xs font-medium text-gray-700">{r.action} <span className="text-gray-400 font-normal">· priority {r.priority}</span></p>
                  <pre className="text-xs text-gray-500 mt-0.5 whitespace-pre-wrap">{JSON.stringify(r.condition_json, null, 2)}</pre>
                </div>
                <button
                  onClick={async () => {
                    const ok = await confirm({ title: 'Delete Rule', message: `Remove the "${r.action}" rule? This cannot be undone.`, confirmLabel: 'Delete Rule' })
                    if (ok) deleteRule.mutate(r.id)
                  }}
                  className="text-gray-400 hover:text-red-500 shrink-0"
                ><Trash2 size={14} /></button>
              </div>
            ))}
          </div>

          {/* Bindings */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center">
                Bindings ({p.bindings?.length ?? 0})
                <InfoTip content={help.governance.bindings} side="right" size={11} />
              </h3>
              <button onClick={() => setShowAddBinding(v => !v)} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                <Plus size={12} />{showAddBinding ? 'Cancel' : 'Add Binding'}
                {!showAddBinding && <InfoTip content={help.governance.addBinding} side="left" size={11} />}
              </button>
            </div>

            {showAddBinding && (
              <form onSubmit={e => { e.preventDefault(); addBinding.mutate(bindingForm) }} className="p-3 bg-indigo-50 rounded mb-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="flex items-center">Entity Type *<InfoTip content={help.governance.entityType} side="right" size={11} /></Label>
                    <Input value={bindingForm.entity_type} onChange={e => setBindingForm(f => ({ ...f, entity_type: e.target.value }))} placeholder="e.g. service" required />
                  </div>
                  <div>
                    <Label className="flex items-center">Entity ID *<InfoTip content={help.governance.entityId} side="right" size={11} /></Label>
                    <Input value={bindingForm.entity_id} onChange={e => setBindingForm(f => ({ ...f, entity_id: e.target.value }))} placeholder="e.g. governance-service" required />
                  </div>
                </div>
                <Button type="submit" size="sm" disabled={addBinding.isPending}>{addBinding.isPending ? 'Adding…' : 'Add Binding'}</Button>
              </form>
            )}

            {p.bindings?.length === 0 && !showAddBinding && <p className="text-sm text-gray-400">No bindings</p>}
            {p.bindings?.map(b => (
              <div key={b.id} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-xs text-gray-600">{b.entity_type} / {b.entity_id}</span>
                <button
                  onClick={async () => {
                    const ok = await confirm({ title: 'Remove Binding', message: `Remove binding for ${b.entity_type} / ${b.entity_id}?`, confirmLabel: 'Remove' })
                    if (ok) deleteBinding.mutate(b.id)
                  }}
                  className="text-gray-400 hover:text-red-500"
                ><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {showEditPolicy && <EditPolicyModal policy={p} onClose={() => setShowEditPolicy(false)} />}
      {dialog}
    </>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────
export function Governance() {
  const qc = useQueryClient()
  const { confirm, dialog } = useConfirm()
  const [showCreate, setShowCreate] = useState(false)
  const [selected, setSelected]     = useState(null)
  const [editing, setEditing]       = useState(null)
  const [statusFilter, setStatusFilter] = useState('')

  const { data: policies = [], isLoading } = useQuery({
    queryKey: ['policies', statusFilter],
    queryFn: () => governance.listPolicies(statusFilter || undefined),
  })

  const remove = useMutation({
    mutationFn: governance.deletePolicy,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['policies'] }),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            Governance
            <InfoTip content={help.governance.pageTitle} side="right" size={15} />
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center">
            Policy definitions and entity bindings
            <InfoTip content={help.governance.subtitle} side="bottom" />
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowCreate(true)}><Plus size={16} />New Policy</Button>
          <InfoTip content={help.governance.createPolicy} side="bottom" />
        </div>
      </div>

      <Card>
        <CardHeader className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-700">Filter:</span>
          <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-40">
            <option value="">All statuses</option>
            {['draft','active','inactive','archived'].map(s => <option key={s}>{s}</option>)}
          </Select>
          <InfoTip content={help.governance.statusFilter} side="bottom" />
        </CardHeader>
        <Table>
          <thead><tr>
            <Th><span className="flex items-center">Name<InfoTip content={help.governance.colName} side="bottom" /></span></Th>
            <Th><span className="flex items-center">Status<InfoTip content={help.governance.colStatus} side="bottom" /></span></Th>
            <Th><span className="flex items-center">Version<InfoTip content={help.governance.colVersion} side="bottom" /></span></Th>
            <Th><span className="flex items-center">Created<InfoTip content={help.governance.colCreated} side="bottom" /></span></Th>
            <Th />
          </tr></thead>
          <tbody>
            {isLoading && <tr><Td colSpan={5} className="text-center text-gray-400">Loading…</Td></tr>}
            {policies.map(p => (
              <Tr key={p.id} onClick={() => setSelected(p)}>
                <Td className="font-medium text-gray-900">{p.name}</Td>
                <Td><Badge variant={statusVariant[p.status]}>{p.status}</Badge></Td>
                <Td>v{p.version}</Td>
                <Td>{new Date(p.created_at).toLocaleDateString()}</Td>
                <Td>
                  <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setEditing(p)} className="text-gray-400 hover:text-indigo-600"><Pencil size={15} /></button>
                    <button onClick={() => setSelected(p)} className="text-gray-400 hover:text-indigo-600"><ChevronRight size={16} /></button>
                    <button
                      onClick={async () => {
                        const ok = await confirm({ title: 'Delete Policy', message: `Permanently delete "${p.name}"? All rules and bindings will be removed.`, confirmLabel: 'Delete Policy' })
                        if (ok) remove.mutate(p.id)
                      }}
                      className="text-gray-400 hover:text-red-500"
                    ><Trash2 size={15} /></button>
                  </div>
                </Td>
              </Tr>
            ))}
            {!isLoading && policies.length === 0 && (
              <tr><Td colSpan={5} className="text-center text-gray-400">No policies found</Td></tr>
            )}
          </tbody>
        </Table>
      </Card>

      {showCreate && <CreatePolicyModal onClose={() => setShowCreate(false)} />}
      {editing    && <EditPolicyModal policy={editing} onClose={() => setEditing(null)} />}
      {selected   && <PolicyDetail policy={selected} onClose={() => setSelected(null)} />}
      {dialog}
    </div>
  )
}
