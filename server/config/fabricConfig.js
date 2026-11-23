import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const requiredFabricKeys = [
  'FABRIC_MSP_ID',
  'FABRIC_CERTIFICATE_PATH',
  'FABRIC_PRIVATE_KEY_PATH',
  'FABRIC_TLS_CERT_PATH',
  'FABRIC_PEER_ENDPOINT',
  'FABRIC_CHANNEL',
  'FABRIC_CHAINCODE'
];

const pathKeys = [
  'FABRIC_CERTIFICATE_PATH',
  'FABRIC_PRIVATE_KEY_PATH',
  'FABRIC_TLS_CERT_PATH'
];

export const resolveFabricPath = value => {
  if (!value) return null;
  return path.isAbsolute(value) ? value : path.resolve(projectRoot, value);
};

export const getFabricConfigStatus = (environment = process.env) => {
  const missing = requiredFabricKeys.filter(key => !environment[key]);
  const paths = Object.fromEntries(pathKeys.map(key => [
    key,
    environment[key] ? {
      configured: true,
      exists: fs.existsSync(resolveFabricPath(environment[key])),
      readable: (() => {
        try {
          fs.accessSync(resolveFabricPath(environment[key]), fs.constants.R_OK);
          return true;
        } catch {
          return false;
        }
      })()
    } : { configured: false, exists: false, readable: false }
  ]));
  const invalidPaths = pathKeys.filter(key => !paths[key].exists || !paths[key].readable);
  return { missing, paths, invalidPaths, valid: missing.length === 0 && invalidPaths.length === 0 };
};

export const fabricConfigurationError = status => {
  const error = new Error('Fabric configuration is unavailable');
  error.code = status.missing.length ? 'FABRIC_CONFIGURATION_MISSING' : 'FABRIC_CONFIGURATION_PATH_INVALID';
  error.category = status.missing.length ? 'CONFIGURATION_MISSING' : 'CONFIGURATION_PATH_INVALID';
  return error;
};

export const loadProjectEnvironment = async () => {
  const dotenv = await import('dotenv');
  const files = [
    path.join(projectRoot, 'server', '.env.fabric.local'),
    path.join(projectRoot, 'server', '.env'),
    path.join(projectRoot, '.env')
  ];
  for (const file of files) dotenv.config({ path: file });
};
