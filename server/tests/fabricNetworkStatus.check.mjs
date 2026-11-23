import dotenv from "dotenv";
import fs from "node:fs";
import { getBlockchainAdapter } from "../services/blockchainAdapter.js";

dotenv.config({ path: "../.env", override: true });

const required = [
  "FABRIC_MSP_ID",
  "FABRIC_CERTIFICATE_PATH",
  "FABRIC_PRIVATE_KEY_PATH",
  "FABRIC_TLS_CERT_PATH",
  "FABRIC_PEER_ENDPOINT",
  "FABRIC_CHANNEL",
  "FABRIC_CHAINCODE"
];

for (const key of required) {
  const value = process.env[key];
  const isPath = key.endsWith("_PATH");
  console.log(`${key}: ${!value ? "MISSING" : isPath ? (fs.existsSync(value) ? "SET; file exists" : "SET; file not found at configured path") : "SET"}`);
}

const adapter = await getBlockchainAdapter();
const result = await adapter.getNetworkStatus();
console.log("Fabric network status:", result.status);
