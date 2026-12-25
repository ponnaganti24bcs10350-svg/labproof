import express from "express";

const router = express.Router();

const SUPPORTED_RULE_TYPES = new Set([
  "control_signal_below_threshold",
  "sample_identity_match",
  "required_evidence",
]);

router.post("/protocol-draft", async (req, res) => {
  const protocolText =
    typeof req.body?.protocolText === "string"
      ? req.body.protocolText.trim()
      : "";

  if (protocolText.length < 30) {
    return res.status(400).json({
      success: false,
      error: "PROTOCOL_TEXT_TOO_SHORT",
      message: "Paste a protocol with at least 30 characters.",
    });
  }

  if (protocolText.length > 12000) {
    return res.status(413).json({
      success: false,
      error: "PROTOCOL_TEXT_TOO_LONG",
      message: "Protocol text must be 12,000 characters or fewer.",
    });
  }

  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({
      success: false,
      error: "AI_NOT_CONFIGURED",
      message: "Add GROQ_API_KEY to backend environment.",
    });
  }

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.GROQ_PROTOCOL_MODEL || "openai/gpt-oss-120b",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `You are LabProof's protocol drafting assistant. Convert wet-lab protocol text into a REVIEWABLE DRAFT, never a scientific verdict. Return JSON with protocolId (string), rules (array), ambiguities (array of strings), summary (string). Rules use only: control_signal_below_threshold, sample_identity_match, required_evidence. Each rule contains id, type, severity(critical|major|minor), required(boolean), evidenceNodeId(string). For control_signal_below_threshold include finite numeric threshold. For sample_identity_match include expectedSampleId. For required_evidence include evidenceDescription. Never invent thresholds, sample IDs, control values, or requirements absent from text. If unclear, list ambiguity and omit that rule. Human review is mandatory before use in deterministic verification.`,
            },
            { role: "user", content: protocolText },
          ],
        }),
      }
    );

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: "AI_PROVIDER_ERROR",
        message: payload.error?.message || "Groq AI request failed.",
      });
    }

    let draft;

    try {
      draft = JSON.parse(payload.choices?.[0]?.message?.content);
    } catch {
      return res.status(502).json({
        success: false,
        error: "AI_INVALID_JSON",
        message: "The model returned an unreadable draft. Please retry.",
      });
    }

    if (!draft || !Array.isArray(draft.rules) || !Array.isArray(draft.ambiguities)) {
      return res.status(502).json({
        success: false,
        error: "AI_INVALID_DRAFT",
        message: "The model response did not match the protocol draft structure.",
      });
    }

    const safeRules = draft.rules.filter(
      (rule) =>
        rule &&
        SUPPORTED_RULE_TYPES.has(rule.type) &&
        typeof rule.id === "string" &&
        typeof rule.evidenceNodeId === "string" &&
        typeof rule.required === "boolean" &&
        ["critical", "major", "minor"].includes(rule.severity) &&
        (rule.type !== "control_signal_below_threshold" ||
          (typeof rule.threshold === "number" &&
            Number.isFinite(rule.threshold))) &&
        (rule.type !== "sample_identity_match" ||
          (typeof rule.expectedSampleId === "string" &&
            rule.expectedSampleId.trim())) &&
        (rule.type !== "required_evidence" ||
          typeof rule.evidenceDescription === "string")
    );

    return res.json({
      success: true,
      provider: "Groq",
      model: process.env.GROQ_PROTOCOL_MODEL || "openai/gpt-oss-120b",
      humanReviewRequired: true,
      draft: {
        protocolId: String(draft.protocolId || "ai-protocol-draft").slice(0, 100),
        rules: safeRules,
        ambiguities: draft.ambiguities.map(String).slice(0, 50),
        summary: String(draft.summary || "AI-generated protocol draft").slice(0, 2000),
      },
      notice:
        "AI-generated draft only. Review and confirm every rule; LabProof's deterministic verifier, not the AI, determines the experiment verdict.",
    });
  } catch (error) {
    return res.status(502).json({
      success: false,
      error: "AI_REQUEST_FAILED",
      message: error.message || "Could not contact Groq.",
    });
  }
});

export default router;
