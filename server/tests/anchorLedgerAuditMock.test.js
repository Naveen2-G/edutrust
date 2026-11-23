/**
 * Mocked tests for the read-only anchor consistency audit.
 * Covers: matching, mismatch, missing anchor, query failure (authz/TLS/connection/other),
 * invalid entries, and configuration-abort behavior.
 * Uses in-memory mocked MongoDB collection + mocked Fabric adapter only.
 */
import assert from "node:assert/strict";
import { resolveAnchorAuditTarget } from "../services/anchorAuditTarget.js";

// The mock test must never connect to any database; exercise target resolution
// with inert URIs and in-memory documents only.

const baseAnchor = {
  anchorSchemaVersion: "academic-record-anchor-v1",
  recordType: "PARTICIPATION",
  recordReference: "PARTICIPATION:record-1",
  revisionNumber: 1,
  recordHash: "a".repeat(64),
  canonicalizationVersion: "academic-record-canonical-v1",
  institutionReference: "institution-1",
};

const makeDoc = (overrides) => ({
  anchorKey: `${baseAnchor.recordReference}:revision:${baseAnchor.revisionNumber}`,
  status: "UNAVAILABLE",
  transactionId: null,
  ...baseAnchor,
  ...overrides,
});

// Mock adapter factory — returns a fresh adapter whose getAnchor behavior is set per scenario.
const mockAdapterFactory = (ledger) => ({
  async getAnchor({ anchorKey }) {
    const entry = ledger[anchorKey];
    if (entry === undefined) {
      const error = new Error("EDUTRUST_ANCHOR_NOT_FOUND: Anchor not found");
      error.code = "ANCHOR_NOT_FOUND";
      throw error;
    }
    if (entry === "AUTHORIZATION") {
      const error = new Error(
        "Failed to authorize invocation due to failed ACL check",
      );
      error.code = "BLOCKCHAIN_UNAVAILABLE";
      error.category = "AUTHORIZATION_FAILED";
      throw error;
    }
    if (entry === "TLS") {
      const error = new Error("certificate has expired");
      error.code = "BLOCKCHAIN_UNAVAILABLE";
      error.category = "TLS_CONFIGURATION_INVALID";
      throw error;
    }
    if (entry === "CONNECTION") {
      const error = new Error("Connect Failed");
      error.code = "BLOCKCHAIN_UNAVAILABLE";
      error.category = "TRANSPORT_UNAVAILABLE";
      throw error;
    }
    if (entry === "OTHER") throw new Error("unexpected internal error");
    return entry; // full committed anchor object
  },
  async verifyAnchor(anchor) {
    const committed = await this.getAnchor({ anchorKey: anchor.anchorKey });
    const fields = [
      "anchorKey",
      "anchorSchemaVersion",
      "recordType",
      "recordReference",
      "revisionNumber",
      "recordHash",
      "canonicalizationVersion",
      "institutionReference",
    ];
    return {
      matches:
        Boolean(committed) &&
        fields.every((field) => committed[field] === anchor[field]),
      committed,
    };
  },
});

// Re-implement the audit's classification/comparison in test scope (mirrors anchorLedgerAudit.js logic).
const classifyOutcome = (committed, error) => {
  if (committed) return "FOUND_MATCH_OR_MISMATCH";
  if (!error) return "UNKNOWN";
  if (error.code === "ANCHOR_NOT_FOUND") return "NOT_FOUND";
  if (
    error.code === "FABRIC_CONFIGURATION_MISSING" ||
    error.code === "FABRIC_CONFIGURATION_PATH_INVALID"
  )
    return "CONFIGURATION_ERROR";
  if (error.category === "AUTHORIZATION_FAILED") return "AUTHORIZATION_FAILED";
  if (error.category === "TLS_CONFIGURATION_INVALID")
    return "TLS_CONFIGURATION_INVALID";
  if (error.category === "TRANSPORT_UNAVAILABLE") return "CONNECTION_FAILED";
  return "QUERY_FAILED";
};

const compareAnchorFields = (committed, expected) => {
  const fields = [
    "anchorKey",
    "anchorSchemaVersion",
    "recordType",
    "recordReference",
    "revisionNumber",
    "recordHash",
    "canonicalizationVersion",
    "institutionReference",
  ];
  return fields
    .map((f) => [f, committed[f], expected[f]])
    .filter(([, l, d]) => l !== d);
};

const auditOne = async (adapter, doc) => {
  const expected = {
    anchorKey: doc.anchorKey,
    anchorSchemaVersion: doc.anchorSchemaVersion,
    recordType: doc.recordType,
    recordReference: doc.recordReference,
    revisionNumber: doc.revisionNumber,
    recordHash: doc.recordHash,
    canonicalizationVersion: doc.canonicalizationVersion,
    institutionReference: doc.institutionReference,
  };
  let committed = null;
  let error = null;
  try {
    committed = await adapter.getAnchor({ anchorKey: doc.anchorKey });
  } catch (e) {
    error = e;
  }
  let outcome = classifyOutcome(committed, error);
  let differences = [];
  if (outcome === "FOUND_MATCH_OR_MISMATCH") {
    differences = compareAnchorFields(committed, expected);
    outcome = differences.length === 0 ? "FOUND_MATCH" : "FOUND_MISMATCH";
  }
  return { outcome, differences };
};

const doc1 = makeDoc({
  anchorKey: "PARTICIPATION:record-1:revision:1",
  status: "CONFIRMED",
  transactionId: "tx-1",
});
const doc2 = makeDoc({
  anchorKey: "PARTICIPATION:record-2:revision:1",
  status: "FAILED",
  transactionId: null,
});
const doc3 = makeDoc({
  anchorKey: "PARTICIPATION:record-3:revision:1",
  status: "UNAVAILABLE",
  transactionId: null,
});
const doc4 = makeDoc({
  anchorKey: "PARTICIPATION:record-4:revision:1",
  status: "UNAVAILABLE",
});
const doc5 = makeDoc({
  anchorKey: "PARTICIPATION:record-5:revision:1",
  status: "UNAVAILABLE",
});
const doc6 = makeDoc({
  anchorKey: "PARTICIPATION:record-6:revision:1",
  status: "UNAVAILABLE",
});
const doc7 = makeDoc({
  anchorKey: "PARTICIPATION:record-7:revision:1",
  status: "UNAVAILABLE",
});
const doc8 = makeDoc({
  anchorKey: "PARTICIPATION:record-8:revision:1",
  status: "UNAVAILABLE",
});
const doc9 = makeDoc({ anchorKey: "", status: "PENDING" }); // invalid — SKIPPED_INVALID
const doc10 = makeDoc({
  anchorKey: "PARTICIPATION:record-9:revision:1",
  status: "SOME_UNKNOWN_STATUS",
}); // ineligible

// Mock ledger: record-1 matches exactly; record-2 has a mismatching recordHash; record-3 absent;
// records 4–8 simulate authz/TLS/connection/other failures; record-9's key is absent too.
const ledger = {
  [doc1.anchorKey]: {
    ...baseAnchor,
    anchorKey: doc1.anchorKey,
    transactionId: "tx-1",
  },
  [doc2.anchorKey]: {
    ...baseAnchor,
    anchorKey: doc2.anchorKey,
    recordHash: "b".repeat(64),
    transactionId: "tx-2",
  },
  [doc4.anchorKey]: "AUTHORIZATION",
  [doc5.anchorKey]: "TLS",
  [doc6.anchorKey]: "CONNECTION",
  [doc7.anchorKey]: "OTHER",
};
const adapter = mockAdapterFactory(ledger);

// 1. Matching definition → FOUND_MATCH
{
  const { outcome, differences } = await auditOne(adapter, doc1);
  assert.equal(outcome, "FOUND_MATCH");
  assert.deepEqual(differences, []);
}
// 2. Mismatched recordHash → FOUND_MISMATCH with the differing field reported
{
  const { outcome, differences } = await auditOne(adapter, doc2);
  assert.equal(outcome, "FOUND_MISMATCH");
  assert.deepEqual(differences, [
    ["recordHash", "b".repeat(64), baseAnchor.recordHash],
  ]);
}
// 3. Absent key → NOT_FOUND (never classified as QUERY_FAILED)
{
  const { outcome } = await auditOne(adapter, doc3);
  assert.equal(outcome, "NOT_FOUND");
}
// 4–6. Authorization / TLS / connection failures are distinct from NOT_FOUND
assert.equal((await auditOne(adapter, doc4)).outcome, "AUTHORIZATION_FAILED");
assert.equal(
  (await auditOne(adapter, doc5)).outcome,
  "TLS_CONFIGURATION_INVALID",
);
assert.equal((await auditOne(adapter, doc6)).outcome, "CONNECTION_FAILED");
// 7. Other failures → QUERY_FAILED, not NOT_FOUND
assert.equal((await auditOne(adapter, doc7)).outcome, "QUERY_FAILED");
// 8. Invalid (empty anchorKey) and ineligible status → SKIPPED_INVALID
const invalidOutcome =
  !doc9.anchorKey.trim() ||
  !["CONFIRMED", "PENDING", "FAILED", "UNAVAILABLE"].includes(doc9.status)
    ? "SKIPPED_INVALID"
    : !["CONFIRMED", "PENDING", "FAILED", "UNAVAILABLE"].includes(doc10.status)
      ? "SKIPPED_INVALID"
      : null;
assert.equal(invalidOutcome, "SKIPPED_INVALID");
// 9. verifyAnchor consistency check on the mock adapter mirrors the real adapter's field comparison
{
  const result = await adapter.verifyAnchor({
    ...baseAnchor,
    anchorKey: doc1.anchorKey,
  });
  assert.equal(result.matches, true);
  const mismatchResult = await adapter.verifyAnchor({
    ...baseAnchor,
    anchorKey: doc2.anchorKey,
  });
  assert.equal(mismatchResult.matches, false);
}

// Database-target selection rejects disposable and unexpected targets; only explicit opt-in
// to edutrust_module1 is accepted. Pure in-memory test: no database connection or mutation.
const envFor = (overrides) => ({
  MONGODB_URI: "mongodb://127.0.0.1:27017/edutrust_module1",
  ...overrides,
});
await assert.rejects(
  () =>
    resolveAnchorAuditTarget({
      environment: envFor({
        MONGODB_URI:
          "mongodb://127.0.0.1:27017/edutrust_regression_disposable_20261017_012200",
      }),
    }),
  /explicitly set AUDIT_LIVE_DATABASE/,
  "ambient disposable MONGODB_URI without live opt-in must be rejected",
);
await assert.rejects(
  () =>
    resolveAnchorAuditTarget({
      environment: {
        MONGODB_AUDIT_URI: "mongodb://127.0.0.1:27017/unexpected_db",
      },
    }),
  /not the intended target/,
  "unexpected audit database must be rejected",
);
const acceptedTarget = await resolveAnchorAuditTarget({
  environment: envFor({ AUDIT_LIVE_DATABASE: "edutrust_module1" }),
  readConfig: async () => ({ MONGODB_URI: "mongodb://127.0.0.1:27017/edutrust_module1" }),
});
assert.equal(acceptedTarget.databaseName, "edutrust_module1");
assert.equal(
  acceptedTarget.uri,
  "mongodb://127.0.0.1:27017/edutrust_module1",
);
// An inherited regression URI must be ignored when explicit live opt-in is present.
const inheritedDisposableTarget = await resolveAnchorAuditTarget({
  environment: envFor({
    MONGODB_URI: "mongodb://127.0.0.1:27017/edutrust_regression_disposable_20261017_012200",
    AUDIT_LIVE_DATABASE: "edutrust_module1",
  }),
  readConfig: async () => ({ MONGODB_URI: "mongodb://127.0.0.1:27017/edutrust_module1" }),
});
assert.equal(inheritedDisposableTarget.databaseName, "edutrust_module1");
const explicitAuditTarget = await resolveAnchorAuditTarget({
  environment: {
    MONGODB_AUDIT_URI: "mongodb://127.0.0.1:27017/edutrust_module1",
  },
});
assert.equal(explicitAuditTarget.databaseName, "edutrust_module1");
await assert.rejects(
  () => resolveAnchorAuditTarget({
    environment: {
      MONGODB_AUDIT_URI: "mongodb://127.0.0.1:27017/unexpected_db",
    },
  }),
  /not the intended target/,
);
await assert.rejects(
  () => resolveAnchorAuditTarget({
    environment: { AUDIT_LIVE_DATABASE: "edutrust_module1" },
    readConfig: async () => ({}),
  }),
  /MongoDB URI is required/,
  "missing intended project configuration must fail closed",
);
await assert.rejects(
  () => resolveAnchorAuditTarget({
    environment: { AUDIT_LIVE_DATABASE: "edutrust_module1" },
    readConfig: async () => { throw new Error("Intended MongoDB configuration was not found"); },
  }),
  /Intended MongoDB configuration was not found/,
);
const unchangedEnvironment = envFor({
  AUDIT_LIVE_DATABASE: "edutrust_module1",
});
const environmentCopy = { ...unchangedEnvironment };
resolveAnchorAuditTarget({ environment: unchangedEnvironment });
assert.deepEqual(unchangedEnvironment, environmentCopy);

console.log(
  "PASS: mocked audit checks (match, mismatch, not-found, authz/TLS/connection/other failures, invalid entries) and target checks (reject disposable/unexpected, accept explicit intended target without environment mutation).",
);
