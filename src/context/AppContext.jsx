import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  INITIAL_CANDIDATES,
  INITIAL_INTERVIEWS,
  INITIAL_JOBS,
  INITIAL_SETTINGS,
} from '../data/seedData';
import { computeWeightedScore } from '../utils/aiMatcher';

const STORAGE_KEY = 'talentpulse_ai_state_v1';

const AVATAR_PALETTES = [
  { bg: '#e0e7ff', color: '#3730a3' },
  { bg: '#d1fae5', color: '#065f46' },
  { bg: '#fef3c7', color: '#92400e' },
  { bg: '#dbeafe', color: '#1e40af' },
  { bg: '#fce7f3', color: '#9d174d' },
  { bg: '#ede9fe', color: '#5b21b6' },
];

function getInitials(name) {
  return (name || 'NA')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const persisted = loadPersistedState();

  const [jobs, setJobs] = useState(persisted?.jobs || INITIAL_JOBS);
  const [candidates, setCandidates] = useState(persisted?.candidates || INITIAL_CANDIDATES);
  const [interviews, setInterviews] = useState(persisted?.interviews || INITIAL_INTERVIEWS);
  const [settings, setSettings] = useState(persisted?.settings || INITIAL_SETTINGS);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ jobs, candidates, interviews, settings })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [jobs, candidates, interviews, settings]);

  const addToast = useCallback((message, tone = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Re-score candidate dynamically based on current settings weights
  const getCandidateScore = useCallback(
    (candidate) => {
      if (!candidate?.scoreBreakdown) return candidate?.matchScore ?? 0;
      return computeWeightedScore(candidate.scoreBreakdown, settings.weights);
    },
    [settings.weights]
  );

  // Jobs CRUD
  const addJob = useCallback(
    (jobData) => {
      const newJob = {
        ...jobData,
        id: `job-${Date.now()}`,
        status: jobData.status || 'Open',
        postedAt: new Date().toISOString().slice(0, 10),
      };
      setJobs((prev) => [newJob, ...prev]);
      addToast(`Published role "${newJob.title}"`);
      return newJob;
    },
    [addToast]
  );

  const toggleJobStatus = useCallback(
    (jobId) => {
      setJobs((prev) =>
        prev.map((job) => {
          if (job.id !== jobId) return job;
          const next = job.status === 'Open' ? 'Paused' : 'Open';
          addToast(`"${job.title}" marked as ${next}`, 'info');
          return { ...job, status: next };
        })
      );
    },
    [addToast]
  );

  const deleteJob = useCallback(
    (jobId) => {
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      addToast('Job posting removed', 'danger');
    },
    [addToast]
  );

  // Candidates CRUD
  const addCandidate = useCallback(
    (candData) => {
      const palette = AVATAR_PALETTES[Math.floor(Math.random() * AVATAR_PALETTES.length)];
      const newCandidate = {
        id: `cand-${Date.now()}`,
        initials: getInitials(candData.name),
        avatarBg: palette.bg,
        avatarColor: palette.color,
        phone: candData.phone || 'Not provided',
        location: candData.location || 'Remote',
        company: candData.company || 'Independent',
        appliedAt: new Date().toISOString().slice(0, 10),
        stage: candData.stage || 'Screening',
        education: candData.education || 'Not specified',
        notes: [],
        ...candData,
      };
      setCandidates((prev) => [newCandidate, ...prev]);
      addToast(`Added ${newCandidate.name} to pipeline`);
      return newCandidate;
    },
    [addToast]
  );

  const updateCandidateStage = useCallback(
    (candidateId, nextStage) => {
      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          addToast(`${c.name} moved to ${nextStage}`, 'info');
          return { ...c, stage: nextStage };
        })
      );
    },
    [addToast]
  );

  const addCandidateNote = useCallback(
    (candidateId, text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setCandidates((prev) =>
        prev.map((c) => {
          if (c.id !== candidateId) return c;
          return {
            ...c,
            notes: [
              {
                id: `n-${Date.now()}`,
                author: settings.recruiterName || 'Recruiter',
                date: new Date().toISOString().slice(0, 10),
                text: trimmed,
              },
              ...(c.notes || []),
            ],
          };
        })
      );
      addToast('Recruiter note saved');
    },
    [addToast, settings.recruiterName]
  );

  // Interviews CRUD
  const addInterview = useCallback(
    (data) => {
      const newInterview = {
        id: `int-${Date.now()}`,
        status: 'Scheduled',
        rating: null,
        ...data,
      };
      setInterviews((prev) => [newInterview, ...prev]);
      addToast('Interview scheduled');
      return newInterview;
    },
    [addToast]
  );

  const completeInterview = useCallback(
    (interviewId, rating, notes) => {
      setInterviews((prev) =>
        prev.map((item) =>
          item.id === interviewId
            ? { ...item, status: 'Completed', rating, notes: notes || item.notes }
            : item
        )
      );
      addToast('Interview scorecard submitted');
    },
    [addToast]
  );

  const deleteInterview = useCallback(
    (interviewId) => {
      setInterviews((prev) => prev.filter((item) => item.id !== interviewId));
      addToast('Interview cancelled', 'danger');
    },
    [addToast]
  );

  // Settings
  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => ({
        ...prev,
        ...patch,
        weights: patch.weights ? { ...prev.weights, ...patch.weights } : prev.weights,
        notifications: patch.notifications
          ? { ...prev.notifications, ...patch.notifications }
          : prev.notifications,
      }));
    },
    []
  );

  const resetDemoData = useCallback(() => {
    setJobs(INITIAL_JOBS);
    setCandidates(INITIAL_CANDIDATES);
    setInterviews(INITIAL_INTERVIEWS);
    setSettings(INITIAL_SETTINGS);
    localStorage.removeItem(STORAGE_KEY);
    addToast('Demo data restored to defaults', 'info');
  }, [addToast]);

  return (
    <AppContext.Provider
      value={{
        jobs,
        candidates,
        interviews,
        settings,
        toasts,
        addToast,
        dismissToast,
        getCandidateScore,
        addJob,
        toggleJobStatus,
        deleteJob,
        addCandidate,
        updateCandidateStage,
        addCandidateNote,
        addInterview,
        completeInterview,
        deleteInterview,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
