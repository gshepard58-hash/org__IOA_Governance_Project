import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Governance } from './pages/Governance'
import { AiInference } from './pages/AiInference'
import { WorkflowGovernance } from './pages/WorkflowGovernance'
import { RoiIntelligence } from './pages/RoiIntelligence'
import { Audit } from './pages/Audit'
import { Escalation } from './pages/Escalation'
import { Telemetry } from './pages/Telemetry'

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
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
