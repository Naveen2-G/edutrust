/**
 * EduTrust Module 4 — read-only MongoDB ↔ Fabric anchor consistency audit.
 *
 * SAFETY: this script is read-only by construction. It performs only:
 *   - MongoDB `find` operations on AcademicRecordAnchor documents
 *   - Fabric `evaluateTransaction('GetAnchor', ...)` calls
 * No writes, submissions, retries, seeds, updates, deletes, or ledger mutations.
 *
 * Usage (from the server directory, explicit live-database opt-in):
 *   $env:AUDIT_LIVE_DATABASE='edutrust_module1'; node tests/anchorLedgerAudit.js
 *
 * Or provide MONGODB_AUDIT_URI for the explicitly targeted audit database.
 * Requires valid FABRIC_* config
 * (from server/.env.fabric.local and/or server/.env). Missing configuration
 * aborts with an actionable error and never changes configuration.
 */

import mongoose from "mongoose";
import {
  loadProjectEnvironment,
  getFabricConfigStatus,
} from "../config/fabricConfig.js";
import { getBlockchainAdapter } from "../services/blockchainAdapter.js";
import { resolveAnchorAuditTarget } from "../services/anchorAuditTarget.js";

const ELIGIBLE_STATUSES = new Set([
  "CONFIRMED",
  "PENDING",
  "FAILED",
  "UNAVAILABLE",
]);

const redactAnchorKey = (key) => {
  if (typeof key !== "string" || !key) return "[missing]";
  // recordReference:recordId:revision:N  →  recordType:<id-prefix>…:revision:N
  const match = key.match(/^([^:]+):([^:]+):revision:(\d+)$/);
  if (!match) return `${key.slice(0, 12)}…[redacted]`;
  const [, recordType, recordId, revision] = match;
  return `${recordType}:${recordId.slice(0, 8)}…:${revision}`;
};

const classifyOutcome = (committed, error) => {
  if (committed) {
    return "FOUND_MATCH_OR_MISMATCH"; // resolved by field comparison
  }
  if (!error) return "UNKNOWN";
  if (error.code === "ANCHOR_NOT_FOUND") return "NOT_FOUND";
  if (
    error.code === "FABRIC_CONFIGURATION_MISSING" ||
    error.code === "FABRIC_CONFIGURATION_PATH_INVALID"
  ) {
    return "CONFIGURATION_ERROR";
  }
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
  const differences = fields
    .map((field) => [field, committed[field], expected[field]])
    .filter(([, ledger, db]) => ledger !== db);
  return differences;
};

const printBanner = () => {
  console.log("============================================================");
  console.log("EduTrust Module 4 anchor consistency audit — READ-ONLY MODE");
  console.log("------------------------------------------------------------");
  console.log("This audit performs MongoDB find() reads and Fabric");
  console.log("evaluateTransaction('GetAnchor') evaluations only.");
  console.log("No ledger writes, submissions, retries, or database updates");
  console.log("will be performed.");
  console.log("============================================================");
};

const run = async () => {
  printBanner();

  // Load environment for Fabric credentials only. MongoDB target resolution
  // below deliberately reads the intended project configuration directly and
  // never uses inherited MONGODB_URI when the live opt-in is selected.
  await loadProjectEnvironment();

  // Validate Fabric configuration without changing it.
  const fabricStatus = getFabricConfigStatus();
  if (!fabricStatus.valid) {
    console.error(
      "FABRIC CONFIGURATION ERROR — audit aborted, nothing was read or written.",
    );
    console.error("Missing keys:", fabricStatus.missing);
    console.error("Unreadable paths:", fabricStatus.invalidPaths);
    console.error("Fix server/.env.fabric.local (or server/.env) so that");
    console.error(
      "FABRIC_CERTIFICATE_PATH, FABRIC_PRIVATE_KEY_PATH and FABRIC_TLS_CERT_PATH",
    );
    console.error(
      "point to existing, readable files. Run the write-env mode of",
    );
    console.error("scripts/fabric/setup-test-network.sh to regenerate them.");
    process.exitCode = 2;
    return;
  }

  // Resolve the audit target from explicit operator intent and confirm the exact
  // database name before any MongoDB connection or query.
  let target;
  try {
    target = await resolveAnchorAuditTarget({ environment: process.env });
  } catch (error) {
    console.error(`DATABASE TARGET ERROR — ${error.message}`);
    console.error('No MongoDB query was made.');
    process.exitCode = 2;
    return;
  }
  console.log(`Confirmed audit database: ${target.databaseName} (source: ${target.source})`);

  // 4. Connect and read only after exact database target confirmation.
  await mongoose.connect(target.uri, { dbName: target.databaseName });
  if (mongoose.connection.name !== target.databaseName) {
    await mongoose.disconnect();
    throw new Error(`Connected database mismatch: expected ${target.databaseName}, got ${mongoose.connection.name || '[unknown]'}`);
  }
  const col = mongoose.connection.collection("academicrecordanchors");
  const total = await col.countDocuments({});
  const docs = await col.find({}).toArray();
  console.log(
    `Loaded ${total} AcademicRecordAnchor document(s) from database "${target.databaseName}".`,
  );

  // 5. Query Fabric per anchor key.
  const adapter = await getBlockchainAdapter();
  const counters = {
    FOUND_MATCH: 0,
    FOUND_MISMATCH: 0,
    NOT_FOUND: 0,
    QUERY_FAILED: 0,
    SKIPPED_INVALID: 0,
    AUTHORIZATION_FAILED: 0,
    TLS_CONFIGURATION_INVALID: 0,
    CONNECTION_FAILED: 0,
    CONFIGURATION_ERROR: 0,
    UNKNOWN: 0,
  };
  const rows = [];

  for (const doc of docs) {
    const redacted = redactAnchorKey(doc.anchorKey);
    const eligible = ELIGIBLE_STATUSES.has(doc.status);
    const validKey = typeof doc.anchorKey === "string" && doc.anchorKey.trim();

    if (!eligible || !validKey) {
      counters.SKIPPED_INVALID += 1;
      rows.push({
        redacted,
        status: doc.status,
        outcome: "SKIPPED_INVALID",
        reason: !validKey
          ? "invalid anchorKey"
          : `ineligible status ${doc.status}`,
      });
      continue;
    }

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
      if (differences.length) counters.FOUND_MISMATCH += 1;
      else counters.FOUND_MATCH += 1;
    } else {
      counters[outcome] = (counters[outcome] || 0) + 1;
    }

    rows.push({
      redacted,
      status: doc.status,
      hasTransactionId: Boolean(doc.transactionId),
      recordType: doc.recordType,
      revisionNumber: doc.revisionNumber,
      outcome,
      differences: differences.map(
        ([field, ledger, db]) =>
          `${field}: ledger=${JSON.stringify(ledger)} db=${JSON.stringify(db)}`,
      ),
    });
  }

  // 6. Report.
  console.log("\n--- Counts by outcome ---");
  for (const [name, count] of Object.entries(counters)) {
    console.log(`  ${name}: ${count}`);
  }

  console.log("\n--- Per-anchor detail (safely redacted) ---");
  for (const row of rows) {
    const parts = [
      `key=${row.redacted}`,
      `dbStatus=${row.status}`,
      `outcome=${row.outcome}`,
    ];
    if ("hasTransactionId" in row) parts.push(`hasTx=${row.hasTransactionId}`);
    if ("recordType" in row) parts.push(`type=${row.recordType}`);
    if ("revisionNumber" in row) parts.push(`revision=${row.revisionNumber}`);
    if (row.reason) parts.push(`reason=${row.reason}`);
    console.log("  " + parts.join(" | "));
    for (const diff of row.differences || []) console.log(`      ${diff}`);
  }

  console.log("\n--- Recommended remediation (not applied) ---");
  if (counters.NOT_FOUND > 0) {
    console.log(
      "Anchors reported NOT_FOUND were never committed to the ledger",
    );
    console.log(
      "(their db status UNAVAILABLE/PENDING confirms no confirmed write).",
    );
    console.log(
      "Remediation would require an authorized re-submission through the",
    );
    console.log(
      "existing retryAcademicRecordAnchor endpoint or submitOrReconcile —",
    );
    console.log(
      "requires explicit operator approval, not performed by this audit.",
    );
  }
  if (counters.FOUND_MISMATCH > 0) {
    console.log(
      "FOUND_MISMATCH rows indicate ledger data differing from MongoDB.",
    );
    console.log(
      "Investigate whether the ledger entry was written by a different",
    );
    console.log(
      "payload, then decide whether to repair the DB record or re-anchor.",
    );
  }
  if (
    counters.QUERY_FAILED ||
    counters.AUTHORIZATION_FAILED ||
    counters.TLS_CONFIGURATION_INVALID ||
    counters.CONNECTION_FAILED
  ) {
    console.log(
      "Some queries failed for non-missing-anchor reasons; those anchors",
    );
    console.log(
      "are UNDETERMINED — do not treat them as missing on the ledger.",
    );
  }

  await mongoose.disconnect();
  console.log("\nAudit complete. No data was modified.");
};

run().catch((error) => {
  console.error(
    "AUDIT ABORTED:",
    error.code || error.category || "UNKNOWN_ERROR",
    "-",
    error.message,
  );
  process.exitCode = 2;
});
