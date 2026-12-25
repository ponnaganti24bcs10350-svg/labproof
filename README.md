# LabProof — AI-assisted protocol drafting + deterministic experiment verification

LabProof helps structure wet-lab evidence and evaluate it against configured protocol requirements. It returns PASS, FAIL, or INCONCLUSIVE based on the evidence and rules evaluated; it is not a scientific truth engine or a scientifically validated production system.

## AI feature

The **AI Protocol Assistant** accepts natural-language protocol text and uses OpenAI (`gpt-4o-mini` by default) to draft structured candidate rules and identify ambiguities. The generated result is shown as a reviewable JSON draft. It is **not automatically saved or applied** to an experiment. A human must inspect and edit the rules and ensure evidence node references are valid.

AI drafts are restricted to the rule types currently supported by LabProof:
- `control_signal_below_threshold`
- `sample_identity_match`
- `required_evidence`

The AI must not invent thresholds, sample IDs, or requirements. Ambiguous details are returned for review. The existing deterministic verifier—not the model—produces experiment verdicts.

## Run locally

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Add your OPENAI_API_KEY to backend/.env
npm run dev
```

API runs on port `5004` by default. Health check: `http://localhost:5004/api/health`.

AI protocol draft endpoint:

```http
POST /api/ai/protocol-draft
Content-Type: application/json

{"protocolText":"Paste protocol text here (minimum 30 characters)"}
```

The endpoint accepts up to 12,000 characters. It returns the model name, a structured draft, ambiguity list, and human-review notice. Keep the API key only in the backend environment; never expose it in Vite frontend variables or source code.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend uses `VITE_API_BASE_URL` if set, otherwise `http://localhost:5004/api`.

## Safety and limitations

- AI-generated rules are suggestions, not validated protocol truth.
- Human review is mandatory before use in verification.
- AI does not decide PASS / FAIL / INCONCLUSIVE.
- Image processing in this prototype extracts candidate dark regions; it does not identify proteins or biologically interpret Western blots.
- Do not submit confidential, personal, or sensitive laboratory data to an external AI provider without authorization and appropriate data governance.
- Configure CORS to allow only your frontend origin(s) in deployment.
