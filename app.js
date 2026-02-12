import React, { useEffect, useMemo, useState } from "https://esm.sh/react@18.3.1";
import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import htm from "https://esm.sh/htm@3.1.1";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.48.1";

const html = htm.bind(React.createElement);

const API_BASE = "https://clinicaltrials.gov/api/v2/studies";
const PAGE_SIZE = 50;

const SUPABASE_CONFIG_KEY = "ctt_supabase_config_v1";

function App() {
  const [supabaseConfig, setSupabaseConfig] = useState(() =>
    readJSON(SUPABASE_CONFIG_KEY, { url: "", anonKey: "" })
  );

  const isConfigured = Boolean(supabaseConfig?.url && supabaseConfig?.anonKey);

  const supabase = useMemo(() => {
    if (!isConfigured) {
      return null;
    }

    try {
      return createClient(supabaseConfig.url, supabaseConfig.anonKey);
    } catch (error) {
      console.error(error);
      return null;
    }
  }, [isConfigured, supabaseConfig]);

  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      setAuthReady(true);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          console.error(error);
        }

        if (isMounted) {
          setSession(data?.session ?? null);
          setAuthReady(true);
        }
      })
      .catch((error) => {
        console.error(error);
        if (isMounted) {
          setAuthReady(true);
        }
      });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  function handleConfigSave(url, anonKey) {
    const nextConfig = { url: url.trim(), anonKey: anonKey.trim() };
    writeJSON(SUPABASE_CONFIG_KEY, nextConfig);
    setAuthReady(false);
    setSupabaseConfig(nextConfig);
  }

  function handleResetConfig() {
    writeJSON(SUPABASE_CONFIG_KEY, { url: "", anonKey: "" });
    setSession(null);
    setSupabaseConfig({ url: "", anonKey: "" });
  }

  if (!isConfigured || !supabase) {
    return html`<${SupabaseSetupGate} onSave=${handleConfigSave} current=${supabaseConfig} />`;
  }

  if (!authReady) {
    return html`
      <main className="auth-shell">
        <section className="auth-card">
          <p className="kicker">Clinical Trial Tracker</p>
          <h1>Initializing Authentication</h1>
          <p className="meta-row">Connecting to Supabase...</p>
        </section>
      </main>
    `;
  }

  if (!session) {
    return html`<${AuthGate} supabase=${supabase} onResetConfig=${handleResetConfig} />`;
  }

  return html`
    <${TrackerApp}
      session=${session}
      supabase=${supabase}
      onLogout=${async () => {
        const { error } = await supabase.auth.signOut();
        if (error) {
          console.error(error);
        }
      }}
      onResetConfig=${handleResetConfig}
    />
  `;
}

function TrackerApp({ session, onLogout, onResetConfig }) {
  const [activePage, setActivePage] = useState("search");

  const [condition, setCondition] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");

  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("Search to load trial cards.");
  const [trials, setTrials] = useState([]);
  const [selectedNctId, setSelectedNctId] = useState("");

  const userEmail = session?.user?.email || "anonymous";
  const favoritesKey = `ctt_favorites_v1_${userEmail}`;
  const [favoriteRecords, setFavoriteRecords] = useState(() => readJSON(favoritesKey, {}));

  useEffect(() => {
    setFavoriteRecords(readJSON(favoritesKey, {}));
  }, [favoritesKey]);

  useEffect(() => {
    writeJSON(favoritesKey, favoriteRecords);
  }, [favoritesKey, favoriteRecords]);

  const favoriteList = useMemo(() => Object.values(favoriteRecords), [favoriteRecords]);

  const selectedTrial = useMemo(
    () => trials.find((trial) => getNctId(trial) === selectedNctId) || null,
    [trials, selectedNctId]
  );

  async function onSubmit(event) {
    event.preventDefault();

    const cleanCondition = condition.trim();
    const cleanCountry = country.trim();
    const cleanCity = city.trim();

    if (!cleanCondition) {
      setStatusText("Condition is required.");
      return;
    }

    setActivePage("search");
    setLoading(true);
    setStatusText("Fetching studies...");
    setTrials([]);
    setSelectedNctId("");

    try {
      const studies = await fetchByCondition(cleanCondition);
      const filtered = filterByLocation(studies, cleanCountry, cleanCity);
      setTrials(filtered);

      if (filtered.length === 0) {
        setStatusText("No matching trials for this filter set.");
      } else {
        setStatusText(`Loaded ${filtered.length} trial${filtered.length === 1 ? "" : "s"}.`);
        setSelectedNctId(getNctId(filtered[0]));
      }
    } catch (error) {
      console.error(error);
      setStatusText("ClinicalTrials API request failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function toggleFavorite(study) {
    const record = toFavoriteRecord(study);

    if (!record.nctId || record.nctId === "Unavailable") {
      return;
    }

    setFavoriteRecords((previous) => {
      const next = { ...previous };

      if (next[record.nctId]) {
        delete next[record.nctId];
      } else {
        next[record.nctId] = record;
      }

      return next;
    });
  }

  function isFavorite(study) {
    return Boolean(favoriteRecords[getNctId(study)]);
  }

  const displayName =
    session?.user?.user_metadata?.full_name || session?.user?.user_metadata?.name || userEmail;

  return html`
    <main className="app-shell">
      <header className="topbar">
        <div className="title-wrap">
          <p className="kicker">Clinical Trial Tracker</p>
          <h1>Trial Discovery Console</h1>
        </div>

        <nav className="nav" aria-label="Primary">
          <button className=${`nav-btn ${activePage === "search" ? "active" : ""}`} onClick=${() => setActivePage("search")}>Search</button>
          <button className=${`nav-btn ${activePage === "favorites" ? "active" : ""}`} onClick=${() => setActivePage("favorites")}>Favorites (${favoriteList.length})</button>
          <button className=${`nav-btn ${activePage === "profile" ? "active" : ""}`} onClick=${() => setActivePage("profile")}>Profile</button>
        </nav>

        <div className="userbar">
          <span>${displayName}</span>
          <button className="logout-btn" onClick=${onLogout}>Logout</button>
        </div>
      </header>

      <section className="filter-panel" aria-label="Search filters">
        <form className="filter-grid" onSubmit=${onSubmit}>
          <label className="field">
            <span>Condition</span>
            <input value=${condition} onChange=${(event) => setCondition(event.target.value)} placeholder="cancer, asthma, diabetes" required />
          </label>

          <label className="field">
            <span>Country</span>
            <input value=${country} onChange=${(event) => setCountry(event.target.value)} placeholder="United States" />
          </label>

          <label className="field">
            <span>City</span>
            <input value=${city} onChange=${(event) => setCity(event.target.value)} placeholder="Boston" />
          </label>

          <button className="search-btn" type="submit" disabled=${loading}>${loading ? "Loading..." : "Run Search"}</button>
        </form>
      </section>

      <p className="status">${statusText}</p>

      ${activePage === "search"
        ? html`<${SearchPage}
            trials=${trials}
            selectedNctId=${selectedNctId}
            onSelect=${setSelectedNctId}
            selectedTrial=${selectedTrial}
            isFavorite=${isFavorite}
            onToggleFavorite=${toggleFavorite}
          />`
        : null}

      ${activePage === "favorites"
        ? html`<${FavoritesPage}
            favorites=${favoriteList}
            onSelectSearch=${(nctId) => {
              setActivePage("search");
              setSelectedNctId(nctId);
            }}
          />`
        : null}

      ${activePage === "profile"
        ? html`<${ProfilePage}
            session=${session}
            favoritesCount=${favoriteList.length}
            onResetConfig=${onResetConfig}
          />`
        : null}
    </main>
  `;
}

function SearchPage({ trials, selectedNctId, onSelect, selectedTrial, isFavorite, onToggleFavorite }) {
  return html`
    <section className="layout" aria-label="Results and details">
      <div className="results-col">
        <div className="results-header">
          <h2>Results</h2>
          <p>${trials.length} loaded</p>
        </div>

        <div className="card-grid">
          ${trials.length === 0
            ? html`<div className="empty">No results loaded.</div>`
            : trials.map((trial) => {
                const nctId = getNctId(trial);

                return html`
                  <article
                    key=${nctId + getTitle(trial)}
                    className=${`trial-card ${nctId === selectedNctId ? "active" : ""}`}
                    onClick=${() => onSelect(nctId)}
                  >
                    <div className="card-head">
                      <h3>${getTitle(trial)}</h3>
                      <span className="chip">${getStatus(trial)}</span>
                    </div>

                    <p className="meta-row">NCT: <code>${nctId}</code></p>
                    <p className="meta-row">${describeTopLocation(trial)}</p>

                    <button
                      type="button"
                      className=${`fav-btn ${isFavorite(trial) ? "on" : ""}`}
                      onClick=${(event) => {
                        event.stopPropagation();
                        onToggleFavorite(trial);
                      }}
                    >
                      ${isFavorite(trial) ? "Favorited" : "Favorite"}
                    </button>
                  </article>
                `;
              })}
        </div>
      </div>

      <aside className="details-panel">
        <h2>Trial Details</h2>
        ${selectedTrial ? html`<${DetailsPanel} trial=${selectedTrial} />` : html`<p className="empty-details">Select a trial card to view details.</p>`}
      </aside>
    </section>
  `;
}

function FavoritesPage({ favorites, onSelectSearch }) {
  return html`
    <section className="panel-simple">
      <div className="results-header">
        <h2>Saved Favorites</h2>
        <p>${favorites.length} total</p>
      </div>

      ${favorites.length === 0
        ? html`<div className="empty">No favorites saved yet.</div>`
        : html`
            <div className="card-grid">
              ${favorites.map((trial) => html`
                <article key=${trial.nctId} className="trial-card">
                  <div className="card-head">
                    <h3>${trial.title}</h3>
                    <span className="chip">${trial.status}</span>
                  </div>

                  <p className="meta-row">NCT: <code>${trial.nctId}</code></p>
                  <p className="meta-row">${trial.location}</p>
                  <p className="meta-row">${trial.summary}</p>

                  <div className="fav-actions">
                    <a className="detail-link" href=${trial.link} target="_blank" rel="noopener noreferrer">Open Trial</a>
                    <button className="fav-btn" onClick=${() => onSelectSearch(trial.nctId)}>Open In Search</button>
                  </div>
                </article>
              `)}
            </div>
          `}
    </section>
  `;
}

function ProfilePage({ session, favoritesCount, onResetConfig }) {
  return html`
    <section className="panel-simple">
      <h2>Profile</h2>
      <p className="meta-row"><strong>Email:</strong> ${session?.user?.email || "Unknown"}</p>
      <p className="meta-row"><strong>User ID:</strong> ${session?.user?.id || "Unknown"}</p>
      <p className="meta-row"><strong>Favorites:</strong> ${favoritesCount}</p>
      <p className="meta-row">Authentication provider: Supabase Auth</p>
      <button className="reset-btn" onClick=${onResetConfig}>Reset Supabase Config</button>
    </section>
  `;
}

function DetailsPanel({ trial }) {
  const locationList = getLocations(trial).slice(0, 8);

  return html`
    <div className="details-body">
      <h3>${getTitle(trial)}</h3>
      <p className="detail-row"><strong>Status:</strong> ${getStatus(trial)}</p>
      <p className="detail-row"><strong>NCT ID:</strong> <code>${getNctId(trial)}</code></p>
      <p className="detail-row"><strong>Primary Location:</strong> ${describeTopLocation(trial)}</p>

      <section className="detail-block">
        <h4>Summary</h4>
        <p>${getFullSummary(trial)}</p>
      </section>

      <section className="detail-block">
        <h4>Locations</h4>
        ${locationList.length > 0
          ? html`<ul>${locationList.map((location, index) => {
              const parts = [location.facility, location.city, location.country].filter(Boolean);
              return html`<li key=${String(index) + parts.join("|")}>${parts.join(", ") || "Unknown location"}</li>`;
            })}</ul>`
          : html`<p>No location entries available.</p>`}
      </section>

      <a className="detail-link" href=${getStudyLink(trial)} target="_blank" rel="noopener noreferrer">Open on ClinicalTrials.gov</a>
    </div>
  `;
}

function AuthGate({ supabase, onResetConfig }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("Sign in to access the tracker.");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!cleanEmail || !password || (mode === "register" && !cleanName)) {
      setMessage("Please fill all required fields.");
      return;
    }

    setBusy(true);
    setMessage(mode === "register" ? "Creating account..." : "Signing in...");

    try {
      if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: cleanName }
          }
        });

        if (error) {
          throw error;
        }

        setMessage("Account created. Check your email for confirmation if enabled, then sign in.");
        setMode("login");
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) {
        throw error;
      }

      setMessage("Signed in.");
    } catch (error) {
      console.error(error);
      setMessage(error?.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return html`
    <main className="auth-shell">
      <section className="auth-card">
        <p className="kicker">Clinical Trial Tracker</p>
        <h1>Secure Access</h1>
        <p className="meta-row">${message}</p>

        <div className="auth-switch">
          <button className=${`nav-btn ${mode === "login" ? "active" : ""}`} onClick=${() => setMode("login")} disabled=${busy}>Login</button>
          <button className=${`nav-btn ${mode === "register" ? "active" : ""}`} onClick=${() => setMode("register")} disabled=${busy}>Register</button>
        </div>

        <form className="auth-form" onSubmit=${submit}>
          ${mode === "register"
            ? html`<label className="field"><span>Name</span><input value=${name} onChange=${(event) => setName(event.target.value)} disabled=${busy} /></label>`
            : null}

          <label className="field">
            <span>Email</span>
            <input type="email" value=${email} onChange=${(event) => setEmail(event.target.value)} required disabled=${busy} />
          </label>

          <label className="field">
            <span>Password</span>
            <input type="password" value=${password} onChange=${(event) => setPassword(event.target.value)} required disabled=${busy} />
          </label>

          <button className="search-btn" type="submit" disabled=${busy}>${busy ? "Working..." : mode === "register" ? "Create Account" : "Login"}</button>
        </form>

        <button className="reset-btn" onClick=${onResetConfig} disabled=${busy}>Change Supabase Project</button>
      </section>
    </main>
  `;
}

function SupabaseSetupGate({ onSave, current }) {
  const [url, setUrl] = useState(current?.url || "");
  const [anonKey, setAnonKey] = useState(current?.anonKey || "");
  const [message, setMessage] = useState(
    "Enter Supabase Project URL and anon key to enable real authentication."
  );

  function submit(event) {
    event.preventDefault();

    const cleanUrl = url.trim();
    const cleanKey = anonKey.trim();

    if (!cleanUrl || !cleanKey) {
      setMessage("Both fields are required.");
      return;
    }

    setMessage("Saved. Initializing auth...");
    onSave(cleanUrl, cleanKey);
  }

  return html`
    <main className="auth-shell">
      <section className="auth-card">
        <p className="kicker">Clinical Trial Tracker</p>
        <h1>Supabase Setup</h1>
        <p className="meta-row">${message}</p>

        <form className="auth-form" onSubmit=${submit}>
          <label className="field">
            <span>Supabase URL</span>
            <input value=${url} onChange=${(event) => setUrl(event.target.value)} placeholder="https://your-project-ref.supabase.co" required />
          </label>

          <label className="field">
            <span>Supabase Anon Key</span>
            <input value=${anonKey} onChange=${(event) => setAnonKey(event.target.value)} placeholder="eyJ..." required />
          </label>

          <button className="search-btn" type="submit">Save and Continue</button>
        </form>

        <p className="meta-row">Find these in Supabase Dashboard -> Project Settings -> API.</p>
      </section>
    </main>
  `;
}

function toFavoriteRecord(study) {
  return {
    nctId: getNctId(study),
    title: getTitle(study),
    status: getStatus(study),
    location: describeTopLocation(study),
    summary: getFullSummary(study).slice(0, 220),
    link: getStudyLink(study)
  };
}

async function fetchByCondition(condition) {
  const url = new URL(API_BASE);
  url.searchParams.set("query.cond", condition);
  url.searchParams.set("pageSize", String(PAGE_SIZE));
  url.searchParams.set("countTotal", "true");

  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  const payload = await response.json();
  return payload.studies ?? [];
}

function filterByLocation(studies, country, city) {
  const normalizedCountry = country.toLowerCase();
  const normalizedCity = city.toLowerCase();

  if (!normalizedCountry && !normalizedCity) {
    return studies;
  }

  return studies.filter((study) => {
    const locations = getLocations(study);

    if (locations.length === 0) {
      return false;
    }

    return locations.some((location) => {
      const locationCountry = (location.country || "").toLowerCase();
      const locationCity = (location.city || "").toLowerCase();
      const countryMatch = !normalizedCountry || locationCountry.includes(normalizedCountry);
      const cityMatch = !normalizedCity || locationCity.includes(normalizedCity);
      return countryMatch && cityMatch;
    });
  });
}

function getNctId(study) {
  return study.protocolSection?.identificationModule?.nctId || "Unavailable";
}

function getTitle(study) {
  return study.protocolSection?.identificationModule?.briefTitle || "Untitled trial";
}

function getStatus(study) {
  return study.protocolSection?.statusModule?.overallStatus || "Status unknown";
}

function getFullSummary(study) {
  return study.protocolSection?.descriptionModule?.briefSummary || "No summary provided.";
}

function getLocations(study) {
  return study.protocolSection?.contactsLocationsModule?.locations || [];
}

function describeTopLocation(study) {
  const first = getLocations(study)[0];

  if (!first) {
    return "No location listed";
  }

  const parts = [first.city, first.country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "No location listed";
}

function getStudyLink(study) {
  const nctId = getNctId(study);

  if (nctId === "Unavailable") {
    return "https://clinicaltrials.gov";
  }

  return `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`;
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

createRoot(document.getElementById("root")).render(html`<${App} />`);
