import dotenv from "dotenv";
import { getBlockchainAdapter } from "../services/blockchainAdapter.js";

dotenv.config({ path: "../.env", override: true });

const adapter = await getBlockchainAdapter();
const testId = "edutrust-fabric-e2e-20261016-001";

const anchor = {
  anchorSchemaVersion: "academic-record-anchor-v1",
  anchorKey: `${testId}:revision:1`,
  recordType: "ASSESSMENT_RESULT",
  recordReference: `ASSESSMENT_RESULT:${testId}`,
  revisionNumber: 1,
  recordHash: "b".repeat(64),
  canonicalizationVersion: "academic-record-canonical-v1",
  institutionReference: "SYNTHETIC_TEST_INSTITUTION"
};

console.log("Submitting synthetic test anchor:", anchor.anchorKey);

const submitted = await adapter.submitAnchor(anchor);
console.log("Submission status:", submitted.status);
console.log("Transaction ID:", submitted.transactionId || "(not returned)");

const committed = await adapter.getAnchor(anchor);
const fields = [
  "anchorKey",
  "anchorSchemaVersion",
  "recordType",
  "recordReference",
  "revisionNumber",
  "recordHash",
  "canonicalizationVersion",
  "institutionReference"
];

const mismatches = fields.filter(field => committed[field] !== anchor[field]);

if (mismatches.length) {
  console.error("FAIL: Read-back mismatches:", mismatches);
  process.exitCode = 1;
} else {
  console.log("PASS: All eight fields match the committed ledger record.");
  console.log("On-chain transaction ID:", committed.transactionId || "(not returned)");
}
