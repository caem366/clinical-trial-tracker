import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import ComparisonTable from './components/ComparisonTable';
import Dashboard from './components/Dashboard';
import WatchlistDiffs from './components/WatchlistDiffs';
import {
  canUseFirebaseWatchlist,
  deleteWatchlistTrial,
  getSavedWatchlist,
  saveWatchlistTrial,
  updateWatchlistTrial
} from './services/watchlistService';
import { compareTrialSnapshots, createTrialSnapshot, hasSnapshotChanges } from './utils/trialSnapshot';
import { getTrialStatusClassName } from './utils/statusStyles';
import './App.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const SEARCH_LIMIT = 6;
const ENABLE_TEAM_TEST_USER = import.meta.env.DEV;
const TEAM_TEST_SESSION_KEY = 'ctt_team_test_session';
const teamTestSession = {
  user: {
    id: 'team-test-user',
    email: 'team-test@trialfinder.local',
    created_at: '2026-08-04T00:00:00.000Z',
    user_metadata: {
      full_name: 'Team Tester'
    },
    app_metadata: {
      provider: 'local-test'
    }
  }
};

function readTeamTestSession() {
  const storedSession = localStorage.getItem(TEAM_TEST_SESSION_KEY);
  if (!storedSession) {
    return null;
  }

  try {
    return JSON.parse(storedSession);
  } catch {
    return teamTestSession;
  }
}

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authScreen, setAuthScreen] = useState('landing');
  const [authMode, setAuthMode] = useState('login');

  const [activeView, setActiveView] = useState('home');
  const [trials, setTrials] = useState([]);
  const [status, setStatus] = useState('Search to see matching trials.');
  const [loading, setLoading] = useState(false);
  const [quickCondition, setQuickCondition] = useState('');
  

  const [savedTrials, setSavedTrials] = useState({});
  const [recentSearches, setRecentSearches] = useState([]);
  const [latestStats, setLatestStats] = useState({ total: 0, recruiting: 0 });
  const [accountPrefs, setAccountPrefs] = useState({
    emailNotifications: false,
    darkMode: false,
    notificationEmail: ''
  });
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    email: '',
    password: ''
  });

  const [patientProfile, setPatientProfile] = useState({
  condition: 'breast cancer',
  age: 54,
  sex: 'Female',
  country: 'United States',
  city: 'Boston',
  maxTravelMiles: 100,
  phasePreference: ['PHASE2', 'PHASE3'],
  biomarkers: ['HER2 positive'],
  priorTreatments: ['chemotherapy'],
  keywords: ['metastatic']
});

  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');
  const [selectedFavorite, setSelectedFavorite] = useState(null);
  const [favoriteSummaryLoadingId, setFavoriteSummaryLoadingId] = useState('');
  const [favoriteSummaryError, setFavoriteSummaryError] = useState('');
  const [updateCheckLoadingId, setUpdateCheckLoadingId] = useState('');
  const [updateCheckAllLoading, setUpdateCheckAllLoading] = useState(false);
  const [updateCheckNotice, setUpdateCheckNotice] = useState('');
  const [selectedComparisonIds, setSelectedComparisonIds] = useState([]);
  const [comparisonLoadingIds, setComparisonLoadingIds] = useState([]);

  const savedTrialsCount = Object.keys(savedTrials).length;
  const savedTrialsList = useMemo(() => Object.values(savedTrials), [savedTrials]);
  const updatedSavedTrials = useMemo(
    () => savedTrialsList.filter((trial) => trial.hasUpdate),
    [savedTrialsList]
  );
  const selectedComparisonTrials = useMemo(
    () => selectedComparisonIds.map((nctId) => savedTrials[nctId]).filter(Boolean),
    [selectedComparisonIds, savedTrials]
  );

  const userId = session?.user?.id || 'anonymous';
  const savedKey = `ctt_saved_trials_${userId}`;
  const recentKey = `ctt_recent_searches_${userId}`;
  const prefsKey = `ctt_account_prefs_${userId}`;

  useEffect(() => {
    const storedTeamTestSession = readTeamTestSession();
    if (storedTeamTestSession) {
      setSession(storedTeamTestSession);
      setAuthLoading(false);
      return;
    }

    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error(error);
        setAuthError(error.message);
      }
      if (data.session) {
        setAuthScreen('landing');
      }
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession) {
        setAuthScreen('landing');
        setAuthError('');
        setAuthNotice('');
      }
      setSession(nextSession ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const nextRecent = readJSON(recentKey, []);
    const nextPrefs = readJSON(prefsKey, {
      emailNotifications: false,
      darkMode: false,
      notificationEmail: ''
    });
    setRecentSearches(nextRecent);
    setAccountPrefs(nextPrefs);
  }, [savedKey, recentKey, prefsKey]);

  useEffect(() => {
    let cancelled = false;

    if (canUseFirebaseWatchlist() && session?.user?.id) {
      getSavedWatchlist(userId)
        .then((records) => {
          if (!cancelled) {
            setSavedTrials(records);
          }
        })
        .catch((error) => {
          console.error(error);
          if (!cancelled) {
            setFavoriteSummaryError('Could not load Firebase watchlist. Showing local saved trials.');
            setSavedTrials(readJSON(savedKey, {}));
          }
        });
    } else {
      setSavedTrials(readJSON(savedKey, {}));
    }

    return () => {
      cancelled = true;
    };
  }, [savedKey, session?.user?.id, userId]);

  useEffect(() => {
    if (!canUseFirebaseWatchlist()) {
      writeJSON(savedKey, savedTrials);
    }
  }, [savedKey, savedTrials]);

  useEffect(() => {
    setSelectedComparisonIds((previous) => previous.filter((nctId) => Boolean(savedTrials[nctId])));
  }, [savedTrials]);

  useEffect(() => {
    if (activeView !== 'compare' || selectedComparisonIds.length === 0) {
      return;
    }

    const missingIds = selectedComparisonIds.filter((nctId) => {
      const trial = savedTrials[nctId];
      return trial?.nctId && trial.nctId !== 'Unavailable' && needsComparisonHydration(trial);
    });

    if (missingIds.length === 0) {
      return;
    }

    let cancelled = false;
    setComparisonLoadingIds(missingIds);

    Promise.all(
      missingIds.map((nctId) =>
        fetchTrialByNctId(nctId)
          .then((study) => (study ? buildSavedTrialRecord(study) : null))
          .then((latest) => ({ nctId, latest }))
          .catch((error) => {
            console.error(error);
            return { nctId, latest: null };
          })
      )
    ).then((results) => {
      if (cancelled) {
        return;
      }

      setSavedTrials((previous) => {
        const next = { ...previous };
        let changed = false;

        results.forEach(({ nctId, latest }) => {
          if (!latest || !next[nctId]) {
            return;
          }

          changed = true;
          next[nctId] = {
            ...next[nctId],
            ...latest,
            lastCheckedAt: next[nctId].lastCheckedAt,
            hasUpdate: next[nctId].hasUpdate,
            updateReason: next[nctId].updateReason
          };
        });

        return changed ? next : previous;
      });

      setComparisonLoadingIds([]);
    });

    return () => {
      cancelled = true;
    };
  }, [activeView, selectedComparisonIds, savedTrials]);

  useEffect(() => {
    writeJSON(recentKey, recentSearches);
  }, [recentKey, recentSearches]);

  useEffect(() => {
    writeJSON(prefsKey, accountPrefs);
  }, [prefsKey, accountPrefs]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', accountPrefs.darkMode ? 'dark' : 'light');
  }, [accountPrefs.darkMode]);

  useEffect(() => {
    const email = session?.user?.email || '';
    if (!email) {
      return;
    }

    setAccountPrefs((previous) =>
      previous.notificationEmail ? previous : { ...previous, notificationEmail: email }
    );
  }, [session?.user?.email]);

  useEffect(() => {
    if (!session?.user) {
      return;
    }

    setProfileForm({
      fullName: session.user.user_metadata?.full_name || '',
      email: session.user.email || '',
      password: ''
    });
    setProfileNotice('');
    setProfileError('');
  }, [session?.user?.id, session?.user?.email, session?.user?.user_metadata?.full_name]);

  const handleSearch = async (formValues, fromQuick = false) => {
    const cleanCondition = (formValues.condition || '').trim();
    const cleanCountry = (formValues.country || '').trim();
    const cleanStateRegion = (formValues.stateRegion || '').trim();
    const cleanCity = (formValues.city || '').trim();
    const cleanStatus = (formValues.status || '').trim();

    if (!cleanCondition && !cleanCountry && !cleanStateRegion && !cleanCity && !cleanStatus) {
      setStatus('Please enter condition, address fields, or status to search.');
      return;
    }

    setLoading(true);
    setStatus('Loading trial data...');
    setTrials([]);

    try {
      const studies = await fetchTrials(cleanCondition);
      const filtered = filterStudies(
        studies,
        cleanCountry,
        cleanStateRegion,
        cleanCity,
        cleanStatus
      );
      const recruitingCount = countRecruiting(filtered);

      setTrials(filtered);
      setLatestStats({ total: filtered.length, recruiting: recruitingCount });

      if (filtered.length === 0) {
        setStatus('No trials found for the selected condition/location.');
      } else {
        setStatus(
          `Showing ${filtered.length} trial${filtered.length === 1 ? '' : 's'} (${recruitingCount} recruiting).`
        );
      }

      setRecentSearches((previous) => {
        const nextEntry = {
          condition: cleanCondition,
          country: cleanCountry,
          stateRegion: cleanStateRegion,
          city: cleanCity,
          status: cleanStatus,
          total: filtered.length,
          recruiting: recruitingCount,
          ts: new Date().toISOString()
        };

        const deduped = previous.filter(
          (item) =>
            item.condition.toLowerCase() !== cleanCondition.toLowerCase() ||
            item.country.toLowerCase() !== cleanCountry.toLowerCase() ||
            (item.stateRegion || '').toLowerCase() !== cleanStateRegion.toLowerCase() ||
            item.city.toLowerCase() !== cleanCity.toLowerCase() ||
            (item.status || '').toLowerCase() !== cleanStatus.toLowerCase()
        );

        return [nextEntry, ...deduped].slice(0, SEARCH_LIMIT);
      });

      if (fromQuick) {
        setQuickCondition('');
      }
      setActiveView('search');
    } catch (error) {
      console.error(error);
      setStatus('Unable to fetch trials right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onQuickSearch = (event) => {
    event.preventDefault();
    handleSearch({ condition: quickCondition }, true);
  };

  const signInWithGoogle = async () => {
    if (!supabase) {
      return;
    }

    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) {
      setAuthError(error.message);
      setAuthBusy(false);
    }
  };

  const signInWithTeamTestUser = () => {
    localStorage.setItem(TEAM_TEST_SESSION_KEY, JSON.stringify(teamTestSession));
    setSession(teamTestSession);
    setAuthScreen('landing');
    setAuthError('');
    setAuthNotice('');
    setActiveView('home');
  };

  const signInWithEmail = async (email, password) => {
    if (!supabase) {
      return;
    }

    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) {
      setAuthError(error.message);
    }

    setAuthBusy(false);
  };

  const registerWithEmail = async (name, email, password) => {
    if (!supabase) {
      return;
    }

    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: name.trim()
        }
      }
    });

    if (error) {
      setAuthError(error.message);
      setAuthBusy(false);
      return;
    }

    if (!data.session) {
      setAuthNotice('Registration successful. Check your email to confirm your account, then log in.');
      setAuthScreen('auth');
      setAuthMode('login');
    }

    setAuthBusy(false);
  };

  const signOut = async () => {
    if (session?.user?.id === teamTestSession.user.id) {
      localStorage.removeItem(TEAM_TEST_SESSION_KEY);
      setSession(null);
      setActiveView('home');
      setAuthScreen('landing');
      setAuthError('');
      setAuthNotice('');
      return;
    }

    if (!supabase) {
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      return;
    }

    setActiveView('home');
    setAuthScreen('landing');
    setAuthError('');
    setAuthNotice('');
  };

  const toggleSaveTrial = async (trial) => {
    const nctId = trial.protocolSection?.identificationModule?.nctId;
    if (!nctId) {
      return;
    }

    setFavoriteSummaryError('');

    try {
      if (savedTrials[nctId]) {
        if (canUseFirebaseWatchlist() && session?.user?.id) {
          await deleteWatchlistTrial(userId, nctId);
        }

        setSavedTrials((previous) => {
          const next = { ...previous };
          delete next[nctId];
          return next;
        });
        return;
      }

      const record = buildSavedTrialRecord(trial);
      if (canUseFirebaseWatchlist() && session?.user?.id) {
        await saveWatchlistTrial(userId, record);
      }

      setSavedTrials((previous) => ({
        ...previous,
        [nctId]: record
      }));
    } catch (error) {
      console.error(error);
      setFavoriteSummaryError('Could not update the saved watchlist.');
    }
  };

  const isSavedTrial = (trial) => {
    const nctId = trial.protocolSection?.identificationModule?.nctId;
    return Boolean(nctId && savedTrials[nctId]);
  };

  const deleteSavedTrial = async (nctId) => {
    setFavoriteSummaryError('');

    try {
      if (canUseFirebaseWatchlist() && session?.user?.id) {
        await deleteWatchlistTrial(userId, nctId);
      }

      setSavedTrials((previous) => {
        if (!previous[nctId]) {
          return previous;
        }

        const next = { ...previous };
        delete next[nctId];
        return next;
      });
    } catch (error) {
      console.error(error);
      setFavoriteSummaryError('Could not delete the saved trial.');
    }
  };

  const toggleComparisonTrial = (nctId) => {
    setSelectedComparisonIds((previous) => {
      if (previous.includes(nctId)) {
        return previous.filter((id) => id !== nctId);
      }

      if (previous.length >= 3) {
        return previous;
      }

      return [...previous, nctId];
    });
  };

  const openFavoriteDetails = async (trial) => {
    setSelectedFavorite(trial);
    setFavoriteSummaryError('');

    if (trial.summary || !trial.nctId || trial.nctId === 'Unavailable') {
      return;
    }

    setFavoriteSummaryLoadingId(trial.nctId);

    try {
      const study = await fetchTrialByNctId(trial.nctId);
      const summary = extractStudySummary(study) || 'Summary not provided for this trial.';

      setSavedTrials((previous) => {
        const current = previous[trial.nctId];
        if (!current) {
          return previous;
        }

        return {
          ...previous,
          [trial.nctId]: {
            ...current,
            summary
          }
        };
      });

      setSelectedFavorite((previous) =>
        previous?.nctId === trial.nctId ? { ...previous, summary } : previous
      );
    } catch (error) {
      console.error(error);
      setFavoriteSummaryError('Could not load summary for this saved trial.');
    } finally {
      setFavoriteSummaryLoadingId('');
    }
  };

  const refreshSavedTrialUpdate = async (trial) => {
    if (!trial?.nctId || trial.nctId === 'Unavailable') {
      return { hasUpdate: false, trial: null };
    }

    setFavoriteSummaryError('');
    setUpdateCheckLoadingId(trial.nctId);

    try {
      const study = await fetchTrialByNctId(trial.nctId);
      if (!study) {
        throw new Error('Study not found');
      }

      const latest = buildSavedTrialRecord(study);
      const previousSnapshot = trial.snapshot || createTrialSnapshot(trial);
      const currentSnapshot = createTrialSnapshot(study);
      const updateDifferences = compareTrialSnapshots(previousSnapshot, currentSnapshot);
      const hasUpdate = hasSnapshotChanges(updateDifferences);
      const reason = hasUpdate
        ? updateDifferences
            .map((difference) => `${difference.label}: ${difference.previous} -> ${difference.current}`)
            .join(' | ')
        : 'No trial changes detected';
      const checkedAt = new Date().toISOString();
      const updatedTrial = {
        ...trial,
        ...latest,
        snapshot: currentSnapshot,
        previousSnapshot,
        lastCheckedAt: checkedAt,
        hasUpdate,
        updateReason: reason,
        updateDifferences
      };

      if (canUseFirebaseWatchlist() && session?.user?.id) {
        await updateWatchlistTrial(userId, trial.nctId, updatedTrial);
      }

      setSavedTrials((previous) => {
        const current = previous[trial.nctId];
        if (!current) {
          return previous;
        }

        return {
          ...previous,
          [trial.nctId]: {
            ...current,
            ...updatedTrial
          }
        };
      });

      setSelectedFavorite((previous) => {
        if (previous?.nctId !== trial.nctId) {
          return previous;
        }

        return {
          ...previous,
          ...updatedTrial
        };
      });

      return {
        hasUpdate,
        trial: updatedTrial
      };
    } catch (error) {
      console.error(error);
      setFavoriteSummaryError('Could not check updates for this trial.');
      return { hasUpdate: false, trial: null };
    } finally {
      setUpdateCheckLoadingId('');
    }
  };

  const sendTrialUpdateEmailReport = (trialsForEmail) => {
    const targetEmail = (accountPrefs.notificationEmail || session?.user?.email || '').trim();
    if (!targetEmail) {
      setUpdateCheckNotice('Add a notification email in Account before sending update emails.');
      return;
    }

    const candidates = Array.isArray(trialsForEmail) ? trialsForEmail : [];
    const changed = candidates.filter((trial) => trial?.hasUpdate);
    if (changed.length === 0) {
      setUpdateCheckNotice('No trial updates to include in email.');
      return;
    }

    const { subject, body } = buildEmailUpdateDraft(changed);
    const mailto = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
    setUpdateCheckNotice(`Opened email draft for ${changed.length} trial update${changed.length === 1 ? '' : 's'}.`);
  };

  const checkAllSavedTrialUpdates = async () => {
    const trialsToCheck = Object.values(savedTrials).filter(
      (trial) => trial?.nctId && trial.nctId !== 'Unavailable'
    );
    if (trialsToCheck.length === 0) {
      setUpdateCheckNotice('No saved trials available to check.');
      return;
    }

    setUpdateCheckAllLoading(true);
    setUpdateCheckNotice('');

    let updatedCount = 0;
    const changedTrials = [];
    for (const trial of trialsToCheck) {
      const result = await refreshSavedTrialUpdate(trial);
      if (result.hasUpdate) {
        updatedCount += 1;
        changedTrials.push(result.trial);
      }
    }

    setUpdateCheckNotice(
      updatedCount > 0
        ? `${updatedCount} saved trial${updatedCount === 1 ? '' : 's'} updated.`
        : 'All saved trials are up to date.'
    );

    if (updatedCount > 0 && accountPrefs.emailNotifications) {
      sendTrialUpdateEmailReport(changedTrials);
    }

    setUpdateCheckAllLoading(false);
  };

  const updateProfile = async (event) => {
    event.preventDefault();

    if (!session?.user) {
      return;
    }

    const fullName = profileForm.fullName.trim();
    const email = profileForm.email.trim();
    const password = profileForm.password;

    const currentName = session.user.user_metadata?.full_name || '';
    const updates = {};

    if (fullName !== currentName) {
      updates.data = {
        ...session.user.user_metadata,
        full_name: fullName
      };
    }

    if (email && email !== session.user.email) {
      updates.email = email;
    }

    if (password) {
      updates.password = password;
    }

    if (Object.keys(updates).length === 0) {
      setProfileNotice('No profile changes to save.');
      setProfileError('');
      return;
    }

    setProfileBusy(true);
    setProfileNotice('');
    setProfileError('');

    if (session.user.id === teamTestSession.user.id) {
      const nextUser = {
        ...session.user,
        email: email || session.user.email,
        user_metadata: {
          ...session.user.user_metadata,
          full_name: fullName
        }
      };

      const nextSession = { ...session, user: nextUser };
      localStorage.setItem(TEAM_TEST_SESSION_KEY, JSON.stringify(nextSession));
      setSession(nextSession);
      setProfileForm((previous) => ({ ...previous, password: '' }));
      setProfileNotice('Team test profile updated locally.');
      setProfileBusy(false);
      return;
    }

    if (!supabase) {
      setProfileError('Supabase is not configured for profile updates.');
      setProfileBusy(false);
      return;
    }

    const { data, error } = await supabase.auth.updateUser(updates);

    if (error) {
      setProfileError(error.message);
      setProfileBusy(false);
      return;
    }

    if (data?.user) {
      setSession((previous) => (previous ? { ...previous, user: data.user } : previous));
    }

    setProfileForm((previous) => ({ ...previous, password: '' }));
    setProfileNotice(
      updates.email
        ? 'Profile updated. Confirm your new email from your inbox to finalize the change.'
        : 'Profile updated successfully.'
    );
    setProfileBusy(false);
  };

  if (!supabase) {
    return (
      <>
        <PublicLanding
          onSignIn={() => {}}
          showNav
          authError="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable login."
          buttonLabel="Login"
          disabled
        />
        <AppFooter />
      </>
    );
  }

  if (authLoading) {
    return (
      <>
        <main className="auth-shell">
          <section className="auth-card">
            <p className="eyebrow">Clinical Trial Tracker</p>
            <h1>Loading Page</h1>
          </section>
        </main>
        <AppFooter />
      </>
    );
  }

  if (!session) {
    if (authScreen === 'landing') {
      return (
        <>
          <PublicLanding
            onSignIn={() => {
              setAuthScreen('auth');
              setAuthMode('login');
              setAuthError('');
              setAuthNotice('');
            }}
            showNav
            authError={authError}
            buttonLabel="Login"
          />
          <AppFooter />
        </>
      );
    }

    return (
      <>
        <AuthAccessPage
          mode={authMode}
          busy={authBusy}
          authError={authError}
          authNotice={authNotice}
          onBack={() => {
            setAuthScreen('landing');
            setAuthError('');
            setAuthNotice('');
          }}
          onSwitchMode={(nextMode) => {
            setAuthScreen('auth');
            setAuthMode(nextMode);
            setAuthError('');
            setAuthNotice('');
          }}
          onEmailLogin={signInWithEmail}
          onEmailRegister={registerWithEmail}
          onGoogle={signInWithGoogle}
          onTeamTest={ENABLE_TEAM_TEST_USER ? signInWithTeamTestUser : null}
        />
        <AppFooter />
      </>
    );
  }

  const accountLabel = session.user?.user_metadata?.full_name || session.user?.email || 'Account';
  const avatarLetter = accountLabel.charAt(0).toUpperCase();
  const memberSince = formatMemberSince(session.user?.created_at);

  return (
    <div className="app-shell">
      <header className="top-nav" aria-label="Top navigation">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-name">TrialFinder</span>
        </div>

        <nav className="top-nav-links">
          <button type="button" className={navClass(activeView, 'home')} onClick={() => setActiveView('home')}>Home</button>
          <button type="button" className={navClass(activeView, 'search')} onClick={() => setActiveView('search')}>Search</button>
          <button type="button" className={navClass(activeView, 'favorites')} onClick={() => setActiveView('favorites')}>Favorites</button>
          <button type="button" className={navClass(activeView, 'compare')} onClick={() => setActiveView('compare')}>Compare</button>
          <button
            type="button"
            className={navClass(activeView, 'account')}
            onClick={() => setActiveView('account')}
            aria-label="Profile"
            title="Profile"
          >
            <span className="avatar">{avatarLetter}</span>
          </button>
          <button type="button" className="signout-btn" onClick={signOut}>Sign out</button>
        </nav>
      </header>

      <div className="app">
        {activeView !== 'home' ? (
          <header className="hero">
            <p className="eyebrow">Clinical Trial Tracker</p>
            <h1>Clinical Search Workspace</h1>
            <p className="subtext">Command center for trial discovery and watchlists.</p>
          </header>
        ) : null}

        {activeView === 'home' ? (
          <PublicLanding
            onSignIn={() => setActiveView('search')}
            buttonLabel="Go to Search"
            showNav={false}
          />
        ) : null}

        {activeView === 'search' ? (
          <Dashboard onToggleSave={toggleSaveTrial} isSaved={isSavedTrial} savedTrials={savedTrialsList} />
        ) : null}

        {activeView === 'favorites' ? (
          <section className="favorites-panel" aria-label="Saved trials">
            <div className="favorites-head">
              <h2>Saved Trials</h2>
              <div className="favorites-head-actions">
                <button
                  type="button"
                  className="delete-btn"
                  onClick={() => sendTrialUpdateEmailReport(updatedSavedTrials)}
                  disabled={updatedSavedTrials.length === 0}
                >
                  Email update report
                </button>
                <button
                  type="button"
                  className="delete-btn"
                  onClick={checkAllSavedTrialUpdates}
                  disabled={updateCheckAllLoading}
                >
                  {updateCheckAllLoading ? 'Checking updates...' : 'Check all updates'}
                </button>
              </div>
            </div>
            {updateCheckNotice ? <p className="saved-meta">{updateCheckNotice}</p> : null}
            {savedTrialsList.length === 0 ? (
              <p className="empty-inline">No saved trials yet.</p>
            ) : (
              <ul className="saved-list">
                {savedTrialsList.map((trial) => (
                  <li
                    key={trial.nctId}
                    className="saved-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => openFavoriteDetails(trial)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openFavoriteDetails(trial);
                      }
                    }}
                  >
                    <div>
                      <p className="saved-title">{trial.title}</p>
                      <p className="saved-meta">
                        {trial.nctId}{' '}
                        <span className={`status-chip ${getTrialStatusClassName(trial.status)}`}>
                          {trial.status || 'Status unknown'}
                        </span>
                        {trial.hasUpdate ? (
                          <span className="update-badge">
                            {trial.updateDifferences?.length || 1} update{trial.updateDifferences?.length === 1 ? '' : 's'}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="saved-actions">
                      <a href={trial.link} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Open</a>
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          refreshSavedTrialUpdate(trial);
                        }}
                        disabled={updateCheckLoadingId === trial.nctId || updateCheckAllLoading}
                      >
                        {updateCheckLoadingId === trial.nctId ? 'Checking...' : 'Check for Updates'}
                      </button>
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteSavedTrial(trial.nctId);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {selectedFavorite ? (
              <section className="fav-details-overlay" role="dialog" aria-modal="true" aria-label="Favorite trial details">
                <article className="fav-details-card">
                  <div className="fav-details-head">
                    <h3>{selectedFavorite.title}</h3>
                    <button
                      type="button"
                      className="details-close"
                      onClick={() => setSelectedFavorite(null)}
                    >
                      Close
                    </button>
                  </div>

                  <div className="fav-details-grid">
                    <p><strong>NCT ID:</strong> {selectedFavorite.nctId}</p>
                    <p>
                      <strong>Status:</strong>{' '}
                      <span className={`status-inline ${getTrialStatusClassName(selectedFavorite.status)}`}>
                        {selectedFavorite.status || 'Unknown'}
                      </span>
                    </p>
                    <p><strong>Sponsor:</strong> {selectedFavorite.sponsor || 'Not listed'}</p>
                    <p><strong>Phase:</strong> {selectedFavorite.phase || 'Not listed'}</p>
                    <p><strong>Location:</strong> {selectedFavorite.location || 'Not listed'}</p>
                    <p><strong>Last updated:</strong> {selectedFavorite.lastUpdated || 'Unknown'}</p>
                    <p><strong>Last checked:</strong> {formatSavedTime(selectedFavorite.lastCheckedAt)}</p>
                  </div>

                  <div className="fav-details-block">
                    <h4>Summary</h4>
                    <p>
                      {favoriteSummaryLoadingId === selectedFavorite.nctId
                        ? 'Loading summary...'
                        : selectedFavorite.summary || 'Summary not provided for this trial.'}
                    </p>
                    {favoriteSummaryError && favoriteSummaryLoadingId !== selectedFavorite.nctId ? (
                      <p className="auth-error">{favoriteSummaryError}</p>
                    ) : null}
                    {selectedFavorite.updateReason ? (
                      <p className={selectedFavorite.hasUpdate ? 'update-text' : 'saved-meta'}>
                        {selectedFavorite.updateReason}
                      </p>
                    ) : null}
                    <WatchlistDiffs differences={selectedFavorite.updateDifferences} />
                  </div>

                  <a href={selectedFavorite.link} target="_blank" rel="noreferrer">Open on ClinicalTrials.gov</a>
                </article>
                <button
                  type="button"
                  className="fav-details-backdrop"
                  aria-label="Close favorite trial details"
                  onClick={() => setSelectedFavorite(null)}
                />
              </section>
            ) : null}
          </section>
        ) : null}

        {activeView === 'compare' ? (
          <section className="favorites-panel comparison-panel" aria-label="Compare saved trials">
            <div className="favorites-head">
              <div>
                <h2>Trial Comparison</h2>
                <p className="saved-meta">Select up to 3 saved trials for side-by-side analysis.</p>
              </div>
              <span className="comparison-count">{selectedComparisonIds.length}/3 selected</span>
            </div>

            {savedTrialsList.length === 0 ? (
              <p className="empty-inline">Save trials before building a comparison.</p>
            ) : (
              <div className="comparison-picker">
                {savedTrialsList.map((trial) => {
                  const checked = selectedComparisonIds.includes(trial.nctId);
                  const disabled = !checked && selectedComparisonIds.length >= 3;

                  return (
                    <label className="comparison-option" key={trial.nctId}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleComparisonTrial(trial.nctId)}
                      />
                      <span>
                        <strong>{trial.title}</strong>
                        <small>
                          {trial.nctId}{' '}
                          <span className={`status-inline ${getTrialStatusClassName(trial.status)}`}>
                            {trial.status || 'Status unknown'}
                          </span>
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {comparisonLoadingIds.length > 0 ? (
              <p className="saved-meta">Loading missing comparison fields...</p>
            ) : null}

            <ComparisonTable trials={selectedComparisonTrials} />
          </section>
        ) : null}

        {activeView === 'account' ? (
          <section className="favorites-panel account-panel" aria-label="Account">
            <h2>Account</h2>
            <div className="account-grid">
              <p className="saved-meta"><strong>User email:</strong> {session.user?.email}</p>
              <p className="saved-meta"><strong>Member since:</strong> {memberSince}</p>
              <p className="saved-meta"><strong>Saved trials:</strong> {savedTrialsCount}</p>
            </div>

            <form className="profile-form" onSubmit={updateProfile}>
              <h3>Update Profile</h3>
              <div className="profile-form-grid">
                <label className="profile-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    value={profileForm.fullName}
                    onChange={(event) =>
                      setProfileForm((previous) => ({ ...previous, fullName: event.target.value }))
                    }
                    disabled={profileBusy}
                  />
                </label>

                <label className="profile-field">
                  <span>Email</span>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(event) =>
                      setProfileForm((previous) => ({ ...previous, email: event.target.value }))
                    }
                    disabled={profileBusy}
                    required
                  />
                </label>

                <label className="profile-field">
                  <span>New password</span>
                  <input
                    type="password"
                    value={profileForm.password}
                    onChange={(event) =>
                      setProfileForm((previous) => ({ ...previous, password: event.target.value }))
                    }
                    placeholder="Leave blank to keep current password"
                    disabled={profileBusy}
                  />
                </label>
              </div>

              <button type="submit" className="landing-cta profile-save" disabled={profileBusy}>
                {profileBusy ? 'Saving...' : 'Save Profile'}
              </button>

              {profileNotice ? <p className="auth-notice">{profileNotice}</p> : null}
              {profileError ? <p className="auth-error">{profileError}</p> : null}
            </form>

            <div className="toggle-list">
              <div className="toggle-item">
                <span>
                  Email notifications
                  <small>Send draft emails for detected trial changes</small>
                </span>
                <label className="toggle-switch" aria-label="Toggle email notifications">
                  <input
                    type="checkbox"
                    checked={accountPrefs.emailNotifications}
                    onChange={(event) =>
                      setAccountPrefs((previous) => ({
                        ...previous,
                        emailNotifications: event.target.checked
                      }))
                    }
                  />
                  <span className="toggle-slider" />
                </label>
              </div>

              <label className="profile-field account-inline-field">
                <span>Notification email</span>
                <input
                  type="email"
                  value={accountPrefs.notificationEmail || ''}
                  onChange={(event) =>
                    setAccountPrefs((previous) => ({
                      ...previous,
                      notificationEmail: event.target.value
                    }))
                  }
                  placeholder="name@company.com"
                />
              </label>

              <div className="toggle-item">
                <span>
                  Dark mode
                </span>
                <label className="toggle-switch" aria-label="Toggle dark mode">
                  <input
                    type="checkbox"
                    checked={accountPrefs.darkMode}
                    onChange={(event) =>
                      setAccountPrefs((previous) => ({
                        ...previous,
                        darkMode: event.target.checked
                      }))
                    }
                  />
                  <span className="toggle-slider" />
                </label>
              </div>
            </div>

            <button type="button" className="signout-btn account-logout" onClick={signOut}>
              Logout
            </button>
          </section>
        ) : null}
      </div>
      <AppFooter />
    </div>
  );
}

function navClass(activeView, view) {
  return activeView === view ? 'nav-item nav-active' : 'nav-item';
}

function DataVisualization({ trials, recruitingCount, savedCount }) {
  if (!trials.length) {
    return null;
  }

  const statusCounts = trials.reduce((accumulator, trial) => {
    const rawStatus = trial.protocolSection?.statusModule?.overallStatus || 'Unknown';
    const status = String(rawStatus).replaceAll('_', ' ');
    accumulator[status] = (accumulator[status] || 0) + 1;
    return accumulator;
  }, {});

  const chartRows = Object.entries(statusCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const maxCount = Math.max(...chartRows.map(([, count]) => count), 1);

  return (
    <section className="viz-panel" aria-label="Data visualization">
      <div className="viz-kpis">
        <article className="viz-kpi">
          <p>Total Trials</p>
          <strong>{trials.length}</strong>
        </article>
        <article className="viz-kpi">
          <p>Recruiting</p>
          <strong>{recruitingCount}</strong>
        </article>
        <article className="viz-kpi">
          <p>Saved</p>
          <strong>{savedCount}</strong>
        </article>
      </div>

      <article className="viz-chart">
        <h2>Status Distribution</h2>
        <div className="viz-bars">
          {chartRows.map(([label, count]) => (
            <div className="viz-row" key={label}>
              <span className="viz-label">{label}</span>
              <div className="viz-track">
                <span
                  className="viz-fill"
                  style={{ width: `${Math.max((count / maxCount) * 100, 6)}%` }}
                />
              </div>
              <span className="viz-count">{count}</span>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

function AuthAccessPage({
  mode,
  busy,
  authError,
  authNotice,
  onBack,
  onSwitchMode,
  onEmailLogin,
  onEmailRegister,
  onGoogle,
  onTeamTest
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const isRegister = mode === 'register';

  const onSubmit = (event) => {
    event.preventDefault();
    if (isRegister) {
      onEmailRegister(name, email, password);
      return;
    }
    onEmailLogin(email, password);
  };

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <button type="button" className="auth-back" onClick={onBack} disabled={busy}>
          Back
        </button>
        <p className="eyebrow">Clinical Trial Tracker</p>
        <div className="auth-mode-toggle" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            className={isRegister ? 'auth-mode-btn' : 'auth-mode-btn active'}
            onClick={() => onSwitchMode('login')}
            disabled={busy}
          >
            Login
          </button>
          <button
            type="button"
            className={isRegister ? 'auth-mode-btn active' : 'auth-mode-btn'}
            onClick={() => onSwitchMode('register')}
            disabled={busy}
          >
            Register
          </button>
        </div>
        <h1>{isRegister ? 'Create Account' : 'Login'}</h1>
        <p className="subtext">
          {isRegister ? 'Register with email and password.' : 'Login with email and password.'}
        </p>

        <form className="auth-form" onSubmit={onSubmit}>
          {isRegister ? (
            <label className="field">
              <span>Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={busy}
              />
            </label>
          ) : null}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={busy}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={busy}
            />
          </label>

          <button type="submit" className="landing-cta" disabled={busy}>
            {busy ? 'Please wait...' : isRegister ? 'Register' : 'Login'}
          </button>
        </form>

        <button type="button" className="google-btn auth-google" onClick={onGoogle} disabled={busy}>
          Continue with Google
        </button>

        {onTeamTest ? (
          <button type="button" className="team-test-btn" onClick={onTeamTest} disabled={busy}>
            Use Team Test User
          </button>
        ) : null}

        <p className="auth-switch-row">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            className="auth-link-btn"
            onClick={() => onSwitchMode(isRegister ? 'login' : 'register')}
            disabled={busy}
          >
            {isRegister ? 'Login' : 'Register'}
          </button>
        </p>

        {authNotice ? <p className="auth-notice">{authNotice}</p> : null}
        {authError ? <p className="auth-error">{authError}</p> : null}
      </section>
    </main>
  );
}

function fetchTrials(condition) {
  const url = new URL('https://clinicaltrials.gov/api/v2/studies');
  if (condition) {
    url.searchParams.set('query.cond', condition);
  }
  url.searchParams.set('pageSize', '50');
  url.searchParams.set('countTotal', 'true');

  return fetch(url, {
    headers: { Accept: 'application/json' }
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      return response.json();
    })
    .then((payload) => payload.studies ?? []);
}

function fetchTrialByNctId(nctId) {
  const url = new URL('https://clinicaltrials.gov/api/v2/studies');
  url.searchParams.set('query.id', nctId);
  url.searchParams.set('pageSize', '1');

  return fetch(url, {
    headers: { Accept: 'application/json' }
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      return response.json();
    })
    .then((payload) => (payload.studies || [])[0] || null);
}

function filterByLocation(studies, country, stateRegion, city) {
  const normalizedCountry = country.toLowerCase();
  const normalizedStateRegion = stateRegion.toLowerCase();
  const normalizedCity = city.toLowerCase();

  if (!normalizedCountry && !normalizedStateRegion && !normalizedCity) {
    return studies;
  }

  return studies.filter((study) => {
    const locations = study.protocolSection?.contactsLocationsModule?.locations || [];

    if (locations.length === 0) {
      return false;
    }

    return locations.some((location) => {
      const locCountry = (location.country || '').toLowerCase();
      const locState = (location.state || location.stateName || '').toLowerCase();
      const locCity = (location.city || '').toLowerCase();

      const countryMatch = !normalizedCountry || locCountry.includes(normalizedCountry);
      const stateMatch = !normalizedStateRegion || locState.includes(normalizedStateRegion);
      const cityMatch = !normalizedCity || locCity.includes(normalizedCity);

      return countryMatch && stateMatch && cityMatch;
    });
  });
}

function filterStudies(studies, country, stateRegion, city, trialStatus) {
  const byLocation = filterByLocation(studies, country, stateRegion, city);

  if (!trialStatus) {
    return byLocation;
  }

  const normalizedTarget = normalizeStatus(trialStatus);
  return byLocation.filter(
    (study) => normalizeStatus(study.protocolSection?.statusModule?.overallStatus) === normalizedTarget
  );
}

function normalizeStatus(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replaceAll(',', '')
    .replaceAll('-', '_')
    .replaceAll(' ', '_');
}

function countRecruiting(trials) {
  return trials.filter((trial) => {
    const status = trial.protocolSection?.statusModule?.overallStatus || '';
    return status.toLowerCase().includes('recruiting');
  }).length;
}

function buildSavedTrialRecord(trial) {
  const identification = trial.protocolSection?.identificationModule || {};
  const statusModule = trial.protocolSection?.statusModule || {};
  const sponsorModule = trial.protocolSection?.sponsorCollaboratorsModule || {};
  const designModule = trial.protocolSection?.designModule || {};
  const designInfo = trial.protocolSection?.designModule?.designInfo || {};
  const locations = trial.protocolSection?.contactsLocationsModule?.locations || [];
  const nctId = identification.nctId || 'Unavailable';
  const firstLocation = locations[0];
  const locationDisplay = firstLocation
    ? [firstLocation.city, firstLocation.country].filter(Boolean).join(', ')
    : 'No location listed';

  return {
    nctId,
    title: identification.briefTitle || 'Untitled trial',
    status: statusModule.overallStatus || 'Status unknown',
    sponsor: sponsorModule.leadSponsor?.name || '',
    phase: (designModule.phases || []).join(', '),
    enrollment: designInfo.enrollmentInfo?.count
      ? `${designInfo.enrollmentInfo.count}${designInfo.enrollmentInfo.type ? ` ${designInfo.enrollmentInfo.type}` : ''}`
      : '',
    summary: extractStudySummary(trial),
    location: locationDisplay,
    locations: locations.map((location) => ({
      city: location?.city || '',
      state: location?.state || location?.stateName || '',
      country: location?.country || ''
    })),
    lastUpdated: statusModule.lastUpdatePostDateStruct?.date || '',
    snapshot: createTrialSnapshot(trial),
    previousSnapshot: null,
    lastCheckedAt: '',
    hasUpdate: false,
    updateReason: '',
    updateDifferences: [],
    link:
      nctId === 'Unavailable'
        ? 'https://clinicaltrials.gov'
        : `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`
  };
}

function normalizeStatusText(value) {
  return String(value || '').trim().toLowerCase();
}

function needsComparisonHydration(trial) {
  return !trial?.enrollment || !Array.isArray(trial?.locations);
}

function extractStudySummary(trial) {
  const descriptionModule = trial?.protocolSection?.descriptionModule || {};
  return descriptionModule.briefSummary || descriptionModule.detailedDescription || '';
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.error(error);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(error);
  }
}

function formatMemberSince(value) {
  if (!value) {
    return 'Unknown';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }

  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatSavedTime(value) {
  if (!value) {
    return 'Not checked yet';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Not checked yet';
  }

  return date.toLocaleString();
}

function buildEmailUpdateDraft(trials) {
  const now = new Date().toLocaleString();
  const subject = `Clinical Trial Updates (${trials.length})`;
  const lines = [
    `Trial update report generated ${now}.`,
    '',
    ...trials.map((trial, index) => {
      const parts = [
        `${index + 1}. ${trial.title || 'Untitled trial'}`,
        `NCT ID: ${trial.nctId || 'Unavailable'}`,
        `Status: ${trial.status || 'Unknown'}`,
        `Last Updated: ${trial.lastUpdated || 'Unknown'}`,
        `Reason: ${trial.updateReason || 'Change detected'}`,
        `Link: ${trial.link || 'https://clinicaltrials.gov'}`
      ];
      return parts.join('\n');
    })
  ];

  return {
    subject,
    body: lines.join('\n\n')
  };
}

function PublicLanding({
  onSignIn,
  onSecondaryAction,
  authError,
  disabled = false,
  buttonLabel,
  secondaryLabel,
  showNav = true
}) {
  return (
    <section className="landing-shell">
      {showNav ? (
        <header className="top-nav public-top-nav" aria-label="Public navigation">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true" />
            <span className="brand-name">TrialFinder</span>
          </div>

          <nav className="top-nav-links">
            <button type="button" className="nav-item" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</button>
            {buttonLabel ? (
              <button className="nav-item nav-active" onClick={onSignIn} disabled={disabled} type="button">
                {buttonLabel}
              </button>
            ) : null}
            {secondaryLabel ? (
              <button className="nav-item" onClick={onSecondaryAction} disabled={disabled} type="button">
                {secondaryLabel}
              </button>
            ) : null}
          </nav>
        </header>
      ) : null}

      <section className="landing-hero">
        <p className="eyebrow">Clinical Trial Tracker</p>
        <h1>Discover and Track Clinical Trials in One Workspace</h1>
        <p className="subtext">
          TrialFinder helps research teams quickly identify relevant studies, monitor recruiting activity,
          and organize promising trials for follow-up.
        </p>
        <div className="landing-actions">
          <button className="landing-cta" onClick={onSignIn} disabled={disabled}>
            {buttonLabel}
          </button>
          {secondaryLabel ? (
            <button
              className="landing-secondary"
              onClick={onSecondaryAction}
              disabled={disabled}
              type="button"
            >
              {secondaryLabel}
            </button>
          ) : null}
        </div>
        {authError ? <p className="auth-error">{authError}</p> : null}
      </section>

      <section className="landing-features" aria-label="Product features" id="landing-features">
        <article className="feature-card">
          <div className="feature-head">
            <span className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" role="img">
                <path d="M10.5 4a6.5 6.5 0 1 0 4.06 11.58l4.43 4.42 1.41-1.41-4.42-4.43A6.5 6.5 0 0 0 10.5 4Zm0 2a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z" />
              </svg>
            </span>
            <h2>Smart Search</h2>
          </div>
          <p>Search clinical trials by condition, phase, and location.</p>
        </article>
        <article className="feature-card">
          <div className="feature-head">
            <span className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" role="img">
                <path d="M4 19h16v2H4v-2Zm1-2V9h3v8H5Zm5 0V4h3v13h-3Zm5 0v-6h3v6h-3Z" />
              </svg>
            </span>
            <h2>Structured Data</h2>
          </div>
          <p>View status, sponsor, eligibility, and locations in one place.</p>
        </article>
        <article className="feature-card">
          <div className="feature-head">
            <span className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" role="img">
                <path d="m12 3 2.47 5h5.53l-4.5 4.08L17 18l-5-2.86L7 18l1.5-5.92L4 8h5.53L12 3Z" />
              </svg>
            </span>
            <h2>Save & Track</h2>
          </div>
          <p>Bookmark trials and monitor status changes.</p>
        </article>
      </section>
    </section>
  );
}

function AppFooter() {
  return (
    <footer className="app-footer" aria-label="Footer">
      <div className="app-footer-inner">
        <p>TrialFinder</p>
        <p>Powered by ClinicalTrials.gov API v2</p>
      </div>
    </footer>
  );
}

export default App;


