import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastHost } from './components/Layout';

// Public
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { LiveJobsPage } from './pages/public/LiveJobsPage';
import { JobDetailsPage } from './pages/public/JobDetailsPage';

// Candidate
import { CandidateDashboard } from './pages/candidate/CandidateDashboard';
import { CandidateProfilePage } from './pages/candidate/CandidateProfilePage';
import { SavedJobsPage } from './pages/candidate/SavedJobsPage';
import { ApplicationsPage } from './pages/candidate/ApplicationsPage';
import { ResumeAnalyzerPage } from './pages/candidate/ResumeAnalyzerPage';
import { ResumeBuilderPage } from './pages/candidate/ResumeBuilderPage';
import { MockTestPage } from './pages/candidate/MockTestPage';
import { VoiceInterviewPage } from './pages/candidate/VoiceInterviewPage';
import { CodingAssessmentPage } from './pages/candidate/CodingAssessmentPage';
import { CandidateScorecardPage } from './pages/candidate/CandidateScorecardPage';
import { LearningRoadmapPage } from './pages/candidate/LearningRoadmapPage';
import { CareerAssistantPage } from './pages/candidate/CareerAssistantPage';

// Recruiter
import { RecruiterDashboard } from './pages/recruiter/RecruiterDashboard';
import { CreateJobPage } from './pages/recruiter/CreateJobPage';
import { ManageJobsPage } from './pages/recruiter/ManageJobsPage';
import { ViewCandidatesPage } from './pages/recruiter/ViewCandidatesPage';
import { CandidateComparisonPage } from './pages/recruiter/CandidateComparisonPage';
import { InterviewSchedulingPage } from './pages/recruiter/InterviewSchedulingPage';
import { HiringAnalyticsPage } from './pages/recruiter/HiringAnalyticsPage';

// Admin
import { AdminDashboard } from './pages/admin/AdminDashboard';

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading SmartRecruit AI...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    const fallback =
      user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'recruiter'
        ? '/recruiter/dashboard'
        : '/candidate/dashboard';
    return <Navigate to={fallback} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/jobs" element={<LiveJobsPage />} />
          <Route path="/jobs/:id" element={<JobDetailsPage />} />

          {/* Candidate Portal */}
          <Route path="/candidate/dashboard" element={<ProtectedRoute roles={['candidate']}><CandidateDashboard /></ProtectedRoute>} />
          <Route path="/candidate/profile" element={<ProtectedRoute roles={['candidate']}><CandidateProfilePage /></ProtectedRoute>} />
          <Route path="/candidate/saved-jobs" element={<ProtectedRoute roles={['candidate']}><SavedJobsPage /></ProtectedRoute>} />
          <Route path="/candidate/applications" element={<ProtectedRoute roles={['candidate']}><ApplicationsPage /></ProtectedRoute>} />
          <Route path="/candidate/resume-analyzer" element={<ProtectedRoute roles={['candidate']}><ResumeAnalyzerPage /></ProtectedRoute>} />
          <Route path="/candidate/resume-builder" element={<ProtectedRoute roles={['candidate']}><ResumeBuilderPage /></ProtectedRoute>} />
          <Route path="/candidate/mock-test" element={<ProtectedRoute roles={['candidate']}><MockTestPage /></ProtectedRoute>} />
          <Route path="/candidate/voice-interview" element={<ProtectedRoute roles={['candidate']}><VoiceInterviewPage /></ProtectedRoute>} />
          <Route path="/candidate/coding" element={<ProtectedRoute roles={['candidate']}><CodingAssessmentPage /></ProtectedRoute>} />
          <Route path="/candidate/scorecard" element={<ProtectedRoute roles={['candidate']}><CandidateScorecardPage /></ProtectedRoute>} />
          <Route path="/candidate/roadmap" element={<ProtectedRoute roles={['candidate']}><LearningRoadmapPage /></ProtectedRoute>} />
          <Route path="/candidate/assistant" element={<ProtectedRoute roles={['candidate']}><CareerAssistantPage /></ProtectedRoute>} />

          {/* Recruiter Portal */}
          <Route path="/recruiter/dashboard" element={<ProtectedRoute roles={['recruiter']}><RecruiterDashboard /></ProtectedRoute>} />
          <Route path="/recruiter/jobs/create" element={<ProtectedRoute roles={['recruiter']}><CreateJobPage /></ProtectedRoute>} />
          <Route path="/recruiter/jobs" element={<ProtectedRoute roles={['recruiter']}><ManageJobsPage /></ProtectedRoute>} />
          <Route path="/recruiter/candidates" element={<ProtectedRoute roles={['recruiter']}><ViewCandidatesPage /></ProtectedRoute>} />
          <Route path="/recruiter/compare" element={<ProtectedRoute roles={['recruiter']}><CandidateComparisonPage /></ProtectedRoute>} />
          <Route path="/recruiter/interviews" element={<ProtectedRoute roles={['recruiter']}><InterviewSchedulingPage /></ProtectedRoute>} />
          <Route path="/recruiter/analytics" element={<ProtectedRoute roles={['recruiter']}><HiringAnalyticsPage /></ProtectedRoute>} />

          {/* Admin Portal */}
          <Route path="/admin/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastHost />
      </BrowserRouter>
    </AuthProvider>
  );
}
