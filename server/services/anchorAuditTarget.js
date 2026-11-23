 import path from 'node:path';
import { projectRoot } from '../config/fabricConfig.js';

const allowedSchemes = new Set(['mongodb:', 'mongodb+srv:']);
const projectMongoConfigPath = path.join(projectRoot, '.env');
const serverMongoConfigPath = path.join(projectRoot, 'server', '.env');

export const databaseNameFromMongoUri = (uri) => {
  if (typeof uri !== "string" || !uri.trim()) {
    throw new Error("MongoDB URI is required for the audit target.");
  }
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(
      "MongoDB URI is invalid; audit target cannot be confirmed.",
    );
  }
  if (!allowedSchemes.has(parsed.protocol)) {
    throw new Error("Audit target must use a MongoDB URI.");
  }
  const name = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  if (!name)
    throw new Error("MongoDB URI must specify an explicit database name.");
  return name;
};

/**
 * Resolve and confirm an explicit audit database target. No environment mutation.
 * MONGODB_AUDIT_URI takes precedence. Otherwise MONGODB_URI is accepted only
 * when AUDIT_LIVE_DATABASE=edutrust_module1 was explicitly provided.
 */
export const resolveAnchorAuditTarget = async ({
  environment,
  expectedLiveDatabase = 'edutrust_module1',
  readConfig = readProjectMongoConfig,
}) => {
  const auditUri = environment.MONGODB_AUDIT_URI;
  const liveOptIn = environment.AUDIT_LIVE_DATABASE;
  let uri;
  let source;
  if (auditUri) {
    uri = auditUri;
    source = "MONGODB_AUDIT_URI";
    if (liveOptIn && liveOptIn !== expectedLiveDatabase) {
      throw new Error(
        "Refusing audit: conflicting live-database confirmation and audit URI settings.",
      );
    }
  } else {
    if (liveOptIn !== expectedLiveDatabase) {
      throw new Error(
        `Refusing audit: explicitly set AUDIT_LIVE_DATABASE=${expectedLiveDatabase} to opt into the live database, or provide MONGODB_AUDIT_URI for a dedicated read-only audit target.`,
      );
    }
    // Never use inherited process.env.MONGODB_URI for live opt-in. Load the
    // root project .env directly, independently of dotenv's inherited-env
    // precedence and without mutating process.env.
    const projectConfig = await readConfig();
    uri = projectConfig.MONGODB_URI;
    source = 'project-root .env with explicit live opt-in';
  }
  const databaseName = databaseNameFromMongoUri(uri);
  if (databaseName !== expectedLiveDatabase) {
    throw new Error(
      `Refusing audit: resolved database "${databaseName}" is not the intended target "${expectedLiveDatabase}".`,
    );
  }
  return Object.freeze({ uri, databaseName, source });
};

const readEnvFile = async file => {
  const fs = await import('node:fs/promises');
  let content;
  try {
    content = await fs.readFile(file, 'utf8');
  } catch {
    return null;
  }
  // Parse only MONGODB_URI; never expose or load unrelated environment values.
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*MONGODB_URI\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    let value = match[1];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    return value || null;
  }
  return null;
};

export const readProjectMongoConfig = async () => {
  const rootUri = await readEnvFile(projectMongoConfigPath);
  if (rootUri) return { MONGODB_URI: rootUri, sourcePath: projectMongoConfigPath };
  // The app's db helper defaults to edutrust_module1, but audit requires an
  // explicit configured URI rather than silently relying on a runtime default.
  const serverUri = await readEnvFile(serverMongoConfigPath);
  if (serverUri) return { MONGODB_URI: serverUri, sourcePath: serverMongoConfigPath };
  throw new Error('Intended MongoDB configuration was not found in the project-root .env or server/.env.');
};
