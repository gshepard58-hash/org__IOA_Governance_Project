import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Play, Shield, AlertTriangle, GitBranch, Eye, Upload, CheckCircle2, XCircle, Sparkles } from 'lucide-react'
import { workflowGovernance } from '../lib/api'
import { Card, CardHeader, CardContent } from '../components/ui/Card'
import { Table, Th, Td, Tr } from '../components/ui/Table'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { Select } from '../components/ui/Input'
import { InfoTip } from '../components/ui/InfoTip'
import { help } from '../lib/helpContent'

// ── Risk level helpers ─────────────────────────────────────────────────────
const riskVariant = { LOW: 'success', MEDIUM: 'warning', HIGH: 'danger', CRITICAL: 'purple' }

function RiskBar({ score }) {
  if (score == null) return <span className="text-xs text-gray-400">—</span>
  const pct = Math.min(100, Math.round(score))
  const color = score >= 75 ? 'bg-purple-500' : score >= 50 ? 'bg-red-400' : score >= 25 ? 'bg-yellow-400' : 'bg-green-400'
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-600 tabular-nums">{score}</span>
    </div>
  )
}

// ── Summary stat card ──────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, color = 'indigo' }) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600',
    green:  'bg-green-50  text-green-600',
    red:    'bg-red-50    text-red-600',
    yellow: 'bg-yellow-50 text-yellow-600',
  }
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-5">
        <div className={`p-2.5 rounded-lg ${colors[color]}`}><Icon size={18} /></div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value ?? '—'}</p>
          <p className="text-xs text-gray-500">{label}</p>
          {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Workflow detail modal ──────────────────────────────────────────────────
function WorkflowDetail({ workflowId, onClose }) {
  const { data: wf, isLoading } = useQuery({
    queryKey: ['workflow', workflowId],
    queryFn: () => workflowGovernance.getWorkflow(workflowId),
  })

  const govTypeVariant = {
    ai_inference: 'purple', http: 'info', database: 'warning',
    approval: 'success', credential: 'danger', webhook: 'info',
    schedule: 'default', notification: 'default', storage: 'default',
    transform: 'default', logic: 'default', unknown: 'default',
  }

  return (
    <Modal title={wf?.name ?? 'Workflow Detail'} onClose={onClose}>
      {isLoading ? <p className="text-sm text-gray-400 py-4">Loading…</p> : (
        <div className="space-y-5">
          {/* Header badges */}
          <div className="flex items-center gap-2 flex-wrap">
            {wf.risk_level && <Badge variant={riskVariant[wf.risk_level]}>{wf.risk_level}</Badge>}
            <Badge variant={wf.active ? 'success' : 'default'}>{wf.active ? 'active' : 'inactive'}</Badge>
            {wf.policies_applied && <Badge variant="info">policies applied</Badge>}
            <RiskBar score={wf.risk_score} />
          </div>

          {/* Risk breakdown */}
          {wf.risk_breakdown_json?.top_risk_factors?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Top Risk Factors</h3>
              <div className="flex flex-wrap gap-1.5">
                {wf.risk_breakdown_json.top_risk_factors.map(f => (
                  <span key={f} className="px-2 py-0.5 text-xs bg-red-50 text-red-700 rounded border border-red-100">{f}</span>
                ))}
              </div>
            </div>
          )}

          {/* Nodes */}
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
              Nodes ({wf.nodes?.length ?? 0})
            </h3>
            {wf.nodes?.length === 0
              ? <p className="text-sm text-gray-400">No nodes</p>
              : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {wf.nodes?.map(n => (
                    <div key={n.id} className="flex items-start justify-between p-2 bg-gray-50 rounded text-xs">
                      <div>
                        <span className="font-medium text-gray-800">{n.node_name}</span>
                        <span className="text-gray-400 ml-1.5">{n.n8n_type}</span>
                        {n.risk_factors?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {n.risk_factors.map(r => (
                              <span key={r} className="px-1.5 py-0 bg-yellow-50 text-yellow-700 rounded">{r}</span>
                            ))}
                          </div>
                        )}
                      </div>
                      <Badge variant={govTypeVariant[n.governance_type] ?? 'default'}>{n.governance_type}</Badge>
                    </div>
                  ))}
                </div>
              )
            }
          </div>

          {/* PII Exposure */}
          {wf.pii_exposure?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">
                PII Exposure ({wf.pii_exposure.length})
              </h3>
              <div className="space-y-1.5">
                {wf.pii_exposure.map(p => (
                  <div key={p.id} className="flex items-center justify-between p-2 bg-red-50 rounded text-xs">
                    <div>
                      <span className="font-medium text-red-800">{p.pii_type}</span>
                      {p.node_name && <span className="text-red-500 ml-1.5">in {p.node_name}</span>}
                      {p.field_location && <span className="text-red-400 ml-1.5">· {p.field_location}</span>}
                    </div>
                    <div className="flex gap-1">
                      <Badge variant={p.masked ? 'success' : 'danger'}>{p.masked ? 'masked' : 'exposed'}</Badge>
                      {p.encrypted && <Badge variant="success">encrypted</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {wf.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {wf.tags.map(t => (
                <span key={t} className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">{t}</span>
              ))}
            </div>
          )}

          <p className="text-xs text-gray-400">
            Discovered {new Date(wf.discovered_at).toLocaleString()}
            {wf.scored_at && ` · Scored ${new Date(wf.scored_at).toLocaleString()}`}
          </p>
        </div>
      )}
    </Modal>
  )
}

// ── Tag risk preview (mirrors backend TAG_RISK table) ──────────────────────
const TAG_RISK = {
  'external-ai':         { score: 90, label: 'External AI', color: 'bg-purple-100 text-purple-700' },
  'pii':                 { score: 85, label: 'PII Declared', color: 'bg-red-100 text-red-700' },
  'customer-data':       { score: 70, label: 'Customer Data', color: 'bg-orange-100 text-orange-700' },
  'shadow-ai':           { score: 100, label: 'Shadow AI', color: 'bg-red-200 text-red-800' },
  'financial':           { score: 75, label: 'Financial', color: 'bg-orange-100 text-orange-700' },
  'hipaa':               { score: 95, label: 'HIPAA', color: 'bg-red-100 text-red-700' },
  'gdpr':                { score: 80, label: 'GDPR', color: 'bg-red-100 text-red-700' },
  'production':          { score: 40, label: 'Production', color: 'bg-yellow-100 text-yellow-700' },
  'executive-reporting': { score: 30, label: 'Executive Reporting', color: 'bg-blue-100 text-blue-700' },
  'credential':          { score: 65, label: 'Credential', color: 'bg-orange-100 text-orange-700' },
}

function TagBadge({ name }) {
  const meta = TAG_RISK[name.toLowerCase()]
  const style = meta?.color ?? 'bg-gray-100 text-gray-600'
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {meta && <span className="font-bold">{meta.score}</span>}
      {name}
    </span>
  )
}

// ── AI Governance Analysis modal ──────────────────────────────────────────
function AnalysisModal({ workflowId, workflowName, onClose }) {
  const [jobId,    setJobId]    = useState(null)
  const [triggerError, setTriggerError] = useState(null)

  // Trigger the analysis job
  const trigger = useMutation({
    mutationFn: () => workflowGovernance.analyzeWorkflow(workflowId),
    onSuccess:  data => { setJobId(data.job_id); setTriggerError(null) },
    onError:    err  => setTriggerError(err.message),
  })

  // Auto-trigger on mount
  useEffect(() => { trigger.mutate() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Poll until terminal state
  const { data: job } = useQuery({
    queryKey: ['analysis', jobId],
    queryFn:  () => workflowGovernance.getAnalysis(jobId),
    enabled:  !!jobId,
    refetchInterval: data => (data?.status === 'pending' ? 3000 : false),
  })

  const isPending  = !job || job.status === 'pending'
  const isFailed   = job?.status === 'failed'
  const isDone     = job?.status === 'completed'
  const canRetry   = isFailed && job.retry_count < job.max_retries

  function retry() {
    setJobId(null)
    setTriggerError(null)
    trigger.mutate()
  }

  return (
    <Modal title={`AI Analysis — ${workflowName}`} onClose={onClose}>
      <div className="min-h-[200px]">

        {/* Trigger error (before a job_id exists) */}
        {triggerError && !jobId && (
          <div className="space-y-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {triggerError}
            </div>
            <Button onClick={retry} variant="secondary">Retry</Button>
          </div>
        )}

        {/* Pending / in-flight */}
        {!triggerError && isPending && (
          <div className="py-14 flex flex-col items-center gap-4 text-center">
            <div className="relative">
              <Sparkles size={28} className="text-indigo-300" />
              <div className="absolute inset-0 flex items-center justify-center">
                <RefreshCw size={14} className="animate-spin text-indigo-500" />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">AI agent is reviewing governance posture…</p>
              <p className="text-xs text-gray-400 mt-1">Analysing risk signals, tag declarations, and structural controls</p>
            </div>
          </div>
        )}

        {/* Failed */}
        {isFailed && (
          <div className="space-y-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm font-semibold text-red-700 flex items-center gap-2">
                <XCircle size={15} /> Analysis failed
              </p>
              <p className="text-xs text-red-500 mt-1 font-mono">{job.error}</p>
            </div>
            {canRetry
              ? <Button onClick={retry} variant="secondary"><RefreshCw size={13} />Retry Analysis</Button>
              : <p className="text-xs text-gray-400">Max retries ({job.max_retries}) reached for this workflow.</p>
            }
          </div>
        )}

        {/* Completed */}
        {isDone && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2">
              <CheckCircle2 size={13} />
              Analysis completed · {new Date(job.completed_at).toLocaleString()}
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 max-h-[420px] overflow-y-auto">
              <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed font-sans">
                {job.analysis}
              </p>
            </div>
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" onClick={retry}>
                <Sparkles size={13} />Re-analyse
              </Button>
            </div>
          </div>
        )}

      </div>
    </Modal>
  )
}

// ── Import from n8n — workflow picker ──────────────────────────────────────
function ImportModal({ onClose, onImported }) {
  const [selected, setSelected] = useState(null)
  const [result,   setResult]   = useState(null)

  const { data: n8nList = [], isLoading, error: listError } = useQuery({
    queryKey: ['n8n-workflows'],
    queryFn:  workflowGovernance.n8nWorkflows,
    staleTime: 60_000,
  })

  const importMutation = useMutation({
    mutationFn: ({ n8n_id }) => workflowGovernance.importWorkflow({ n8n_id }),
    onSuccess: data => setResult(data),
  })

  // tag preview helpers
  const previewTags    = selected?.tags ?? []
  const matchedTags    = previewTags.filter(n => TAG_RISK[n.toLowerCase()])
  const unknownTags    = previewTags.filter(n => !TAG_RISK[n.toLowerCase()])
  const previewScore   = matchedTags.length
    ? Math.min(100, Math.round(
        matchedTags.reduce((s, n) => s + (TAG_RISK[n.toLowerCase()]?.score ?? 0), 0) / matchedTags.length
        + (matchedTags.length - 1) * 5
      ))
    : null
  const previewLevel   = previewScore == null ? null
    : previewScore < 30 ? 'LOW' : previewScore < 60 ? 'MEDIUM' : previewScore < 80 ? 'HIGH' : 'CRITICAL'

  return (
    <Modal title="Import from n8n" onClose={onClose}>

      {/* ── Success panel — retained as requested ── */}
      {result ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
            <CheckCircle2 size={22} className="text-green-600 shrink-0" />
            <div>
              <div className="font-semibold text-green-800">{result.name} imported</div>
              <div className="text-sm text-green-700 mt-0.5">
                Risk score: <strong>{result.risk_score}</strong> —{' '}
                <Badge variant={riskVariant[result.risk_level]}>{result.risk_level}</Badge>
              </div>
              {result.project_name && (
                <div className="text-xs text-green-600 mt-1">Project: {result.project_name}</div>
              )}
            </div>
          </div>

          {result.tag_dimension?.factors?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase mb-2">Governance tag signals</div>
              <ul className="space-y-1">
                {result.tag_dimension.factors.map(f => (
                  <li key={f} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-purple-400 mt-0.5 shrink-0">◆</span>{f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.top_risk_factors?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase mb-2">Top overall risk factors</div>
              <ul className="space-y-1">
                {result.top_risk_factors.map(f => (
                  <li key={f} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-orange-400 mt-0.5 shrink-0">•</span>{f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={() => setResult(null)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">
              Import Another
            </button>
            <button
              onClick={() => { onImported(); onClose() }}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
            >
              View in Workflows
            </button>
          </div>
        </div>

      ) : (
        /* ── Picker panel ── */
        <div className="space-y-4">

          {/* workflow list — grouped by project */}
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase mb-2">Select a workflow from n8n</div>
            {isLoading && <p className="text-sm text-gray-400 py-4 text-center">Loading workflows…</p>}
            {listError  && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-3">
                {listError.message}
              </div>
            )}
            {!isLoading && !listError && (() => {
              if (n8nList.length === 0) {
                return <p className="text-sm text-gray-400 py-4 text-center">No workflows found in n8n</p>
              }
              // Group by project_name; null → 'Personal / No Project'
              const groups = n8nList.reduce((acc, wf) => {
                const key = wf.project_name || '__none__'
                if (!acc[key]) acc[key] = []
                acc[key].push(wf)
                return acc
              }, {})
              // Sort: named projects first (alpha), ungrouped last
              const sortedKeys = Object.keys(groups).sort((a, b) => {
                if (a === '__none__') return 1
                if (b === '__none__') return -1
                return a.localeCompare(b)
              })
              return (
                <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg">
                  {sortedKeys.map(key => (
                    <div key={key}>
                      <div className="sticky top-0 z-10 px-4 py-1.5 bg-gray-100 border-b border-gray-200 flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                          {key === '__none__' ? 'Personal / No Project' : key}
                        </span>
                        <span className="text-xs text-gray-400">{groups[key].length}</span>
                      </div>
                      {groups[key].map(wf => (
                        <button
                          key={wf.id}
                          onClick={() => setSelected(wf)}
                          className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0 ${
                            selected?.id === wf.id ? 'bg-indigo-50 border-l-2 border-indigo-500' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-gray-800 truncate">{wf.name}</span>
                            <Badge variant={wf.active ? 'success' : 'default'} className="shrink-0">
                              {wf.active ? 'active' : 'inactive'}
                            </Badge>
                          </div>
                          {wf.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {wf.tags.map(t => <TagBadge key={t} name={t} />)}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>

          {/* tag preview for selected workflow */}
          {selected && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-gray-800">{selected.name}</div>
                  <div className="text-xs text-gray-500 mt-0.5">n8n ID: {selected.id}</div>
                </div>
                {previewLevel && (
                  <div className="text-right">
                    <Badge variant={riskVariant[previewLevel]}>~{previewScore} {previewLevel}</Badge>
                    <div className="text-xs text-gray-400 mt-1">tag-based preview</div>
                  </div>
                )}
              </div>

              {matchedTags.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase mb-1.5">Governance signals from tags</div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedTags.map(n => <TagBadge key={n} name={n} />)}
                  </div>
                </div>
              )}
              {unknownTags.length > 0 && (
                <div className="text-xs text-gray-400">
                  Also tagged: {unknownTags.join(', ')} — no risk mapping
                </div>
              )}
            </div>
          )}

          {importMutation.error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-3">
              <XCircle size={14} className="shrink-0" />{importMutation.error.message}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">Cancel</button>
            <button
              disabled={!selected || importMutation.isPending}
              onClick={() => importMutation.mutate({ n8n_id: selected.id })}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-40"
            >
              <Upload size={14} />
              {importMutation.isPending ? 'Importing…' : 'Import & Score'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

// ── InfoTip lookup maps ────────────────────────────────────────────────────
const GOV_TYPE_TIPS = {
  transform:    help.wf.typeTransform,
  ai_inference: help.wf.typeAiInference,
  http:         help.wf.typeHttp,
  database:     help.wf.typeDatabase,
  webhook:      help.wf.typeWebhook,
  schedule:     help.wf.typeSchedule,
  approval:     help.wf.typeApproval,
}

const RISK_FACTOR_TIPS = {
  arbitrary_code_execution: help.wf.riskArbitraryCode,
  file_system_access:       help.wf.riskFileSystem,
  no_system_prompt:         help.wf.riskNoSystemPrompt,
  no_token_limit:           help.wf.riskNoTokenLimit,
  no_auth_header:           help.wf.riskNoAuthHeader,
  no_timeout:               help.wf.riskNoTimeout,
  raw_sql_execution:        help.wf.riskRawSql,
  deprecated_model:         help.wf.riskDeprecatedModel,
}

// ── Page ───────────────────────────────────────────────────────────────────
export function WorkflowGovernance() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('summary')
  const [riskFilter, setRiskFilter] = useState('')
  const [activeFilter, setActiveFilter] = useState('')
  const [selectedId,    setSelectedId]    = useState(null)
  const [showImport,    setShowImport]    = useState(false)
  const [analyzing,     setAnalyzing]     = useState(null) // { id, name }
  const [projectFilter, setProjectFilter] = useState('')

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['wf-risk-summary'],
    queryFn: workflowGovernance.riskSummary,
    enabled: tab === 'summary',
    refetchInterval: tab === 'summary' ? 30_000 : false,
  })

  const { data: workflows = [], isLoading: wfLoading } = useQuery({
    queryKey: ['workflows', riskFilter, activeFilter, projectFilter],
    queryFn: () => workflowGovernance.listWorkflows({
      ...(riskFilter     && { risk_level: riskFilter }),
      ...(activeFilter !== '' && { active: activeFilter }),
      ...(projectFilter  && { project_id: projectFilter }),
    }),
    enabled: tab === 'workflows',
  })

  // Derive unique projects from loaded workflows for the filter dropdown
  const projectOptions = [...new Map(
    workflows.filter(w => w.project_id)
      .map(w => [w.project_id, { id: w.project_id, name: w.project_name }])
  ).values()]

  const { data: nodes = [], isLoading: nodesLoading } = useQuery({
    queryKey: ['wf-risk-nodes'],
    queryFn: workflowGovernance.riskNodes,
    enabled: tab === 'nodes',
  })

  const discover = useMutation({
    mutationFn: workflowGovernance.discover,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows'] })
      qc.invalidateQueries({ queryKey: ['wf-risk-summary'] })
    },
  })

  const score = useMutation({
    mutationFn: workflowGovernance.scoreWorkflow,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['workflows'] })
      qc.invalidateQueries({ queryKey: ['workflow', id] })
      qc.invalidateQueries({ queryKey: ['wf-risk-summary'] })
    },
  })

  const applyPolicies = useMutation({
    mutationFn: workflowGovernance.applyPolicies,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['workflows'] })
      qc.invalidateQueries({ queryKey: ['workflow', id] })
    },
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            Workflow Governance
            <InfoTip content={help.wf.pageTitle} side="right" size={15} />
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center">
            n8n workflow risk scoring, PII detection, and policy enforcement
            <InfoTip content={help.wf.subtitle} side="bottom" />
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setShowImport(true)}>
              <Upload size={15} />Import from n8n
            </Button>
            <InfoTip content={help.wf.importButton} side="bottom" />
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => discover.mutate()} disabled={discover.isPending}>
              <RefreshCw size={15} className={discover.isPending ? 'animate-spin' : ''} />
              {discover.isPending ? 'Discovering…' : 'Discover Workflows'}
            </Button>
            <InfoTip content={help.wf.discoverButton} side="bottom" />
          </div>
        </div>
      </div>

      {/* Discover result feedback */}
      {discover.isSuccess && (
        <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-md px-4 py-2 flex items-center">
          Discovered {discover.data?.discovered ?? 0} workflows from n8n.
          <InfoTip content={help.wf.discoveredCount} side="right" />
        </div>
      )}
      {discover.isError && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-2">
          {discover.error?.message}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[
          { key: 'summary',   label: 'Summary',    tip: help.wf.summaryTab },
          { key: 'workflows', label: 'Workflows',   tip: help.wf.workflowsTab },
          { key: 'nodes',     label: 'Node Types',  tip: help.wf.nodeTypesTab },
        ].map(({ key, label, tip }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center px-4 py-2 text-sm transition-colors ${tab === key
              ? 'border-b-2 border-indigo-600 text-indigo-700 font-medium'
              : 'text-gray-500 hover:text-gray-700'}`}>
            {label}
            <InfoTip content={tip} side="bottom" />
          </button>
        ))}
      </div>

      {/* ── Summary tab ── */}
      {tab === 'summary' && (
        <div className="space-y-6">
          {summaryLoading ? <p className="text-sm text-gray-400">Loading…</p> : summary ? (
            <>
              {/* Stat cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={GitBranch} label="Total Workflows"   value={summary.total_workflows}   color="indigo" />
                <StatCard icon={Play}      label="Active"            value={summary.active_workflows}  color="green" />
                <StatCard icon={AlertTriangle} label="Scored"        value={summary.scored_workflows}  color="yellow"
                  sub={summary.avg_risk_score != null ? `avg score ${summary.avg_risk_score}` : null} />
                <StatCard icon={Shield}    label="Policies Applied"  value={summary.policies_applied}  color="indigo" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Risk distribution */}
                <Card>
                  <CardHeader><span className="text-sm font-semibold text-gray-700">Risk Distribution</span></CardHeader>
                  <CardContent className="py-4">
                    {summary.risk_distribution?.length === 0
                      ? <p className="text-sm text-gray-400">No scored workflows yet</p>
                      : summary.risk_distribution?.map(r => (
                        <div key={r.risk_level} className="flex items-center gap-3 mb-3">
                          <Badge variant={riskVariant[r.risk_level]}>{r.risk_level}</Badge>
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                r.risk_level === 'CRITICAL' ? 'bg-purple-500' :
                                r.risk_level === 'HIGH'     ? 'bg-red-400' :
                                r.risk_level === 'MEDIUM'   ? 'bg-yellow-400' : 'bg-green-400'}`}
                              style={{ width: `${Math.round((r.count / (summary.total_workflows || 1)) * 100)}%` }}
                            />
                          </div>
                          <span className="text-sm text-gray-600 tabular-nums w-6 text-right">{r.count}</span>
                        </div>
                      ))
                    }
                  </CardContent>
                </Card>

                {/* PII exposure summary */}
                <Card>
                  <CardHeader><span className="text-sm font-semibold text-gray-700">PII Exposure by Type</span></CardHeader>
                  <CardContent className="py-4">
                    {summary.pii_exposure_summary?.length === 0
                      ? <p className="text-sm text-gray-400">No PII exposure detected</p>
                      : (
                        <table className="w-full text-xs">
                          <thead><tr className="text-gray-400 uppercase text-left">
                            <th className="pb-2">Type</th><th className="pb-2">Workflows</th><th className="pb-2">Unmasked</th>
                          </tr></thead>
                          <tbody>
                            {summary.pii_exposure_summary?.map(p => (
                              <tr key={p.pii_type} className="border-t border-gray-100">
                                <td className="py-1.5 font-medium text-gray-700">{p.pii_type}</td>
                                <td className="py-1.5 text-gray-500">{p.workflow_count}</td>
                                <td className="py-1.5">
                                  {p.unmasked_count > 0
                                    ? <Badge variant="danger">{p.unmasked_count} exposed</Badge>
                                    : <Badge variant="success">all masked</Badge>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )
                    }
                  </CardContent>
                </Card>
              </div>

              {/* Top risk workflows */}
              <Card>
                <CardHeader><span className="text-sm font-semibold text-gray-700">Top Risk Workflows</span></CardHeader>
                <Table>
                  <thead><tr><Th>Name</Th><Th>Risk Level</Th><Th>Score</Th><Th>Top Factors</Th></tr></thead>
                  <tbody>
                    {summary.top_risk_workflows?.length === 0 && (
                      <tr><Td colSpan={4} className="text-center text-gray-400">No scored workflows</Td></tr>
                    )}
                    {summary.top_risk_workflows?.map(w => (
                      <Tr key={w.id} onClick={() => { setSelectedId(w.id); setTab('workflows') }}>
                        <Td className="font-medium text-gray-900">{w.name}</Td>
                        <Td><Badge variant={riskVariant[w.risk_level]}>{w.risk_level}</Badge></Td>
                        <Td><RiskBar score={w.risk_score} /></Td>
                        <Td>
                          <div className="flex flex-wrap gap-1">
                            {w.top_factors?.slice(0, 3).map(f => (
                              <span key={f} className="px-1.5 py-0 text-xs bg-red-50 text-red-600 rounded">{f}</span>
                            ))}
                          </div>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <GitBranch size={32} className="mx-auto text-gray-300 mb-3" />
                <p className="text-sm text-gray-500">No workflow data yet.</p>
                <p className="text-xs text-gray-400 mt-1">Click <strong>Discover Workflows</strong> to pull from n8n.</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── Workflows tab ── */}
      {tab === 'workflows' && (
        <Card>
          <CardHeader className="flex items-center gap-3 flex-wrap">
            {projectOptions.length > 0 && (
              <>
                <span className="text-sm font-medium text-gray-700">Project:</span>
                <Select value={projectFilter} onChange={e => setProjectFilter(e.target.value)} className="w-44">
                  <option value="">All projects</option>
                  {projectOptions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </>
            )}
            <span className="text-sm font-medium text-gray-700 ml-2">Risk:</span>
            <Select value={riskFilter} onChange={e => setRiskFilter(e.target.value)} className="w-36">
              <option value="">All levels</option>
              {['LOW','MEDIUM','HIGH','CRITICAL'].map(l => <option key={l}>{l}</option>)}
            </Select>
            <span className="text-sm font-medium text-gray-700 ml-2">Status:</span>
            <Select value={activeFilter} onChange={e => setActiveFilter(e.target.value)} className="w-32">
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </CardHeader>
          <Table>
            <thead><tr>
              <Th>Name</Th><Th>Project</Th><Th>Risk Level</Th><Th>Score</Th>
              <Th>Status</Th><Th>Policies</Th><Th>Scored</Th><Th />
            </tr></thead>
            <tbody>
              {wfLoading && <tr><Td colSpan={8} className="text-center text-gray-400">Loading…</Td></tr>}
              {workflows.map(w => (
                <Tr key={w.id}>
                  <Td className="font-medium text-gray-900 max-w-xs truncate">{w.name}</Td>
                  <Td>
                    {w.project_name
                      ? <span className="px-2 py-0.5 text-xs bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">{w.project_name}</span>
                      : <span className="text-xs text-gray-300">—</span>}
                  </Td>
                  <Td>
                    {w.risk_level
                      ? <Badge variant={riskVariant[w.risk_level]}>{w.risk_level}</Badge>
                      : <span className="text-xs text-gray-400">unscored</span>}
                  </Td>
                  <Td><RiskBar score={w.risk_score} /></Td>
                  <Td><Badge variant={w.active ? 'success' : 'default'}>{w.active ? 'active' : 'inactive'}</Badge></Td>
                  <Td>
                    {w.policies_applied
                      ? <Badge variant="info">applied</Badge>
                      : <span className="text-xs text-gray-400">none</span>}
                  </Td>
                  <Td className="text-xs text-gray-400">
                    {w.scored_at ? new Date(w.scored_at).toLocaleDateString() : '—'}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1.5">
                      <button
                        title="View detail"
                        onClick={() => setSelectedId(w.id)}
                        className="text-gray-400 hover:text-indigo-600 p-0.5"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        title="Re-score"
                        disabled={score.isPending}
                        onClick={() => score.mutate(w.id)}
                        className="text-gray-400 hover:text-indigo-600 p-0.5 disabled:opacity-40"
                      >
                        <RefreshCw size={14} className={score.isPending && score.variables === w.id ? 'animate-spin' : ''} />
                      </button>
                      <button
                        title="Apply policies"
                        disabled={!w.risk_level || applyPolicies.isPending}
                        onClick={() => applyPolicies.mutate(w.id)}
                        className="text-gray-400 hover:text-green-600 p-0.5 disabled:opacity-40"
                      >
                        <Shield size={14} />
                      </button>
                      <button
                        title="AI governance analysis"
                        disabled={!w.risk_level}
                        onClick={() => setAnalyzing({ id: w.id, name: w.name })}
                        className="text-gray-400 hover:text-purple-600 p-0.5 disabled:opacity-40"
                      >
                        <Sparkles size={14} />
                      </button>
                    </div>
                  </Td>
                </Tr>
              ))}
              {!wfLoading && workflows.length === 0 && (
                <tr><Td colSpan={8} className="text-center text-gray-400">
                  No workflows found. Run <strong>Discover Workflows</strong> first.
                </Td></tr>
              )}
            </tbody>
          </Table>
        </Card>
      )}

      {/* ── Node Types tab ── */}
      {tab === 'nodes' && (
        <Card>
          <Table>
            <thead><tr>
              <Th><span className="flex items-center">Governance Type<InfoTip content={help.wf.colGovernanceType} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Total Nodes<InfoTip content={help.wf.colTotalNodes} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Workflows<InfoTip content={help.wf.colWorkflows} side="bottom" /></span></Th>
              <Th><span className="flex items-center">Common Risk Factors<InfoTip content={help.wf.colRiskFactors} side="bottom" /></span></Th>
            </tr></thead>
            <tbody>
              {nodesLoading && <tr><Td colSpan={4} className="text-center text-gray-400">Loading…</Td></tr>}
              {nodes.map(n => (
                <Tr key={n.governance_type}>
                  <Td>
                    <span className="flex items-center gap-1">
                      <Badge variant={n.governance_type === 'ai_inference' ? 'purple' : n.governance_type === 'credential' ? 'danger' : 'default'}>
                        {n.governance_type}
                      </Badge>
                      {GOV_TYPE_TIPS[n.governance_type] && (
                        <InfoTip content={GOV_TYPE_TIPS[n.governance_type]} side="right" />
                      )}
                    </span>
                  </Td>
                  <Td className="tabular-nums">{n.total_nodes}</Td>
                  <Td className="tabular-nums">{n.workflow_count}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {n.common_risk_factors?.slice(0, 4).map(f => (
                        <span key={f} className="inline-flex items-center px-1.5 py-0 text-xs bg-yellow-50 text-yellow-700 rounded">
                          {f}
                          {RISK_FACTOR_TIPS[f] && <InfoTip content={RISK_FACTOR_TIPS[f]} side="top" size={11} />}
                        </span>
                      ))}
                    </div>
                  </Td>
                </Tr>
              ))}
              {!nodesLoading && nodes.length === 0 && (
                <tr><Td colSpan={4} className="text-center text-gray-400">No node data yet</Td></tr>
              )}
            </tbody>
          </Table>
        </Card>
      )}

      {selectedId && <WorkflowDetail workflowId={selectedId} onClose={() => setSelectedId(null)} />}
      {analyzing && (
        <AnalysisModal
          workflowId={analyzing.id}
          workflowName={analyzing.name}
          onClose={() => setAnalyzing(null)}
        />
      )}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={() => {
            qc.invalidateQueries({ queryKey: ['workflows'] })
            qc.invalidateQueries({ queryKey: ['wf-risk-summary'] })
            setTab('workflows')
          }}
        />
      )}
    </div>
  )
}
