
import test from "node:test";
import assert from "node:assert/strict";

import { compileProtocol } from "../src/protocolCompiler.js";

function makeExperiment() {
  return {
    nodes: [
      { id: "control-1", type: "Control" },
      { id: "sample-1", type: "Sample" },
      { id: "image-1", type: "Artifact" },
    ],
  };
}

function makeProtocol() {
  return {
    protocolId: "western-blot-v1",
    rules: [
      {
        id: "rule-control",
        type: "control_signal_below_threshold",
        evidenceNodeId: "control-1",
        threshold: 0.25,
        severity: "critical",
        required: true,
      },
      {
        id: "rule-identity",
        type: "sample_identity_match",
        evidenceNodeId: "sample-1",
        expectedSampleId: "SAMPLE-001",
        severity: "critical",
        required: true,
      },
      {
        id: "rule-image",
        type: "required_evidence",
        evidenceNodeId: "image-1",
        severity: "major",
        required: true,
      },
    ],
  };
}

test("compiles a valid Western blot protocol", () => {
  const result = compileProtocol(makeProtocol(), makeExperiment());

  assert.equal(result.valid, true);
  assert.equal(result.rules.length, 3);
  assert.equal(result.errors.length, 0);
});

test("preserves rule types and protocol identity", () => {
  const result = compileProtocol(makeProtocol(), makeExperiment());

  assert.equal(result.rules[0].type, "control_signal_below_threshold");
  assert.equal(result.rules[0].protocolId, "western-blot-v1");
  assert.equal(result.rules[0].source, "protocol");
});

test("rejects duplicate rule IDs", () => {
  const protocol = makeProtocol();
  protocol.rules[1].id = protocol.rules[0].id;

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "DUPLICATE_RULE_ID"
  ));
});

test("rejects unsupported rule types", () => {
  const protocol = makeProtocol();
  protocol.rules[0].type = "magic_ai_rule";

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "UNSUPPORTED_RULE_TYPE"
  ));
});

test("rejects invalid threshold values", () => {
  const protocol = makeProtocol();
  protocol.rules[0].threshold = "low";

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "INVALID_THRESHOLD"
  ));
});

test("rejects references to nonexistent evidence nodes", () => {
  const protocol = makeProtocol();
  protocol.rules[0].evidenceNodeId = "unknown-node";

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "UNKNOWN_EVIDENCE_NODE"
  ));
});

test("rejects missing expected sample identity", () => {
  const protocol = makeProtocol();
  delete protocol.rules[1].expectedSampleId;

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "MISSING_EXPECTED_SAMPLE_ID"
  ));
});

test("rejects missing protocol rules", () => {
  const protocol = makeProtocol();
  protocol.rules = [];

  const result = compileProtocol(protocol, makeExperiment());

  assert.equal(result.valid, false);
  assert.ok(result.errors.some(
    (error) => error.code === "MISSING_PROTOCOL_RULES"
  ));
});
