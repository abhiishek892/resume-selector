import {
  Brain,
  BriefcaseBusiness,
  CheckCircle2,
  CircleAlert,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Search,
  Sparkles,
  UserRound
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

const emptyCandidate = {
  name: "",
  email: "",
  skills: "",
  experience: "",
  bio: ""
};

const emptyJob = {
  requiredSkills: "React, Node.js",
  preferredSkills: "MongoDB, AWS",
  minExperience: 1
};

function splitSkills(value) {
  return value
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export default function App() {
  const [candidate, setCandidate] = useState(emptyCandidate);
  const [job, setJob] = useState(emptyJob);
  const [candidates, setCandidates] = useState([]);
  const [shortlisted, setShortlisted] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [aiRecommendation, setAiRecommendation] = useState("");
  const [search, setSearch] = useState("");
  const [activeDashboard, setActiveDashboard] = useState("overview");
  const [loading, setLoading] = useState({
    candidates: false,
    save: false,
    match: false,
    ai: false
  });
  const [notice, setNotice] = useState({ type: "", message: "" });

  const jobPayload = useMemo(
    () => ({
      requiredSkills: splitSkills(job.requiredSkills),
      preferredSkills: splitSkills(job.preferredSkills),
      minExperience: Number(job.minExperience || 0)
    }),
    [job]
  );
  const autoBestCandidate = shortlisted[0] || null;
  const bestCandidate = selectedCandidate || autoBestCandidate;

  function updateShortlist(data) {
    setShortlisted(data);
    setSelectedCandidate(data[0] || null);
  }

  async function loadCandidates(query = search) {
    setLoading((current) => ({ ...current, candidates: true }));
    try {
      const searchParam = query ? `?search=${encodeURIComponent(query)}` : "";
      const data = await apiRequest(`/api/candidates${searchParam}`);
      setCandidates(data);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoading((current) => ({ ...current, candidates: false }));
    }
  }

  useEffect(() => {
    loadCandidates("");
  }, []);

  async function handleCandidateSubmit(event) {
    event.preventDefault();
    setLoading((current) => ({ ...current, save: true }));
    setNotice({ type: "", message: "" });

    try {
      await apiRequest("/api/candidates", {
        method: "POST",
        body: JSON.stringify({
          ...candidate,
          skills: splitSkills(candidate.skills),
          experience: Number(candidate.experience)
        })
      });
      setCandidate(emptyCandidate);
      setNotice({ type: "success", message: "Candidate added successfully." });
      await loadCandidates("");
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoading((current) => ({ ...current, save: false }));
    }
  }

  async function handleMatch(event) {
    event.preventDefault();
    setLoading((current) => ({ ...current, match: true }));
    setNotice({ type: "", message: "" });

    try {
      const data = await apiRequest("/api/match", {
        method: "POST",
        body: JSON.stringify(jobPayload)
      });
      updateShortlist(data);
      setActiveDashboard("shortlist");
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoading((current) => ({ ...current, match: false }));
    }
  }

  async function handleAiShortlist() {
    setLoading((current) => ({ ...current, ai: true }));
    setNotice({ type: "", message: "" });

    try {
      const data = await apiRequest("/api/ai/shortlist", {
        method: "POST",
        body: JSON.stringify(jobPayload)
      });
      setAiRecommendation(data.recommendation);
      updateShortlist(data.basicRanking || []);
      setActiveDashboard("best");
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoading((current) => ({ ...current, ai: false }));
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">API + Skill Matching + OpenRouter AI</p>
          <h1>Candidate Shortlisting System</h1>
        </div>
        <button className="icon-button" onClick={() => loadCandidates()} aria-label="Refresh candidates">
          {loading.candidates ? <Loader2 className="spin" size={18} /> : <RefreshCw size={18} />}
        </button>
      </header>

      <nav className="dashboard-tabs" aria-label="Dashboard actions">
        <DashboardTab
          active={activeDashboard === "overview"}
          icon={<BriefcaseBusiness size={18} />}
          label="Overview"
          onClick={() => setActiveDashboard("overview")}
        />
        <DashboardTab
          active={activeDashboard === "add"}
          icon={<Plus size={18} />}
          label="Add Candidate"
          onClick={() => setActiveDashboard("add")}
        />
        <DashboardTab
          active={activeDashboard === "match"}
          icon={<CheckCircle2 size={18} />}
          label="Job Match"
          onClick={() => setActiveDashboard("match")}
        />
        <DashboardTab
          active={activeDashboard === "candidates"}
          icon={<Search size={18} />}
          label="Candidates"
          onClick={() => setActiveDashboard("candidates")}
        />
        <DashboardTab
          active={activeDashboard === "shortlist"}
          icon={<UserRound size={18} />}
          label="Shortlist"
          onClick={() => setActiveDashboard("shortlist")}
        />
        <DashboardTab
          active={activeDashboard === "best"}
          icon={<Star size={18} />}
          label="Best Candidate"
          onClick={() => setActiveDashboard("best")}
        />
        <DashboardTab
          active={activeDashboard === "ai"}
          icon={<Brain size={18} />}
          label="AI Result"
          onClick={() => setActiveDashboard("ai")}
        />
      </nav>

      {notice.message && (
        <div className={`notice ${notice.type}`}>
          {notice.type === "error" ? <CircleAlert size={18} /> : <CheckCircle2 size={18} />}
          <span>{notice.message}</span>
        </div>
      )}

      {activeDashboard === "overview" && (
        <section className="dashboard-page">
          <div className="stats-grid">
            <button className="stat-card" onClick={() => setActiveDashboard("candidates")}>
              <span>Total Candidates</span>
              <strong>{candidates.length}</strong>
            </button>
            <button className="stat-card" onClick={() => setActiveDashboard("shortlist")}>
              <span>Shortlisted</span>
              <strong>{shortlisted.length}</strong>
            </button>
            <button className="stat-card" onClick={() => setActiveDashboard("match")}>
              <span>Required Skills</span>
              <strong>{jobPayload.requiredSkills.length}</strong>
            </button>
            <button className="stat-card" onClick={() => setActiveDashboard("ai")}>
              <span>AI Status</span>
              <strong>{aiRecommendation ? "Ready" : "Pending"}</strong>
            </button>
            <button className="stat-card" onClick={() => setActiveDashboard("best")}>
              <span>Best Fit</span>
              <strong>{bestCandidate ? bestCandidate.name : "None"}</strong>
            </button>
          </div>

          <div className="overview-actions">
            <button className="action-panel" onClick={() => setActiveDashboard("add")}>
              <Plus size={22} />
              <span>Add a candidate profile</span>
            </button>
            <button className="action-panel" onClick={() => setActiveDashboard("match")}>
              <CheckCircle2 size={22} />
              <span>Run skill matching</span>
            </button>
            <button className="action-panel" onClick={() => setActiveDashboard("ai")}>
              <Sparkles size={22} />
              <span>Generate AI recommendation</span>
            </button>
            <button className="action-panel" onClick={() => setActiveDashboard("best")}>
              <Star size={22} />
              <span>Choose final best candidate</span>
            </button>
          </div>
        </section>
      )}

      {activeDashboard === "add" && (
        <section className="dashboard-page narrow-page">
          <form className="panel" onSubmit={handleCandidateSubmit} autoComplete="off">
          <div className="panel-title">
            <UserRound size={20} />
            <h2>Add Candidate</h2>
          </div>

          <label>
            Name
            <input
              value={candidate.name}
              onChange={(event) => setCandidate({ ...candidate, name: event.target.value })}
              placeholder="Rahul Sharma"
              autoComplete="off"
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={candidate.email}
              onChange={(event) => setCandidate({ ...candidate, email: event.target.value })}
              placeholder="rahul@gmail.com"
              autoComplete="off"
              required
            />
          </label>

          <label>
            Skills
            <input
              value={candidate.skills}
              onChange={(event) => setCandidate({ ...candidate, skills: event.target.value })}
              placeholder="React, Node.js, MongoDB"
              autoComplete="off"
              required
            />
          </label>

          <label>
            Experience
            <input
              type="number"
              min="0"
              step="0.5"
              value={candidate.experience}
              onChange={(event) => setCandidate({ ...candidate, experience: event.target.value })}
              placeholder="2"
              autoComplete="off"
              required
            />
          </label>

          <label>
            Projects / Bio
            <textarea
              value={candidate.bio}
              onChange={(event) => setCandidate({ ...candidate, bio: event.target.value })}
              placeholder="Built dashboards, APIs, and MongoDB-backed apps."
              autoComplete="off"
              rows="4"
            />
          </label>

          <button className="primary-button" type="submit" disabled={loading.save}>
            {loading.save ? <Loader2 className="spin" size={18} /> : <Plus size={18} />}
            Add Candidate
          </button>
        </form>
        </section>
      )}

      {activeDashboard === "match" && (
        <section className="dashboard-page narrow-page">
        <form className="panel" onSubmit={handleMatch}>
          <div className="panel-title">
            <BriefcaseBusiness size={20} />
            <h2>Job Requirement</h2>
          </div>

          <label>
            Required Skills
            <input
              value={job.requiredSkills}
              onChange={(event) => setJob({ ...job, requiredSkills: event.target.value })}
              required
            />
          </label>

          <label>
            Preferred Skills
            <input
              value={job.preferredSkills}
              onChange={(event) => setJob({ ...job, preferredSkills: event.target.value })}
            />
          </label>

          <label>
            Minimum Experience
            <input
              type="number"
              min="0"
              step="0.5"
              value={job.minExperience}
              onChange={(event) => setJob({ ...job, minExperience: event.target.value })}
              required
            />
          </label>

          <div className="button-row">
            <button className="primary-button" type="submit" disabled={loading.match}>
              {loading.match ? <Loader2 className="spin" size={18} /> : <CheckCircle2 size={18} />}
              Basic Match
            </button>
            <button className="secondary-button" type="button" onClick={handleAiShortlist} disabled={loading.ai}>
              {loading.ai ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
              AI Shortlist
            </button>
          </div>
        </form>
        </section>
      )}

      {activeDashboard === "candidates" && (
      <section className="dashboard-page">
        <div className="panel wide">
          <div className="panel-heading-row">
            <div className="panel-title">
              <Search size={20} />
              <h2>Candidate List</h2>
            </div>
            <div className="search-box">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  loadCandidates(event.target.value);
                }}
                placeholder="Search name, email, skill"
              />
            </div>
          </div>

          <div className="candidate-list">
            {candidates.length === 0 ? (
              <p className="empty-state">No candidates yet.</p>
            ) : (
              candidates.map((item) => <CandidateCard key={item._id} candidate={item} />)
            )}
          </div>
        </div>
      </section>
      )}

      {activeDashboard === "shortlist" && (
      <section className="dashboard-page">
        <div className="panel wide">
          <div className="panel-title">
            <CheckCircle2 size={20} />
            <h2>Shortlisted Candidates</h2>
          </div>

          <div className="candidate-list">
            {shortlisted.length === 0 ? (
              <p className="empty-state">Run Basic Match or AI Shortlist to see ranked candidates.</p>
            ) : (
              shortlisted.map((item, index) => (
                <CandidateCard
                  key={item._id}
                  candidate={item}
                  showScore
                  isRecommended={index === 0}
                  isSelected={selectedCandidate?._id === item._id}
                  onSelect={() => {
                    setSelectedCandidate(item);
                    setActiveDashboard("best");
                  }}
                />
              ))
            )}
          </div>
        </div>
      </section>
      )}

      {activeDashboard === "best" && (
        <section className="dashboard-page best-grid">
          <div className="panel best-panel">
            <div className="panel-title">
              <Star size={20} />
              <h2>Best Candidate for This Job</h2>
            </div>

            {bestCandidate ? (
              <>
                <CandidateCard candidate={bestCandidate} showScore isSelected />
                <div className="decision-summary">
                  <h3>Selection Reason</h3>
                  <p>
                    {bestCandidate.name} is currently the best fit because they scored {bestCandidate.matchScore}%,
                    matched {bestCandidate.matchedSkills?.length || 0} required skill
                    {(bestCandidate.matchedSkills?.length || 0) === 1 ? "" : "s"}, and{" "}
                    {bestCandidate.meetsExperience ? "they meet" : "they do not meet"} the minimum experience
                    requirement.
                  </p>
                </div>
              </>
            ) : (
              <p className="empty-state">Run Basic Match or AI Shortlist first, then select the best candidate.</p>
            )}
          </div>

          <div className="panel">
            <div className="panel-title">
              <CheckCircle2 size={20} />
              <h2>Choose Manually</h2>
            </div>
            <div className="candidate-list">
              {shortlisted.length === 0 ? (
                <p className="empty-state">No shortlisted candidates yet.</p>
              ) : (
                shortlisted.map((item, index) => (
                  <button
                    className={`select-row ${selectedCandidate?._id === item._id ? "active" : ""}`}
                    key={item._id}
                    onClick={() => setSelectedCandidate(item)}
                    type="button"
                  >
                    <span>
                      {index + 1}. {item.name}
                    </span>
                    <strong>{item.matchScore}%</strong>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {activeDashboard === "ai" && (
      <section className="panel ai-panel">
        <div className="panel-heading-row">
          <div className="panel-title">
            <Brain size={20} />
            <h2>AI Recommendation</h2>
          </div>
          <button className="secondary-button compact-button" type="button" onClick={handleAiShortlist} disabled={loading.ai}>
            {loading.ai ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
            Generate
          </button>
        </div>
        <pre>{aiRecommendation || "AI output will appear here after clicking AI Shortlist."}</pre>
      </section>
      )}
    </main>
  );
}

function DashboardTab({ active, icon, label, onClick }) {
  return (
    <button className={`dashboard-tab ${active ? "active" : ""}`} onClick={onClick} type="button">
      {icon}
      <span>{label}</span>
    </button>
  );
}

function CandidateCard({ candidate, showScore = false, isRecommended = false, isSelected = false, onSelect }) {
  const skills = Array.isArray(candidate.skills) ? candidate.skills : [];
  const matchedSkills = Array.isArray(candidate.matchedSkills) ? candidate.matchedSkills : [];

  return (
    <article className="candidate-card">
      <div className="candidate-card-header">
        <div>
          <h3>{candidate.name}</h3>
          <p>{candidate.email}</p>
        </div>
        <div className="card-actions">
          {isRecommended && <span className="recommendation-pill">Top match</span>}
          {isSelected && <span className="selected-pill">Selected</span>}
          {showScore && (
            <div className={`score ${candidate.matchLevel?.toLowerCase() || "low"}`}>
              {candidate.matchScore}%
            </div>
          )}
        </div>
      </div>

      <div className="skill-list">
        {skills.map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
        {skills.length === 0 && <span>No skills added</span>}
      </div>

      <div className="candidate-meta">
        <span>
          {candidate.experience} {Number(candidate.experience) === 1 ? "year" : "years"} experience
        </span>
        {candidate.matchLevel && <span>{candidate.matchLevel} match</span>}
      </div>

      {showScore && matchedSkills.length > 0 && (
        <p className="matched">Matched: {matchedSkills.join(", ")}</p>
      )}

      {candidate.bio && <p className="bio">{candidate.bio}</p>}

      {onSelect && (
        <button className="primary-button select-button" type="button" onClick={onSelect}>
          <Star size={18} />
          Select as Best Candidate
        </button>
      )}
    </article>
  );
}
