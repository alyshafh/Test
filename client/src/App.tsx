import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Prospects from './pages/Prospects';
import Pipeline from './pages/Pipeline';
import Activities from './pages/Activities';
import Settings from './pages/Settings';
import ComingSoon from './pages/ComingSoon';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="prospects" element={<Prospects />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="activities" element={<Activities />} />
          <Route
            path="weekly-planner"
            element={
              <ComingSoon
                title="Weekly Planner"
                description="A guided weekly planner that recommends priorities from your pipeline and follow-ups is planned for a later phase."
              />
            }
          />
          <Route
            path="marketing-hub"
            element={
              <ComingSoon
                title="Marketing Hub"
                description="Campaign planning, a content calendar and LinkedIn post drafting arrive in a later phase."
              />
            }
          />
          <Route
            path="ai-advisor"
            element={
              <ComingSoon
                title="AI Business Advisor"
                description="AI-powered analysis of your recorded business data, built only from real information you enter, arrives in a later phase."
              />
            }
          />
          <Route
            path="reports"
            element={
              <ComingSoon
                title="Reports"
                description="Detailed MRR/GP reporting, conversion rates and trend analysis arrive in a later phase."
              />
            }
          />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
