import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { WorkspaceProvider } from './contexts/WorkspaceContext.tsx';
import DashboardLayout from './layouts/DashboardLayout.tsx';
import AIAssistantPage from './pages/AIAssistantPage.tsx';
import AnalyticsPage from './pages/AnalyticsPage.tsx';
import ApprovalCenterPage from './pages/ApprovalCenterPage.tsx';
import AuthPage from './pages/AuthPage.tsx';
import CreateHandoverPage from './pages/CreateHandoverPage.tsx';
import DependencyMapPage from './pages/DependencyMapPage.tsx';
import HandoversPage from './pages/HandoversPage.tsx';
import KnowledgeArchivePage from './pages/KnowledgeArchivePage.tsx';
import KnowledgeCenterPage from './pages/KnowledgeCenterPage.tsx';
import KnowledgeGapPage from './pages/KnowledgeGapPage.tsx';
import LandingPage from './pages/LandingPage.tsx';
import OverviewPage from './pages/OverviewPage.tsx';
import SettingsPage from './pages/SettingsPage.tsx';
import SuccessorReadinessPage from './pages/SuccessorReadinessPage.tsx';
import TaskManagementPage from './pages/TaskManagementPage.tsx';

function ProtectedApp({ children }: { children: React.ReactNode }) {
  const { authReady, isAuthenticated, firebaseUser, isDemoMode } = useAuth();
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-[#64748B]">
        Initializing Handover AI...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  if (!isDemoMode && firebaseUser && !firebaseUser.emailVerified) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/app"
                element={
                  <ProtectedApp>
                    <DashboardLayout />
                  </ProtectedApp>
                }
              >
                <Route index element={<OverviewPage />} />
                <Route path="handovers" element={<HandoversPage />} />
                <Route path="create" element={<CreateHandoverPage />} />
                <Route path="knowledge" element={<KnowledgeCenterPage />} />
                <Route path="tasks" element={<TaskManagementPage />} />
                <Route path="gaps" element={<KnowledgeGapPage />} />
                <Route path="dependencies" element={<DependencyMapPage />} />
                <Route path="readiness" element={<SuccessorReadinessPage />} />
                <Route path="assistant" element={<AIAssistantPage />} />
                <Route path="approvals" element={<ApprovalCenterPage />} />
                <Route path="archive" element={<KnowledgeArchivePage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors />
        </WorkspaceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
