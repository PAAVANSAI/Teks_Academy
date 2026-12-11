import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ExamLobbyPage } from './pages/ExamLobbyPage';

const ActiveExamPage = lazy(() =>
  import('./pages/ActiveExamPage').then((m) => ({ default: m.ActiveExamPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Loading assessment portal...
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<ExamLobbyPage />} />
            <Route path="/exam/:examId" element={<ExamLobbyPage />} />
            <Route path="/exam/:examId/:subjectId" element={<ExamLobbyPage />} />
            <Route path="/exam/:examId/active" element={<ActiveExamPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/faculty" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
