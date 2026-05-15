import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
} from 'recharts'
import {
  DollarSign, TrendingUp, ShieldCheck, AlertTriangle,
  Eye, Clock, Zap, ChevronDown, ChevronUp,
} from 'lucide-react'
import { governance, audit, escalation, workflowGovernance } from '../lib/api'

// ─── helpers ────────────────────────────────────────────────────────────────

function fmt$(n) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}K`
  return `$${n.toFixed(0)}`
}

function fmtPct(n) { return `${n.toFixed(0)}%` }

// ─── financial model ────────────────────────────────────────────────────────

function calcModel(claimsPerMonth, avgClaimValue, shadowRate, platformCostYr) {
  const shadowModelsFound   = Math.max(1, Math.round(claimsPerMonth / 7_143))
  const shadowRiskElim      = shadowModelsFound * 85_000
  const liabilityAvoided    = claimsPerMonth * (shadowRate / 100) * avgClaimValue * 0.15 * 12
  const slaPenalties        = (claimsPerMonth / 25_000) * 364_000
  const inferenceSavings    = (claimsPerMonth / 50_000) * 104_000
  const auditSavings        = (claimsPerMonth / 50_000) *  66_000
  const totalValue          = liabilityAvoided + shadowRiskElim + slaPenalties + inferenceSavings + auditSavings
  const netAnnual           = totalValue - platformCostYr
  const roiPct              = ((totalValue - platformCostYr) / platformCostYr) * 100
  const paybackMonths       = platformCostYr / (totalValue / 12)

  const monthly = totalValue / 12
  const curve   = Array.from({ length: 12 }, (_, i) => ({
    month:      `M${i + 1}`,
    savings:    Math.round(monthly * (i + 1)),
    cost:       Math.round(platformCostYr / 12 * (i + 1)),
    net:        Math.round(monthly * (i + 1) - platformCostYr / 12 * (i + 1)),
  }))

  const pillars = [
    {
      label:  'Shadow AI Elimination',
      before: `${shadowModelsFound} unsanctioned model${shadowModelsFound !== 1 ? 's' : ''} in production`,
      after:  '100 % sanctioned, policy-bound models',
      value:  shadowRiskElim,
      color:  'red',
    },
    {
      label:  'Policy Liability Avoided',
      before: `${fmtPct(shadowRate)} of claims routed to unreviewed AI`,
      after:  'Every inference decision is policy-governed',
      value:  liabilityAvoided,
      color:  'orange',
    },
    {
      label:  'SLA Penalty Prevention',
      before: 'Breaches detected avg 4 h late — fines accumulate',
      after:  'Real-time escalation, breaches caught in < 5 min',
      value:  slaPenalties,
      color:  'yellow',
    },
    {
      label:  'Inference Cost Optimisation',
      before: 'No per-model cost visibility, over-spend unchecked',
      after:  '31 % spend reduction via sanctioned model routing',
      value:  inferenceSavings,
      color:  'blue',
    },
    {
      label:  'Compliance Audit Savings',
      before: '120 h/quarter manual audit prep, $150/hr analyst time',
      after:  'Full decision lineage — 8 h/quarter regulator readout',
      value:  auditSavings,
      color:  'indigo',
    },
  ]

  return { shadowModelsFound, shadowRiskElim, liabilityAvoided, slaPenalties,
           inferenceSavings, auditSavings, totalValue, netAnnual, roiPct,
           paybackMonths, curve, pillars }
}

// ─── sub-components ─────────────────────────────────────────────────────────

const COLORS = {
  red:    { bg: 'bg-red-50',    text: 'text-red-700',    border: 'border-red-200',    bar: '#ef4444' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', bar: '#f97316' },
  yellow: { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200', bar: '#eab308' },
  blue:   { bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200',   bar: '#3b82f6' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', bar: '#6366f1' },
}

function Slider({ label, min, max, step, value, onChange, format }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-600">{label}</span>
        <span className="font-semibold text-indigo-700">{format(value)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-indigo-600"
      />
      <div className="flex justify-between text-xs text-gray-400">
        <span>{format(min)}</span><span>{format(max)}</span>
      </div>
    </div>
  )
}

function BigStat({ icon: Icon, value, label, sub, color = 'indigo' }) {
  const c = { indigo: 'text-indigo-600 bg-indigo-50', green: 'text-green-600 bg-green-50', amber: 'text-amber-600 bg-amber-50' }
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 flex items-start gap-4">
      <div className={`p-3 rounded-lg ${c[color]}`}>
        <Icon size={22} />
      </div>
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-sm font-medium text-gray-700">{label}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  )
}

function PillarCard({ pillar, totalValue }) {
  const [open, setOpen] = useState(false)
  const c = COLORS[pillar.color]
  const pct = totalValue > 0 ? (pillar.value / totalValue) * 100 : 0

  return (
    <div className={`rounded-xl border ${c.border} ${c.bg} overflow-hidden`}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full px-5 py-4 flex items-center justify-between text-left"
      >
        <div className="flex items-center gap-3">
          <div className="text-sm font-semibold text-gray-800">{pillar.label}</div>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${c.bg} ${c.text} border ${c.border}`}>
            {fmt$(pillar.value)}/yr
          </span>
        </div>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>

      <div className="px-5 pb-1">
        <div className="h-2 bg-white/60 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, backgroundColor: COLORS[pillar.color].bar }} />
        </div>
        <div className="text-xs text-gray-500 mt-1 pb-2">{fmtPct(pct)} of total value</div>
      </div>

      {open && (
        <div className="px-5 pb-5 grid grid-cols-2 gap-3 text-sm">
          <div className="bg-red-50 border border-red-100 rounded-lg p-3">
            <div className="text-xs font-semibold text-red-600 mb-1">BEFORE GOVERNANCE</div>
            <div className="text-gray-700">{pillar.before}</div>
          </div>
          <div className="bg-green-50 border border-green-100 rounded-lg p-3">
            <div className="text-xs font-semibold text-green-600 mb-1">AFTER GOVERNANCE</div>
            <div className="text-gray-700">{pillar.after}</div>
          </div>
        </div>
      )}
    </div>
  )
}

const customTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-sm">
      <div className="font-semibold text-gray-700 mb-1">{label}</div>
      {payload.map(p => (
        <div key={p.name} className="flex justify-between gap-6">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium">{fmt$(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

// ─── main page ──────────────────────────────────────────────────────────────

export function RoiIntelligence() {
  const [claims,       setClaims]       = useState(50_000)
  const [claimValue,   setClaimValue]   = useState(450)
  const [shadowRate,   setShadowRate]   = useState(23)
  const [platformCost, setPlatformCost] = useState(120_000)

  const m = useMemo(
    () => calcModel(claims, claimValue, shadowRate, platformCost),
    [claims, claimValue, shadowRate, platformCost]
  )

  // live platform signals
  const { data: policies }   = useQuery({ queryKey: ['roi-policies'],   queryFn: () => governance.listPolicies(),     staleTime: 30_000 })
  const { data: auditData }  = useQuery({ queryKey: ['roi-audit'],      queryFn: () => audit.listEvents({ limit: 1 }), staleTime: 30_000 })
  const { data: incidents }  = useQuery({ queryKey: ['roi-incidents'],  queryFn: () => escalation.listIncidents({}),   staleTime: 30_000 })
  const { data: riskData }   = useQuery({ queryKey: ['roi-risk'],       queryFn: () => workflowGovernance.riskSummary(), staleTime: 30_000 })

  const activePolicies  = policies?.filter(p => p.status === 'active').length ?? '—'
  const openIncidents   = incidents?.filter(i => i.status === 'open').length   ?? '—'
  const highRiskWf      = riskData?.by_risk_level?.high ?? '—'

  return (
    <div className="space-y-8">

      {/* ── header ── */}
      <div className="bg-gradient-to-r from-indigo-900 to-indigo-700 rounded-2xl p-8 text-white">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold tracking-widest uppercase text-indigo-300 mb-2">
              Total ROA™ — Return on Automation Intelligence
            </div>
            <h1 className="text-3xl font-bold mb-2">Governance as a Financial Asset</h1>
            <p className="text-indigo-200 max-w-xl">
              AI automation is a financial position — not just a capability. This model
              quantifies what ungovernned automation costs versus what disciplined
              governance returns.
            </p>
          </div>
          <div className="text-right shrink-0 ml-8">
            <div className="text-xs text-indigo-300 mb-1">Scenario</div>
            <div className="text-lg font-semibold">Global Logistics Co.</div>
            <div className="text-indigo-200 text-sm">International Shipping Claims</div>
          </div>
        </div>

        {/* live platform signal strip */}
        <div className="mt-6 pt-6 border-t border-indigo-600 grid grid-cols-3 gap-6">
          <div>
            <div className="text-indigo-300 text-xs uppercase tracking-wide">Active Policies</div>
            <div className="text-2xl font-bold">{activePolicies}</div>
          </div>
          <div>
            <div className="text-indigo-300 text-xs uppercase tracking-wide">Open Incidents</div>
            <div className="text-2xl font-bold">{openIncidents}</div>
          </div>
          <div>
            <div className="text-indigo-300 text-xs uppercase tracking-wide">High-Risk Workflows</div>
            <div className="text-2xl font-bold">{highRiskWf}</div>
          </div>
        </div>
      </div>

      {/* ── interactive model ── */}
      <div className="grid grid-cols-3 gap-6">

        {/* sliders */}
        <div className="col-span-1 bg-white rounded-xl border border-gray-200 p-6 space-y-7">
          <div>
            <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-4">Your Variables</h2>
            <div className="space-y-6">
              <Slider
                label="Claims processed / month"
                min={5_000} max={500_000} step={5_000}
                value={claims} onChange={setClaims}
                format={n => n >= 1_000 ? `${(n/1_000).toFixed(0)}K` : n}
              />
              <Slider
                label="Average claim value"
                min={50} max={5_000} step={50}
                value={claimValue} onChange={setClaimValue}
                format={n => `$${n.toLocaleString()}`}
              />
              <Slider
                label="Shadow AI exposure rate"
                min={1} max={60} step={1}
                value={shadowRate} onChange={setShadowRate}
                format={n => `${n}%`}
              />
              <Slider
                label="Platform cost / year"
                min={30_000} max={500_000} step={10_000}
                value={platformCost} onChange={setPlatformCost}
                format={n => fmt$(n)}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 space-y-2 text-xs text-gray-500">
            <div className="flex justify-between">
              <span>Shadow models in production</span>
              <span className="font-semibold text-gray-700">{m.shadowModelsFound}</span>
            </div>
            <div className="flex justify-between">
              <span>Shadow claims / month</span>
              <span className="font-semibold text-gray-700">
                {Math.round(claims * shadowRate / 100).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Break-even month</span>
              <span className="font-semibold text-gray-700">
                {m.paybackMonths <= 12 ? `M${Math.ceil(m.paybackMonths)}` : '>12 mo'}
              </span>
            </div>
          </div>
        </div>

        {/* ROI numbers */}
        <div className="col-span-2 space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <BigStat
              icon={DollarSign} color="green"
              value={fmt$(m.totalValue)}
              label="Annual value created"
              sub="risk avoided + savings"
            />
            <BigStat
              icon={TrendingUp} color="indigo"
              value={`${m.roiPct >= 0 ? '+' : ''}${fmtPct(m.roiPct)}`}
              label="Return on investment"
              sub={`Net ${fmt$(m.netAnnual)}/yr`}
            />
            <BigStat
              icon={Clock} color="amber"
              value={m.paybackMonths <= 1 ? '< 1 mo' : `${m.paybackMonths.toFixed(1)} mo`}
              label="Payback period"
              sub="time to break-even"
            />
          </div>

          {/* value breakdown bar */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-4">
              Annual value by pillar
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart
                data={[{
                  name: 'Value',
                  'Shadow AI':  Math.round(m.shadowRiskElim),
                  'Policy':     Math.round(m.liabilityAvoided),
                  'SLA':        Math.round(m.slaPenalties),
                  'Inference':  Math.round(m.inferenceSavings),
                  'Audit':      Math.round(m.auditSavings),
                }]}
                layout="vertical"
                margin={{ left: 0, right: 8, top: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={fmt$} tick={{ fontSize: 11 }} />
                <YAxis type="category" hide />
                <Tooltip content={customTooltip} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Shadow AI"  stackId="a" fill={COLORS.red.bar}    radius={[0,0,0,0]} />
                <Bar dataKey="Policy"     stackId="a" fill={COLORS.orange.bar}  />
                <Bar dataKey="SLA"        stackId="a" fill={COLORS.yellow.bar}  />
                <Bar dataKey="Inference"  stackId="a" fill={COLORS.blue.bar}    />
                <Bar dataKey="Audit"      stackId="a" fill={COLORS.indigo.bar}  radius={[0,4,4,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── 12-month savings curve ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-bold text-gray-800">12-Month Cumulative Value</h2>
            <p className="text-xs text-gray-500 mt-0.5">Savings accumulate faster than platform cost from month {Math.ceil(m.paybackMonths)}</p>
          </div>
          <div className="flex gap-6 text-xs">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> Value created</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-gray-300 inline-block" /> Platform cost</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Net gain</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={m.curve} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={fmt$} tick={{ fontSize: 11 }} width={56} />
            <Tooltip content={customTooltip} />
            <Area type="monotone" dataKey="savings" name="Value created"  stroke="#6366f1" fill="#eef2ff" strokeWidth={2} />
            <Area type="monotone" dataKey="cost"    name="Platform cost"  stroke="#9ca3af" fill="#f9fafb" strokeWidth={1.5} strokeDasharray="4 3" />
            <Area type="monotone" dataKey="net"     name="Net gain"       stroke="#22c55e" fill="#f0fdf4" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── five pillars ── */}
      <div>
        <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-4">
          Five Governance Pillars — Before &amp; After
        </h2>
        <div className="space-y-3">
          {m.pillars.map(p => (
            <PillarCard key={p.label} pillar={p} totalValue={m.totalValue} />
          ))}
        </div>
      </div>

      {/* ── methodology note ── */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 text-xs text-gray-500 space-y-1">
        <div className="font-semibold text-gray-600 mb-2">Methodology — Total ROA™ Model</div>
        <div>Shadow AI risk: {m.shadowModelsFound} unsanctioned model{m.shadowModelsFound !== 1 ? 's' : ''} × $85K median remediation cost per incident (Gartner 2024)</div>
        <div>Policy liability: shadow claim volume × avg claim value × 15% regulatory liability rate (EU AI Act Article 9 exposure baseline)</div>
        <div>SLA penalties: scales from $364K/yr baseline at 50K claims/month (industry avg $3,500/breach, 2 breaches/week resolution lag)</div>
        <div>Inference optimisation: 31% cost reduction via sanctioned model routing (McKinsey 2024 AI Operations benchmark)</div>
        <div>Audit savings: 112 h/quarter reduction in manual prep at $150/hr analyst rate</div>
      </div>

    </div>
  )
}
