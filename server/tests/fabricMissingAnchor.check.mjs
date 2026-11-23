import dotenv from "dotenv";
import { getBlockchainAdapter } from "../services/blockchainAdapter.js";

dotenv.config({ path: "../.env", override: true });

const adapter = await getBlockchainAdapter();

const probe = {
  anchorKey: "__edutrust_missing_anchor_probe_20261016__",
  anchorSchemaVersion: "academic-record-anchor-v1",
  recordType: "ASSESSMENT_RESULT",
  recordReference: "ASSESSMENT_RESULT:__probe__",
  revisionNumber: 1,
  recordHash: "a".repeat(64),
  canonicalizationVersion: "academic-record-v1",
  institutionReference: "__probe_institution__"
};

try {
  await adapter.getAnchor(probe);
  console.log("UNEXPECTED: probe anchor exists.");
  process.exitCode = 1;
} catch (error) {
  console.log("Lookup error code:", error.code || "(none)");
  console.log("Lookup error category:", error.category || "(none)");
  console.log("Lookup message:", error.message);

  if (error.code === "ANCHOR_NOT_FOUND") {
    console.log("PASS: Missing anchor is correctly classified.");
  } else {
    console.log("FAIL: Missing anchor was not classified as ANCHOR_NOT_FOUND.");
    process.exitCode = 1;
  }
}
