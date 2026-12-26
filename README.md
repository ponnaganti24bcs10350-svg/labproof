# 🧪 LabProof
### Evidence-Driven Verification for Wet-Lab Experiments

<p align="center">
  <strong>Build Trust in Experimental Results. Verify Every Claim.</strong>
</p>

<p align="center">
  A fail-closed, evidence-graph-backed verification platform that connects experimental protocols, laboratory evidence, human-reviewed observations, and deterministic verification into one auditable workflow.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Hackathon%20Project-14b8a6?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Verification-Deterministic-6366f1?style=for-the-badge" />
  <img src="https://img.shields.io/badge/AI-Protocol%20Drafting-8b5cf6?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Integrity-Fail--Closed-ef4444?style=for-the-badge" />
</p>

<p align="center">
  <a href="https://labproof-ten.vercel.app/">🌐 Live Application</a> •
  <a href="https://labproof.onrender.com/api/health">⚙️ Backend Health</a> •
  <a href="https://github.com/ponnaganti24bcs10350-svg/labproof">📂 GitHub Repository</a>
</p>

---

## 🌍 The Problem

Scientific experiments generate enormous amounts of data, images, observations, and protocol documentation.

However, experimental conclusions are often difficult to trace back to the exact evidence that supports them.

Common challenges include:

- 🔍 Evidence disconnected from experimental requirements
- 🧬 Sample identity mismatches
- 📄 Protocol requirements that are difficult to validate consistently
- 🧑‍🔬 Observations that require human confirmation
- 🗂️ Missing or incomplete evidence trails
- ⚠️ Results that appear valid despite unresolved verification conditions
- 🔒 Limited traceability between source evidence and final conclusions

A scientific result should not be trusted simply because a system reports success.

**Every conclusion should be traceable, reviewable, and supported by evidence.**

---

## 💡 Our Solution

LabProof is an evidence-driven experimental verification platform that transforms laboratory workflows into structured, traceable, and auditable verification processes.

Instead of treating an experiment as a collection of disconnected files, LabProof builds a relationship between:

- 🧪 Experiments
- 📋 Protocol requirements
- 🧬 Samples
- 🖼️ Experimental artifacts
- 🔎 Extracted observations
- 🧑‍🔬 Human review decisions
- 🔐 Confirmation audit records
- ⚙️ Deterministic verification rules
- 📊 Final verification verdicts

The platform evaluates whether an experiment satisfies its defined requirements using linked evidence and verification rules.

**LabProof does not use AI to declare scientific truth. AI assists with protocol drafting, while the deterministic backend evaluates the verification outcome.**

---

## ✨ Key Features

### 🧬 1. Evidence Graph

LabProof represents experiments as connected evidence structures instead of isolated records.

The graph links:

- Experiments to evidence artifacts
- Observations to their source artifacts
- Observations to sample identities
- Protocol rules to required evidence
- Verification decisions to evaluated evidence

This makes it possible to trace verification outcomes back to their underlying experimental sources.

### 📋 2. Deterministic Protocol Verification

Protocols can be converted into structured verification rules.

The verification engine evaluates configured requirements and produces a verdict based on the evidence, rule outcomes, and unresolved conditions.

Supported rule categories include:

- Sample identity matching
- Required evidence checks
- Control signal threshold checks

The engine records evaluated rules, failures, unresolved requirements, issues, and verification traces.

### 🛡️ 3. Fail-Closed Verification

LabProof is designed to avoid treating missing or untrusted evidence as a successful result.

| Verification Condition | Expected Outcome |
|---|---|
| All required checks satisfied | PASS |
| Confirmed critical requirement failure | FAIL |
| Missing required evidence | INCONCLUSIVE |
| Unconfirmed observation | INCONCLUSIVE |
| Invalid or missing confirmation audit | INCONCLUSIVE |
| Confirmed sample identity mismatch | FAIL |

A successful result must be supported by the configured verification checks.

### 🖼️ 4. Western Blot Evidence Upload

LabProof supports Western blot image uploads as experimental evidence.

The workflow includes:

- Uploading experimental image files
- Associating images with experiments
- Recording sample identifiers
- Processing uploaded evidence
- Extracting candidate observations
- Registering evidence artifacts
- Detecting duplicate image uploads using SHA-256
- Linking generated observations to their source images

Extracted observations remain subject to review and confirmation.

### 🧑‍🔬 5. Human Observation Review

AI-assisted extraction and automated processing should not be treated as unquestionable scientific truth.

LabProof provides an observation review workflow where reviewers can:

- Inspect stored observations
- Review associated evidence
- Examine sample identity metadata
- Confirm, reject, or mark observations uncertain
- Record reviewer information
- Submit review decisions
- Preserve confirmation audit records

Human review is a separate step from deterministic experiment verification.

### 🔐 6. Audit-Backed Confirmation

LabProof checks confirmation audit records before trusting reviewed observations.

This helps preserve a traceable relationship between:

- The original observation
- The recorded review decision
- The reviewer metadata
- The confirmation audit
- The verification process that consumes the observation

A review decision alone does not establish experimental validity.

### 🤖 7. AI-Assisted Protocol Drafting

LabProof integrates OpenAI-powered protocol drafting to assist researchers in converting protocol text into structured, reviewable requirements.

The AI workflow can:

- Extract candidate requirements
- Identify sample IDs and explicitly stated constraints
- Suggest structured verification rules
- Highlight ambiguity
- Generate a protocol draft for review

AI-generated protocols are drafts.

**A human must review and approve the protocol before it is used for deterministic verification. AI does not determine the final experimental verdict.**

### 📊 8. Verification Dashboard

The dashboard provides an overview of experimental verification activity.

It includes:

- Experiment management
- Verification verdicts
- PASS and FAIL summaries
- Backend verification status
- Experiment-level evidence workflows
- Protocol drafting
- Sample identity validation
- Observation review and confirmation
- Verification results and trace information

---

## 🔄 How LabProof Works

```mermaid
flowchart TD
    A[Create Experiment] --> B[Configure Protocol]
    B --> C[Define Expected Sample IDs]
    C --> D[Upload Experimental Evidence]
    D --> E[Process Evidence and Extract Candidates]
    E --> F[Review Observations]
    F --> G[Confirm or Reject Observations]
    G --> H[Validate Identity and Audit]
    H --> I[Build Evidence Graph]
    I --> J[Run Deterministic Verification]
    J --> K{Verification Outcome}
    K -->|All Required Checks Pass| L[PASS]
    K -->|Confirmed Critical Failure| M[FAIL]
    K -->|Missing or Unresolved Evidence| N[INCONCLUSIVE]
```

### Verification Principles

1. Experimental evidence must be connected to its source.
2. Protocol requirements must be explicit and reviewable.
3. Sample identity must be checked against the expected identity.
4. Human-reviewed observations must have valid confirmation records.
5. Missing or unresolved requirements must not be silently ignored.
6. AI-generated content must not independently determine scientific conclusions.
7. Verification results must be traceable to evaluated rules and evidence.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Frontend
        A[React Application]
        B[Experiment Dashboard]
        C[Evidence Upload]
        D[Observation Review]
        E[Verification Results]
        F[AI Protocol Drafting UI]
    end

    subgraph Backend
        G[Express API]
        H[Experiment Management]
        I[Protocol Compiler]
        J[Evidence Processing]
        K[Confirmation Audit]
        L[Deterministic Verifier]
    end

    subgraph Intelligence
        M[OpenAI Protocol Drafting]
    end

    A --> B
    A --> C
    A --> D
    A --> E
    A --> F

    B --> G
    C --> G
    D --> G
    E --> G
    F --> G

    G --> H
    G --> I
    G --> J
    G --> K
    G --> L

    F --> M
    M --> F

    H --> L
    I --> L
    J --> L
    K --> L
```

### Architecture Philosophy

LabProof separates AI-assisted protocol drafting from deterministic verification.

This separation helps prevent an AI-generated interpretation from directly becoming an experimental verdict.

---

## 🧰 Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Frontend Build Tool | Vite |
| Frontend HTTP Client | Axios |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Evidence Upload | Multer |
| Image Processing | Backend image-processing pipeline |
| Integrity Checks | SHA-256 |
| AI Protocol Drafting | OpenAI API |
| Deployment | Vercel + Render |
| Verification | Custom deterministic verification engine |

---

## 🚀 Live Deployment

| Component | URL |
|---|---|
| Frontend | https://labproof-ten.vercel.app/ |
| Backend | https://labproof.onrender.com |
| Backend Health | https://labproof.onrender.com/api/health |
| Source Code | https://github.com/ponnaganti24bcs10350-svg/labproof |

---

## ⚙️ Local Setup

### Prerequisites

Make sure you have:

- Node.js
- npm
- Git
- An OpenAI API key for AI-assisted protocol drafting

### 1. Clone the Repository

```bash
git clone https://github.com/ponnaganti24bcs10350-svg/labproof.git
cd labproof
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Configure Backend Environment

Create a `.env` file inside the backend directory.

```env
PORT=5004
OPENAI_API_KEY=your_openai_api_key
```

Use the actual environment variable names required by the backend configuration. Never commit real API keys or credentials.

### 4. Start the Backend

```bash
npm start
```

Backend:

```text
http://localhost:5004
```

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd frontend
npm install
```

### 6. Configure Frontend Environment

Create a `.env` file inside the frontend directory.

```env
VITE_API_BASE_URL=http://localhost:5004/api
```

### 7. Start the Frontend

```bash
npm run dev
```

Open the local Vite URL displayed in your terminal.

### 8. Build the Frontend

```bash
npm run build
```

---

## 🔌 API Overview

LabProof exposes REST API endpoints for experiment management, evidence handling, protocol drafting, and verification.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/experiments` | List experiments |
| POST | `/api/experiments` | Create an experiment |
| GET | `/api/experiments/:id` | Retrieve experiment details |
| PATCH | `/api/experiments/:id` | Update experiment |
| POST | `/api/experiments/:id/verify` | Run deterministic verification |
| POST | `/api/experiments/:id/validate-identity` | Validate sample identity |
| POST | `/api/images/western-blot` | Upload Western blot evidence |
| POST | `/api/ai/protocol-draft` | Generate an AI-assisted protocol draft |

All endpoints depend on the deployed backend's configured validation and request schemas.

---

## 🧪 Verification Example

### Expected Sample

### Scenario 1: All Requirements Satisfied

```text
Expected Sample ID: sample-002
Observed Sample ID: sample-002
Identity Review: Confirmed
Audit: Valid
Required Evidence: Available
```

**Result: PASS**

All configured verification requirements are satisfied with supporting evidence and valid human confirmation.

### Scenario 2: Sample Identity Mismatch

```text
Expected Sample ID: sample-002
Observed Sample ID: sample-009
Identity Review: Unresolved
```

**Result: INCONCLUSIVE**

The sample identity does not match the expected identity. The experiment remains unresolved and cannot be treated as verified.

### Scenario 3: Missing Required Evidence

```text
Expected Sample ID: sample-002
Observed Sample ID: Missing
Required Evidence: Missing
```

**Result: INCONCLUSIVE**

Verification cannot be completed because required evidence is unavailable.

### Scenario 4: Rejected Human Review

```text
Identity Review: Rejected
Confirmation Audit: Unresolved
```

**Result: INCONCLUSIVE**

Rejected or unconfirmed observations cannot be accepted as verified evidence.

---
### Backend Test Results

LabProof's automated backend test suite validates experiment verification, evidence dependencies, graph integrity, and critical failure handling.

<img width="1003" height="306" alt="image" src="https://github.com/user-attachments/assets/a9d9ad80-6411-4541-b7b2-bb1897193b28" />

### 1. PASS — All Requirements Satisfied
All required evidence, observations, and review confirmations are present.

<img width="1059" height="956" alt="image" src="https://github.com/user-attachments/assets/45605cce-5ea9-4e2c-b100-1c1f55222337" />

### 2. INCONCLUSIVE — Missing Evidence
Verification remains inconclusive when required evidence is unavailable[when sampleid doesnt match]

<img width="1075" height="956" alt="image" src="https://github.com/user-attachments/assets/7e55dea9-c945-45a3-84f9-3c07fa57038c" />

### 3. Human Review — Confirmed Correct
A reviewer confirms the observation and the review is recorded in the audit trail.

<img width="875" height="933" alt="image" src="https://github.com/user-attachments/assets/b885fdad-4455-4ff1-b70d-61327ae1035d" />

### 4. Human Review — Rejected
Rejected observations are not accepted as confirmed evidence.

<img width="864" height="813" alt="image" src="https://github.com/user-attachments/assets/577a8b8b-0a29-4eaf-b8ec-cb235c4133cf" />

## 🔒 Scientific Integrity

LabProof is an experimental evidence verification platform, not a replacement for scientific judgment.

The platform is designed around the following principles:

- **Evidence over assumptions**
- **Explicit requirements over implicit conclusions**
- **Traceability over disconnected records**
- **Human review over blind automation**
- **Deterministic verification over AI-generated verdicts**
- **Fail-closed behavior over unsupported PASS results**
- **Auditability over unverifiable confirmation**

A verification PASS means that the configured verification requirements were satisfied by the available evidence.

It does not automatically establish that an experiment is scientifically true, reproducible, clinically valid, or independently peer-reviewed.

---

## 🎯 Vision

LabProof aims to make experimental verification more transparent, reproducible, and auditable.

By connecting protocols, evidence, observations, sample identity, human review, and deterministic rules, LabProof creates a structured verification layer for laboratory workflows.

The long-term vision is to help researchers and scientific teams answer a fundamental question:

**“Can this experimental conclusion be traced back to the evidence and requirements that support it?”**

---

## 👥 Team

Built for a hackathon by a team passionate about software engineering, scientific integrity, and evidence-driven systems.

---

## 📜 Disclaimer

LabProof is a hackathon prototype intended for research workflow demonstration and experimental evidence verification.

It is not a certified laboratory information management system, clinical diagnostic tool, or substitute for qualified scientific review.

Do not upload confidential, identifiable patient, or restricted laboratory data to the public deployment.

---

<p align="center">
  <strong>🧪 LabProof — Trust the Evidence. Verify the Experiment.</strong>
</p>

<p align="center">
  Built with ❤️ for scientific integrity and evidence-driven research.
</p>
