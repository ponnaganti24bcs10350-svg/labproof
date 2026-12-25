import { useEffect, useState } from "react";
import EvidenceGraph from "./EvidenceGraph";
import {
  ShieldCheck,
  FlaskConical,
  FileCheck2,
  Activity,
  Plus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock3,
  Play,
  Database,
  Sparkles,
  Copy,
} from "lucide-react";

import { api } from "./api";
import "./App.css";

function StatusBadge({ status }) {
  const styles = {
    PASS: "pass",
    FAIL: "fail",
    INCONCLUSIVE: "inconclusive",
  };

  return (
    <span className={`status-badge ${styles[status] || "pending"}`}>
      {status || "PENDING"}
    </span>
  );
}

function StatCard({ icon: Icon, title, value, subtitle }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">
        <Icon size={20} />
      </div>
      <div>
        <p className="stat-title">{title}</p>
        <h2>{value}</h2>
        <span className="stat-subtitle">{subtitle}</span>
      </div>
    </div>
  );
}


function ObservationReview({ experiment, observation, onReviewed }) {
  const [reviewerId, setReviewerId] = useState("");
  const [extractedBy, setExtractedBy] = useState("extractor-1");
  const [observedSampleId, setObservedSampleId] = useState(
    observation.observedSampleId || observation.sampleId || ""
  );
  const [note, setNote] = useState("");
  const [method, setMethod] = useState("human_review");
  const [decision, setDecision] = useState("confirmed");
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const confirmation = observation.confirmation;
  const auditRecord = observation.auditRecord;
  const currentDecision = confirmation?.decision || "pending";
  const hasAudit = Boolean(auditRecord?.recordHash || confirmation?.auditHash);

  async function submitReview() {
    if (!reviewerId.trim()) {
      setReviewError("Enter a reviewer ID to record who performed this review.");
      return;
    }

    if (!extractedBy.trim()) {
      setReviewError("Enter the extractor ID for this observation.");
      return;
    }

    if (!observedSampleId.trim()) {
      setReviewError("Observed sample ID is required for every review decision.");
      return;
    }

    try {
      setSubmitting(true);
      setReviewError("");

      await api.confirmObservation(experiment.id, observation.id, {
        method,
        decision,
        reviewerId: reviewerId.trim(),
        extractedBy: extractedBy.trim(),
        observedSampleId: observedSampleId.trim(),
        note: note.trim(),
        timestamp: new Date().toISOString(),
      });

      await onReviewed();
    } catch (err) {
      setReviewError(err.message || "Could not submit the observation review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="observation-review-card">
      <div className="observation-review-heading">
        <div>
          <strong>{observation.name || "Observation"}</strong>
          <p>Observation ID: {observation.id}</p>
          <p>Sample: {observation.sampleId || "Not recorded"}</p>
        </div>
       <span
  className={`status-badge ${
    currentDecision === "confirmed"
      ? "pass"
      : currentDecision === "rejected"
        ? "fail"
        : "inconclusive"
  }`}
>
  {currentDecision === "confirmed"
    ? "REVIEW CONFIRMED"
    : currentDecision === "rejected"
      ? "REVIEW REJECTED"
      : currentDecision === "uncertain"
        ? "REVIEW UNCERTAIN"
        : "PENDING REVIEW"}
</span>
      </div>

      {confirmation && (
        <div className="review-audit-summary">
          <p>Review method: {confirmation.method || "Not recorded"}</p>
          <p>Reviewer label: {confirmation.reviewerId || "Not recorded"}</p>
          <p>Review timestamp: {confirmation.timestamp || "Not recorded"}</p>
          <p>Audit hash recorded: {hasAudit ? "Yes" : "No"}</p>
          <p>Decision: {confirmation.decision || "Not recorded"}</p>
          {confirmation.note && <p>Review note: {confirmation.note}</p>}
        </div>
      )}

      <div className="create-form observation-review-form">
        <input
          value={reviewerId}
          onChange={(event) => setReviewerId(event.target.value)}
          placeholder="Reviewer ID / label"
          aria-label="Reviewer ID"
        />
        <input
          value={extractedBy}
          onChange={(event) => setExtractedBy(event.target.value)}
          placeholder="Observation extracted by (ID)"
          aria-label="Extractor ID"
        />
        <input
          value={observedSampleId}
          onChange={(event) => setObservedSampleId(event.target.value)}
          placeholder="Observed sample ID"
          aria-label="Observed sample ID"
        />
        <select value={method} onChange={(event) => setMethod(event.target.value)} aria-label="Review method">
          <option value="human_review">Human review</option>
          <option value="independent_check">Independent check</option>
        </select>
        <select value={decision} onChange={(event) => setDecision(event.target.value)} aria-label="Review decision">
          <option value="confirmed">Confirm observation</option>
          <option value="rejected">Reject observation</option>
          <option value="uncertain">Mark uncertain</option>
        </select>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Review note: explain what was checked"
          aria-label="Review note"
          rows={3}
        />
        {reviewError && <div className="error-banner">{reviewError}</div>}
        <button className="primary-button" type="button" onClick={submitReview} disabled={submitting}>
          {submitting ? "Submitting review..." : "Submit review decision"}
        </button>
      </div>
      <p className="form-hint">
        A reviewer ID is a recorded label, not authentication. A decision is not evidence of scientific truth; verification uses the backend's audit and protocol checks.
      </p>
    </article>
  );
}

function VerificationPanel({ result, experiment }) {
  if (!result) return null;

  const verdict = result.verdict || result.status || "INCONCLUSIVE";
  const trace = result.trace || {};

  // Count rules from the selected experiment's configured protocol.
  // Never infer the total from the verifier response when it omits that field.
  const configuredRules = Array.isArray(experiment?.protocol?.rules)
    ? experiment.protocol.rules
    : [];
  const rulesEvaluated =
    Number.isFinite(result.rulesEvaluated)
      ? result.rulesEvaluated
      : Number.isFinite(result.totalRules)
        ? result.totalRules
        : configuredRules.length;

  const failedRules = Array.isArray(trace.failedRules)
    ? trace.failedRules
    : [];
  const unresolvedRules = Array.isArray(trace.unresolvedRules)
    ? trace.unresolvedRules
    : [];
  const passedRules = Array.isArray(trace.passedRules)
    ? trace.passedRules
    : [];

  const failed = failedRules.length;
  const unresolved = unresolvedRules.length;
  const passed =
    passedRules.length > 0
      ? passedRules.length
      : Math.max(0, rulesEvaluated - failed - unresolved);

  const issues = [
    ...(result.issues || []),
    ...(result.failures || []),
    ...(result.errors || []),
  ];

  const summary =
    result.summary ||
    result.message ||
    "Verification completed against the configured evidence and protocol rules.";

  return (
    <div className={`verification-panel verification-${verdict.toLowerCase()}`}>
      <div className="verification-heading">
        <div>
          <span className="welcome-label">VERIFICATION RESULT</span>
          <h2>Experiment Verdict</h2>
        </div>

        <StatusBadge status={verdict} />
      </div>

      <p className="verification-summary">{summary}</p>

      <div className="verification-metrics">
        <div>
          <span>Rules evaluated:</span>
          <strong>{rulesEvaluated}</strong>
        </div>

        <div>
          <span>Passed:</span>
          <strong>{passed}</strong>
        </div>

        <div>
          <span>Failed:</span>
          <strong>{failed}</strong>
        </div>

        <div>
          <span>Unresolved:</span>
          <strong>{unresolved}</strong>
        </div>
      </div>
<div className="verification-trace">
  <h3>Verification Trace</h3>

  <div className="trace-flow">
    <div className="trace-node">
      <span className="trace-step">01</span>
      <strong>Experiment</strong>
      <small>Verification initiated</small>
    </div>

    <div className="trace-connector">→</div>

    <div className="trace-node">
      <span className="trace-step">02</span>
      <strong>Evidence Graph</strong>
      <small>{trace.visitedNodes?.length || 0} nodes visited</small>
    </div>

    <div className="trace-connector">→</div>

    <div className={`trace-node ${
      failed > 0 ? "trace-failed" : unresolved > 0 ? "trace-unresolved" : "trace-passed"
    }`}>
      <span className="trace-step">03</span>
      <strong>Rule Evaluation</strong>
      <small>
        {failed} failed · {unresolved} unresolved
      </small>
    </div>

    <div className="trace-connector">→</div>

    <div className={`trace-node trace-verdict-${verdict.toLowerCase()}`}>
      <span className="trace-step">04</span>
      <strong>Final Verdict</strong>
      <small>{verdict}</small>
    </div>
  </div>
</div>
     {issues.length > 0 && (
  <div className="verification-issues">
    <h3>
      <AlertTriangle size={18} />
      Verification Findings
      <span className="finding-count">{issues.length}</span>
    </h3>

    <div className="finding-list">
      {issues.map((issue, index) => {
        const severity = issue.severity || "warning";

        return (
          <div
            className={`finding-card finding-${severity.toLowerCase()}`}
            key={`${issue.code || "issue"}-${index}`}
          >
            <div className="finding-card-header">
              <span className={`finding-severity ${severity.toLowerCase()}`}>
                {severity}
              </span>

              <strong>
                {issue.code || "VERIFICATION_ISSUE"}
              </strong>
            </div>

            <p>
              {typeof issue === "string"
                ? issue
                : issue.message ||
                  issue.description ||
                  "Verification issue detected."}
            </p>

            <div className="finding-metadata">
              {issue.ruleId && (
                <span>
                  Rule: <code>{issue.ruleId}</code>
                </span>
              )}

              {issue.evidenceNodeId && (
                <span>
                  Evidence: <code>{issue.evidenceNodeId}</code>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  </div>
)}

      <p className="verification-disclaimer">
        This verdict reflects the configured deterministic checks and
        supplied evidence. PASS does not establish universal scientific
        truth or replace expert review.
      </p>
    </div>
  );
}


export default function App() {
  const [experiments, setExperiments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [protocolText, setProtocolText] = useState("");
  const [aiDraft, setAiDraft] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const [name, setName] = useState("");
  const [sampleIds, setSampleIds] = useState("");

  const [selected, setSelected] = useState(null);

  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState(null);

  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);

  const [savingEvidence, setSavingEvidence] = useState(false);
  const [westernBlotFile, setWesternBlotFile] = useState(null);
  const [westernBlotSampleId, setWesternBlotSampleId] = useState("");
  const [uploadingWesternBlot, setUploadingWesternBlot] = useState(false);

  const [artifactName, setArtifactName] = useState("");
  const [artifactSampleId, setArtifactSampleId] = useState("");
  const [artifactType, setArtifactType] = useState("western-blot");

  const [observationLabel, setObservationLabel] = useState("");
  const [observationSampleId, setObservationSampleId] = useState("");
  const [observationArtifactId, setObservationArtifactId] = useState("");

  async function handleAIDraftProtocol(event) {
    event.preventDefault();
    setAiLoading(true);
    setAiError("");
    setAiDraft(null);
    try {
      const result = await api.draftProtocolWithAI(protocolText);
      setAiDraft(result);
    } catch (err) {
      setAiError(err.message || "AI protocol drafting failed. Check backend configuration.");
    } finally {
      setAiLoading(false);
    }
  }

  async function loadExperiments() {
    setLoading(true);
    setError("");

    try {
      const result = await api.listExperiments();
      setExperiments(result.experiments || []);
    } catch (err) {
      setError(err.message || "Failed to load experiments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadExperiments();
  }, []);

  async function refreshSelected(id) {
    const result = await api.getExperiment(id);

    setSelected(result.experiment);

    setExperiments((previous) =>
      previous.map((experiment) =>
        experiment.id === id ? result.experiment : experiment
      )
    );
  }
  async function handleDesignateIdentityObservation(observationId) {
  if (!selected) return;

  try {
    setError("");
    setVerificationResult(null);
    setValidationResult(null);

    const result = await api.updateExperiment(selected.id, {
      identityObservationId: observationId || null,
    });

    setSelected(result.experiment);
    await loadExperiments();
  } catch (err) {
    setError(err.message || "Failed to designate identity observation.");
  }
}

  async function handleCreate(event) {
  event.preventDefault();

  if (!name.trim()) {
    setError("Enter an experiment name.");
    return;
  }

  const expectedSampleIds = sampleIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (expectedSampleIds.length === 0) {
    setError("Enter at least one expected sample ID.");
    return;
  }

  if (new Set(expectedSampleIds).size !== expectedSampleIds.length) {
    setError("Duplicate sample IDs are not allowed.");
    return;
  }

 const protocol = {
  protocolId: "western-blot-standard-v1",
  rules: [
    {
      id: "sample-identity-check",
      type: "sample_identity_match",
      severity: "critical",
      required: true,
      evidenceNodeId: "verification-observation",
      expectedSampleId: expectedSampleIds[0],
    },
  ],
};

  try {
    setError("");

    const result = await api.createExperiment({
      name: name.trim(),
      expectedSampleIds,
      protocol,
      observations: [],
artifacts: [],
identityObservationId: null,
    });

    setName("");
    setSampleIds("");
    setCreating(false);
    setSelected(result.experiment);
    setValidationResult(null);
    setVerificationResult(null);

    await loadExperiments();
  } catch (err) {
    setError(err.message || "Failed to create experiment.");
  }
}

  async function handleValidateIdentity() {
    if (!selected) return;

    try {
      setError("");
      setValidationResult(null);
      setValidating(true);

      const result = await api.validateIdentity(selected.id);

      setValidationResult(result.identityValidation);
    } catch (err) {
      setError(err.message || "Identity validation request failed.");
    } finally {
      setValidating(false);
    }
  }

  async function handleVerifyExperiment() {
    if (!selected) return;

    try {
      setError("");
      setVerificationResult(null);
      setVerifying(true);

      const result = await api.verifyExperiment(selected.id);

      setVerificationResult(result.verification);
    } catch (err) {
      setError(err.message || "Experiment verification failed.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleUploadWesternBlot(event) {
    event.preventDefault();

    if (!selected) return;

    if (!westernBlotFile) {
      setError("Select a Western Blot image to upload.");
      return;
    }

    const sampleId = westernBlotSampleId.trim();

    if (!sampleId) {
      setError("Enter the image sample ID.");
      return;
    }

    if (!selected.expectedSampleIds.includes(sampleId)) {
      setError("Image sample ID must match an expected sample.");
      return;
    }

    try {
      setUploadingWesternBlot(true);
      setError("");
      setValidationResult(null);
      setVerificationResult(null);

      await api.uploadWesternBlot(
        westernBlotFile,
        selected.id,
        sampleId
      );

      setWesternBlotFile(null);
      setWesternBlotSampleId("");

      // Fetch the server-stored experiment. Upload now registers
      // the artifact and candidate observations in the backend.
      await refreshSelected(selected.id);
      await loadExperiments();
    } catch (err) {
      setError(err.message || "Western Blot upload failed.");
    } finally {
      setUploadingWesternBlot(false);
    }
  }

  async function handleAddArtifact(event) {
    event.preventDefault();

    if (!selected) return;

    if (!artifactName.trim() || !artifactSampleId.trim()) {
      setError("Enter an artifact name and sample ID.");
      return;
    }

    if (!selected.expectedSampleIds.includes(artifactSampleId.trim())) {
      setError("Artifact sample ID must match an expected sample.");
      return;
    }

    const artifact = {
      id: crypto.randomUUID(),
      name: artifactName.trim(),
      type: artifactType,
      sampleId: artifactSampleId.trim(),
      status: "REGISTERED",
    };

    try {
      setSavingEvidence(true);
      setError("");
      setVerificationResult(null);

      const result = await api.updateExperiment(selected.id, {
        artifacts: [...(selected.artifacts || []), artifact],
      });

      setSelected(result.experiment);

      setArtifactName("");
      setArtifactSampleId("");

      await loadExperiments();
    } catch (err) {
      setError(err.message || "Failed to save artifact.");
    } finally {
      setSavingEvidence(false);
    }
  }

  async function handleAddObservation(event) {
    event.preventDefault();

    if (!selected) return;

    if (!observationLabel.trim() || !observationSampleId.trim()) {
      setError("Enter an observation and sample ID.");
      return;
    }

    if (
      !selected.expectedSampleIds.includes(
        observationSampleId.trim()
      )
    ) {
      setError("Observation sample ID must match an expected sample.");
      return;
    }

    const observation = {
  id: crypto.randomUUID(),
  name: observationLabel.trim(),
  sampleId: observationSampleId.trim(),
  artifactId: observationArtifactId || null,
  confirmed: false,
  status: "UNCONFIRMED",
};

    try {
      setSavingEvidence(true);
      setError("");
      setVerificationResult(null);

      const result = await api.updateExperiment(selected.id, {
        observations: [
          ...(selected.observations || []),
          observation,
        ],
      });

      setSelected(result.experiment);

      setObservationLabel("");
      setObservationSampleId("");
      setObservationArtifactId("");

      await loadExperiments();
    } catch (err) {
      setError(err.message || "Failed to save observation.");
    } finally {
      setSavingEvidence(false);
    }
  }

  const total = experiments.length;

  const passCount = experiments.filter(
    (experiment) => experiment.verdict === "PASS"
  ).length;

  const failCount = experiments.filter(
    (experiment) => experiment.verdict === "FAIL"
  ).length;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1>LabProof</h1>
            <p>Scientific Evidence Engine</p>
          </div>
        </div>

        <nav>
          <div className="nav-item active">
            <Activity size={18} />
            Dashboard
          </div>

          <div className="nav-item">
            <FlaskConical size={18} />
            Experiments
          </div>

          <div className="nav-item">
            <FileCheck2 size={18} />
            Verification
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="system-indicator" />
          Verification engine
          <span>Ready</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              SCIENTIFIC INTEGRITY PLATFORM
            </span>
            <h2>Evidence Dashboard</h2>
          </div>

          <button
            className="secondary-button"
            onClick={loadExperiments}
            disabled={loading}
          >
            <RefreshCw size={16} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </header>

        <section className="welcome-panel">
          <div>
            <span className="welcome-label">
              LABPROOF VERIFICATION
            </span>

            <h2>
              Verify the evidence.
              <br />
              Validate the experiment.
            </h2>

            <p>
              Trace AI conclusions back to experimental evidence,
              protocol requirements, and verified observations.
            </p>
          </div>

          <div className="welcome-graphic">
            <ShieldCheck size={100} strokeWidth={1.2} />
            <div className="graphic-orbit orbit-one" />
            <div className="graphic-orbit orbit-two" />
          </div>
        </section>

        <section className="ai-protocol-panel">
          <div className="section-header">
            <div>
              <span className="ai-label"><Sparkles size={15} /> AI-ASSISTED PROTOCOL DRAFTING</span>
              <h2>Turn protocol text into reviewable rules</h2>
              <p>OpenAI extracts candidate requirements and flags ambiguity. A human must review them; the deterministic verifier still decides the verdict.</p>
            </div>
          </div>
          <form className="ai-protocol-form" onSubmit={handleAIDraftProtocol}>
            <textarea value={protocolText} onChange={(event) => setProtocolText(event.target.value)} rows={5} maxLength={12000} placeholder="Paste the wet-lab protocol here… Include explicit thresholds, sample IDs, controls, and evidence requirements." required />
            <div className="ai-form-footer"><span>{protocolText.length}/12,000 characters · Do not paste confidential or identifiable patient data.</span><button className="primary-button" type="submit" disabled={aiLoading || protocolText.trim().length < 30}><Sparkles size={16} />{aiLoading ? "Drafting with AI…" : "Generate protocol draft"}</button></div>
          </form>
          {aiError && <div className="error-banner">{aiError}</div>}
          {aiDraft && <div className="ai-draft-result">
            <div className="ai-result-heading"><strong>AI draft — human review required</strong><span>{aiDraft.model} · {aiDraft.draft.rules.length} candidate rules</span></div>
            <p>{aiDraft.draft.summary}</p>
            {aiDraft.draft.ambiguities.length > 0 && <div className="ai-ambiguities"><strong>Ambiguities to resolve</strong><ul>{aiDraft.draft.ambiguities.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
            <pre>{JSON.stringify(aiDraft.draft, null, 2)}</pre>
            <button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(JSON.stringify(aiDraft.draft, null, 2))}><Copy size={15} /> Copy draft JSON</button>
            <p className="form-hint">This draft is not automatically saved or applied to an experiment. Check every rule, resolve ambiguities, and ensure evidenceNodeId references match your experiment graph before use.</p>
          </div>}
        </section>

        <section className="stats-grid">
          <StatCard
            icon={FlaskConical}
            title="Experiments"
            value={total}
            subtitle="Registered experiments"
          />

          <StatCard
            icon={CheckCircle2}
            title="Verified"
            value={passCount}
            subtitle="Experiments with PASS verdict"
          />

          <StatCard
            icon={AlertTriangle}
            title="Failed"
            value={failCount}
            subtitle="Experiments with FAIL verdict"
          />

          <StatCard
            icon={Clock3}
            title="Engine"
            value="Ready"
            subtitle="Backend verification modules"
          />
        </section>

        <section className="experiments-section">
          <div className="section-header">
            <div>
              <h2>Experiments</h2>
              <p>
                Manage experimental evidence and verification workflows.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() => {
                setCreating(true);
                setError("");
              }}
            >
              <Plus size={17} />
              New experiment
            </button>
          </div>

          {creating && (
            <form className="create-form" onSubmit={handleCreate}>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Experiment name"
                required
              />

              <input
                value={sampleIds}
                onChange={(event) => setSampleIds(event.target.value)}
                placeholder="Expected sample IDs (e.g. SAMPLE-001, SAMPLE-002)"
                required
              />

              <p className="form-hint">
                Enter sample IDs separated by commas. These IDs will be
                used to validate evidence identity.
              </p>

              <button className="primary-button" type="submit">
                Create experiment
              </button>

              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setCreating(false);
                  setName("");
                  setSampleIds("");
                  setError("");
                }}
              >
                Cancel
              </button>
            </form>
          )}

          {error && (
            <div className="error-banner">
              <XCircle size={18} />
              {error}
            </div>
          )}

          {loading ? (
            <div className="empty-state">
              Loading experiments...
            </div>
          ) : experiments.length === 0 ? (
            <div className="empty-state">
              <FlaskConical size={35} />
              <h3>No experiments yet</h3>
              <p>
                Create your first experiment to begin organizing evidence.
              </p>
            </div>
          ) : (
            <div className="experiment-list">
              {experiments.map((experiment) => (
                <button
                  className="experiment-row"
                  key={experiment.id}
                  onClick={() => {
                    setSelected(experiment);
                    setValidationResult(null);
                    setVerificationResult(null);
                    setError("");
                  }}
                >
                  <div className="experiment-icon">
                    <FlaskConical size={20} />
                  </div>

                  <div className="experiment-info">
                    <strong>{experiment.name}</strong>
                    <span>{experiment.id}</span>
                  </div>

                  <StatusBadge
                    status={experiment.verdict || "INCONCLUSIVE"}
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {selected && (
          <section className="detail-panel">
            <div className="section-header">
              <h2>{selected.name}</h2>

              <button
                className="secondary-button"
                onClick={() => {
                  setSelected(null);
                  setValidationResult(null);
                  setVerificationResult(null);
                }}
              >
                Close
              </button>
            </div>

            <p className="detail-id">
              Experiment ID: {selected.id}
            </p>

            <p>
              Expected sample IDs:{" "}
              {Array.isArray(selected.expectedSampleIds)
                ? selected.expectedSampleIds.join(", ")
                : "Not configured"}
            </p>

            <div className="verification-actions">
              <button
                className="secondary-button"
                onClick={handleValidateIdentity}
                disabled={validating}
              >
                <ShieldCheck size={17} />
                {validating
                  ? "Validating..."
                  : "Validate sample identity"}
              </button>

              <button
                className="primary-button"
                onClick={handleVerifyExperiment}
                disabled={verifying}
              >
                <Play size={17} />
                {verifying
                  ? "Running verification..."
                  : "Verify Experiment"}
              </button>
            </div>

            {validationResult && (
              <div
                className={
                  validationResult.valid
                    ? "validation-success"
                    : "validation-error"
                }
              >
                <h3>
                  {validationResult.valid
                    ? "Identity validation passed"
                    : "Identity validation failed"}
                </h3>

                {validationResult.errors?.length > 0 && (
                  <ul>
                    {validationResult.errors.map((item, index) => (
                      <li key={`${item}-${index}`}>{item}</li>
                    ))}
                  </ul>
                )}

                {validationResult.valid && (
                  <p>
                    Sample identity metadata passed the configured checks.
                    This does not establish experimental validity.
                  </p>
                )}
              </div>
            )}

            <VerificationPanel result={verificationResult} experiment={selected} />

            <section className="evidence-entry-section">
              <h3>Upload Western Blot Image</h3>
              <p className="form-hint">
                Upload an image to register it as an artifact and save extracted candidate regions for review. Extracted regions remain unconfirmed.
              </p>
              <form className="create-form" onSubmit={handleUploadWesternBlot}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => setWesternBlotFile(event.target.files?.[0] || null)}
                  required
                />
                <input
                  value={westernBlotSampleId}
                  onChange={(event) => setWesternBlotSampleId(event.target.value)}
                  placeholder="Image sample ID"
                  required
                />
                <button
                  className="primary-button"
                  type="submit"
                  disabled={uploadingWesternBlot}
                >
                  {uploadingWesternBlot ? "Uploading and registering..." : "Upload Western Blot"}
                </button>
              </form>
            </section>

            <div className="evidence-entry-section">
              <h3>Add Artifact</h3>

              <form className="create-form" onSubmit={handleAddArtifact}>
                <input
                  value={artifactName}
                  onChange={(event) =>
                    setArtifactName(event.target.value)
                  }
                  placeholder="Artifact name (e.g. blot image)"
                  required
                />

                <input
                  value={artifactSampleId}
                  onChange={(event) =>
                    setArtifactSampleId(event.target.value)
                  }
                  placeholder="Sample ID"
                  required
                />

                <select
                  value={artifactType}
                  onChange={(event) =>
                    setArtifactType(event.target.value)
                  }
                >
                  <option value="western-blot">Western Blot</option>
                  <option value="microscopy">Microscopy</option>
                  <option value="gel-image">Gel Image</option>
                  <option value="other">Other</option>
                </select>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={savingEvidence}
                >
                  {savingEvidence ? "Saving..." : "Save Artifact"}
                </button>
              </form>

              <h3>Add Observation</h3>

              <form
                className="create-form"
                onSubmit={handleAddObservation}
              >
                <input
                  value={observationLabel}
                  onChange={(event) =>
                    setObservationLabel(event.target.value)
                  }
                  placeholder="Observation description"
                  required
                />

                <input
                  value={observationSampleId}
                  onChange={(event) =>
                    setObservationSampleId(event.target.value)
                  }
                  placeholder="Sample ID"
                  required
                />

                <select
                  value={observationArtifactId}
                  onChange={(event) =>
                    setObservationArtifactId(event.target.value)
                  }
                >
                  <option value="">No linked artifact</option>

                  {(selected.artifacts || []).map((artifact) => (
                    <option key={artifact.id} value={artifact.id}>
                      {artifact.name || artifact.id}
                    </option>
                  ))}
                </select>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={savingEvidence}
                >
                  {savingEvidence ? "Saving..." : "Save Observation"}
                </button>
              </form>
            </div>

            <section className="observation-review-section">
              <h3>Observation Review & Confirmation</h3>
              <p className="form-hint">
                Review each stored observation against its linked source evidence, then submit a recorded decision.
              </p>
              {(selected.observations || []).length === 0 ? (
                <div className="empty-state">Add an observation above to begin review.</div>
              ) : (
                (selected.observations || []).map((observation) => (
                  <ObservationReview
                    key={observation.id}
                    experiment={selected}
                    observation={observation}
                    onReviewed={async () => {
                      setVerificationResult(null);
                      setValidationResult(null);
                      await refreshSelected(selected.id);
                      await loadExperiments();
                    }}
                  />
                ))
              )}
            </section>
            <section className="evidence-entry-section">
  <h3>Designate Sample Identity Evidence</h3>

  <p className="form-hint">
    Select one explicitly reviewed observation as the evidence
    for the sample identity check. Only confirmed observations
    with audit records are eligible.
  </p>

  <select
    value={selected.identityObservationId || ""}
    onChange={(event) =>
      handleDesignateIdentityObservation(event.target.value)
    }
  >
    <option value="">No identity observation designated</option>

    {(selected.observations || [])
      .filter(
        (observation) =>
          observation.confirmation?.decision === "confirmed" &&
          Boolean(
            observation.auditRecord?.recordHash ||
            observation.confirmation?.auditHash
          )
      )
      .map((observation) => (
        <option key={observation.id} value={observation.id}>
          {observation.name || observation.id} — Sample:{" "}
          {observation.sampleId}
        </option>
      ))}
  </select>

  <p className="form-hint">
    Currently designated:{" "}
    {selected.identityObservationId || "None"}
  </p>
</section>

            <div className="evidence-record-list">
              <h3>
                <Database size={17} />
                Stored Evidence Records
              </h3>

              <p>
                Artifacts: {(selected.artifacts || []).length}
                {" | "}
                Observations: {(selected.observations || []).length}
              </p>
            </div>

            <EvidenceGraph experiment={selected} />
          </section>
        )}
      </main>
    </div>
  );
}