const configuredDatabaseEnvironmentKeys = [
  'MONGODB_DATABASE',
  'MONGODB_DEV_DATABASE',
  'MONGODB_DEVELOPMENT_DATABASE',
  'MONGODB_PROD_DATABASE',
  'MONGODB_PRODUCTION_DATABASE',
  'DB_NAME'
];

const configuredDatabaseUriEnvironmentKeys = [
  'MONGODB_DEV_URI',
  'MONGODB_DEVELOPMENT_URI',
  'MONGODB_PROD_URI',
  'MONGODB_PRODUCTION_URI'
];

const databaseNameFromUri = uri => {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('Module 4 integrity tests require a valid MONGODB_URI for a dedicated test database.');
  }

  if (!['mongodb:', 'mongodb+srv:'].includes(parsed.protocol)) {
    throw new Error('Module 4 integrity tests require a MongoDB MONGODB_URI.');
  }

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  if (!databaseName) {
    throw new Error('Module 4 integrity tests require a database name in MONGODB_URI.');
  }
  return databaseName;
};

export const validateModule4TestDatabaseUri = (uri, environment = process.env) => {
  if (!uri) {
    throw new Error('MONGODB_URI must be set explicitly to a dedicated disposable database before running Module 4 integrity tests.');
  }

  const databaseName = databaseNameFromUri(uri);
  const configuredDatabaseNames = configuredDatabaseEnvironmentKeys
    .map(key => environment[key])
    .filter(Boolean);
  const configuredDatabaseUris = configuredDatabaseUriEnvironmentKeys
    .map(key => environment[key])
    .filter(Boolean)
    .map(databaseNameFromUri);
  const unsafeDatabaseNames = new Set([
    'edutrust',
    'edutrust_module1',
    'edutrust_development',
    'edutrust_dev',
    'edutrust_production',
    'edutrust_prod',
    ...configuredDatabaseNames,
    ...configuredDatabaseUris
  ]);

  if (unsafeDatabaseNames.has(databaseName)) {
    throw new Error(`Unsafe Module 4 test database "${databaseName}". Use a dedicated disposable database instead.`);
  }

  return uri;
};
