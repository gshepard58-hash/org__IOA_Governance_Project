import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/Layout'
import { AdminLayout } from './components/AdminLayout'
import { Dashboard } from './pages/Dashboard'
import { Governance } from './pages/Governance'
import { AiInference } from './pages/AiInference'
import { WorkflowGovernance } from './pages/WorkflowGovernance'
import { RoiIntelligence } from './pages/RoiIntelligence'
import { Audit } from './pages/Audit'
import { Escalation } from './pages/Escalation'
import { Telemetry } from './pages/Telemetry'
import { TagAdmin } from './pages/admin/TagAdmin'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="governance"  element={<Governance />} />
            <Route path="inference"   element={<AiInference />} />
            <Route path="workflows"   element={<WorkflowGovernance />} />
            <Route path="roi"         element={<RoiIntelligence />} />
            <Route path="audit"       element={<Audit />} />
            <Route path="escalation"  element={<Escalation />} />
            <Route path="telemetry"   element={<Telemetry />} />

            {/* Administration section — add new admin pages as children here */}
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="tags" replace />} />
              <Route path="tags" element={<TagAdmin />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
