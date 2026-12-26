import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth, type UserRole } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { ToastProvider } from './components/ui';
import { LandingPage } from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import {
  CandidateDashboardPage,
  CandidateProfilePage,
  ResumeAnalysisReportPage,
  ResumeUploadPage,
} from './pages/CandidateCorePages';
import {
  InterviewHistoryPage,
  InterviewReportPage,
  InterviewRoomPage,
  InterviewSetupPage,
  VoiceInterviewPage,
} from './pages/InterviewPages';
import {
  CodingInterviewPage,
  SystemDesignWorkspacePage,
} from './pages/AssessmentWorkspaces';
import {
  InterviewDNAPage,
  JobMatchingPage,
  LearningCoachPage,
  NotificationsPage,
  SettingsPrivacyPage,
  SkillKnowledgeGraphPage,
} from './pages/IntelligencePages';
import {
  RecruiterCandidatesPage,
  RecruiterDashboardPage,
  RecruiterJobsPage,
  RecruiterReviewsPage,
  RecruiterSchedulePage,
} from './pages/RecruiterPages';
import {
  AdminAnalyticsPage,
  AdminAuditLogsPage,
  AdminDashboardPage,
  AdminEvaluationConfigPage,
  AdminKnowledgeBasePage,
  AdminModelsPage,
  AdminQuestionsPage,
} from './pages/AdminPages';

function ProtectedWorkspace({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'ADMIN' ? '/admin' : user.role === 'RECRUITER' ? '/recruiter' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Pages */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Candidate & Assessment Workspace */}
              <Route path="/dashboard" element={<ProtectedWorkspace><CandidateDashboardPage /></ProtectedWorkspace>} />
              <Route path="/profile" element={<ProtectedWorkspace><CandidateProfilePage /></ProtectedWorkspace>} />
              <Route path="/resume/upload" element={<ProtectedWorkspace><ResumeUploadPage /></ProtectedWorkspace>} />
              <Route path="/resume/report" element={<ProtectedWorkspace><ResumeAnalysisReportPage /></ProtectedWorkspace>} />
              <Route path="/interview/setup" element={<ProtectedWorkspace><InterviewSetupPage /></ProtectedWorkspace>} />
              <Route path="/interview/:id" element={<ProtectedWorkspace><InterviewRoomPage /></ProtectedWorkspace>} />
              <Route path="/voice-interview" element={<ProtectedWorkspace><VoiceInterviewPage /></ProtectedWorkspace>} />
              <Route path="/coding" element={<ProtectedWorkspace><CodingInterviewPage /></ProtectedWorkspace>} />
              <Route path="/system-design" element={<ProtectedWorkspace><SystemDesignWorkspacePage /></ProtectedWorkspace>} />
              <Route path="/dna" element={<ProtectedWorkspace><InterviewDNAPage /></ProtectedWorkspace>} />
              <Route path="/skill-graph" element={<ProtectedWorkspace><SkillKnowledgeGraphPage /></ProtectedWorkspace>} />
              <Route path="/interviews" element={<ProtectedWorkspace><InterviewHistoryPage /></ProtectedWorkspace>} />
              <Route path="/reports" element={<ProtectedWorkspace><InterviewHistoryPage reportsOnly /></ProtectedWorkspace>} />
              <Route path="/reports/:interviewId" element={<ProtectedWorkspace><InterviewReportPage /></ProtectedWorkspace>} />
              <Route path="/learning" element={<ProtectedWorkspace><LearningCoachPage /></ProtectedWorkspace>} />
              <Route path="/jobs" element={<ProtectedWorkspace><JobMatchingPage /></ProtectedWorkspace>} />
              <Route path="/notifications" element={<ProtectedWorkspace><NotificationsPage /></ProtectedWorkspace>} />
              <Route path="/settings" element={<ProtectedWorkspace><SettingsPrivacyPage /></ProtectedWorkspace>} />
              <Route path="/privacy" element={<ProtectedWorkspace><SettingsPrivacyPage /></ProtectedWorkspace>} />

            {/* Recruiter Portal (22–26) */}
            <Route
              path="/recruiter"
              element={
                <ProtectedWorkspace allowedRoles={['RECRUITER', 'ADMIN']}>
                  <RecruiterDashboardPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/recruiter/jobs"
              element={
                <ProtectedWorkspace allowedRoles={['RECRUITER', 'ADMIN']}>
                  <RecruiterJobsPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/recruiter/candidates"
              element={
                <ProtectedWorkspace allowedRoles={['RECRUITER', 'ADMIN']}>
                  <RecruiterCandidatesPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/recruiter/schedule"
              element={
                <ProtectedWorkspace allowedRoles={['RECRUITER', 'ADMIN']}>
                  <RecruiterSchedulePage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/recruiter/reviews"
              element={
                <ProtectedWorkspace allowedRoles={['RECRUITER', 'ADMIN']}>
                  <RecruiterReviewsPage />
                </ProtectedWorkspace>
              }
            />

            {/* Admin Governance Portal (27–34) */}
            <Route
              path="/admin"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminDashboardPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/questions"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminQuestionsPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/knowledge"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminKnowledgeBasePage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/models"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminModelsPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/evaluation"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminEvaluationConfigPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminAnalyticsPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <AdminAuditLogsPage />
                </ProtectedWorkspace>
              }
            />
            <Route
              path="/admin/privacy"
              element={
                <ProtectedWorkspace allowedRoles={['ADMIN']}>
                  <SettingsPrivacyPage />
                </ProtectedWorkspace>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
