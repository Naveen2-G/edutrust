import { validateModule4TestDatabaseUri } from './module4IntegrityTestConfig.js';

const assertThrows = (callback, expectedMessage) => {
  let thrown = false;
  try {
    callback();
  } catch (error) {
    thrown = true;
    if (!error.message.includes(expectedMessage)) throw error;
  }
  if (!thrown) throw new Error(`Expected validation to fail: ${expectedMessage}`);
};

assertThrows(
  () => validateModule4TestDatabaseUri(undefined, {}),
  'MONGODB_URI must be set explicitly'
);
assertThrows(
  () => validateModule4TestDatabaseUri('mongodb://127.0.0.1:27017/edutrust_module1', {}),
  'Unsafe Module 4 test database'
);
assertThrows(
  () => validateModule4TestDatabaseUri('mongodb://127.0.0.1:27017/edutrust_prod', {}),
  'Unsafe Module 4 test database'
);
assertThrows(
  () => validateModule4TestDatabaseUri('mongodb://127.0.0.1:27017/edutrust_configured', { MONGODB_DEV_DATABASE: 'edutrust_configured' }),
  'Unsafe Module 4 test database'
);
if (validateModule4TestDatabaseUri('mongodb://127.0.0.1:27017/edutrust_module4_disposable', {}) !== 'mongodb://127.0.0.1:27017/edutrust_module4_disposable') {
  throw new Error('A dedicated Module 4 database URI was rejected unexpectedly.');
}
console.log('Module 4 test database configuration checks passed without connecting to MongoDB');
