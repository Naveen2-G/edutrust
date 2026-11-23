import http from 'http';
import app from '../app.js';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { generateToken } from '../utils/jwt.js';

const adminPassword = process.env.SEED_INSTITUTION_ADMIN_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;
const facultyPassword = process.env.SEED_FACULTY_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;
const studentPassword = process.env.SEED_STUDENT_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;

let server;
let baseUrl = '';

const request = ({ method, path, headers = {}, body = null }) => {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch (e) {
          parsed = data;
        }
        resolve({ status: res.statusCode, body: parsed, headers: res.headers });
      });
    });

    req.on('error', (err) => reject(err));

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
};

const runSecurityTests = async () => {
  console.log('\n=======================================================');
  console.log('STARTING EDUTRUST MODULE 1 MULTI-TENANCY SECURITY TESTS');
  console.log('=======================================================\n');

  let passedCount = 0;
  let failedCount = 0;

  const assert = (condition, testName, message = '') => {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passedCount++;
    } else {
      console.error(`[FAIL] ${testName} - ${message}`);
      failedCount++;
    }
  };

  try {
    await connectDB();
    server = app.listen(0);
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    // 1. Fetch reference database documents
    const instABC = await Institution.findOne({ code: 'ABC001' });
    const instXYZ = await Institution.findOne({ code: 'XYZ002' });

    if (!instABC || !instXYZ) {
      console.error('Error: Please run "npm run seed" before running security tests.');
      process.exit(1);
    }

    const adminABCUser = await User.findOne({ email: 'admin@abc.edu' });
    const studentABCUser = await User.findOne({ email: 'alice@abc.edu' });
    const facultyABCUser = await User.findOne({ email: 'alan@abc.edu' });
    const studentXYZUser = await User.findOne({ email: 'frank@xyz.edu' });
    const deptXYZ = await Department.findOne({ institutionId: instXYZ._id });

    // 2. Issue tokens from the verified fixture users. This suite tests authorization
    // boundaries; password-login behavior is covered by the auth-specific tests.
    const tokenFor = user => generateToken({
      userId: user._id.toString(),
      role: user.role,
      institutionId: user.institutionId?.toString() || null
    });
    const tokenAdminA = tokenFor(adminABCUser);
    const tokenFacultyA = tokenFor(facultyABCUser);
    const tokenStudentA = tokenFor(studentABCUser);

    // -------------------------------------------------------------
    // TEST 1: Login as Admin A (INST001). Attempt GET super-admin endpoint or INST002 details.
    // -------------------------------------------------------------
    const test1 = await request({
      method: 'GET',
      path: `/api/super-admin/institutions/${instXYZ._id}`,
      headers: { Authorization: `Bearer ${tokenAdminA}` }
    });
    assert(
      test1.status === 403,
      'TEST 1: Admin A attempting Super Admin endpoint / foreign institution management',
      `Expected status 403, got ${test1.status}`
    );

    // -------------------------------------------------------------
    // TEST 2: Login as Admin A (INST001). Attempt to retrieve Student B belonging to INST002.
    // -------------------------------------------------------------
    const test2 = await request({
      method: 'GET',
      path: `/api/users/${studentXYZUser._id}`,
      headers: { Authorization: `Bearer ${tokenAdminA}` }
    });
    assert(
      test2.status === 403 || test2.status === 404,
      'TEST 2: Admin A retrieving student from foreign Institution B',
      `Expected 403 or 404, got ${test2.status}`
    );

    // -------------------------------------------------------------
    // TEST 3: Login as Faculty A (INST001). Attempt to access Faculty B from INST002.
    // -------------------------------------------------------------
    const facultyXYZUser = await User.findOne({ email: 'knuth@xyz.edu' });
    const test3 = await request({
      method: 'GET',
      path: `/api/users/${facultyXYZUser._id}`,
      headers: { Authorization: `Bearer ${tokenFacultyA}` }
    });
    assert(
      test3.status === 403,
      'TEST 3: Faculty A attempting to access Faculty B from foreign Institution B',
      `Expected 403, got ${test3.status}`
    );

    // -------------------------------------------------------------
    // TEST 4: Student A attempts to access Student B's profile.
    // -------------------------------------------------------------
    const studentABC2User = await User.findOne({ email: 'bob@abc.edu' });
    const test4 = await request({
      method: 'GET',
      path: `/api/users/${studentABC2User._id}`,
      headers: { Authorization: `Bearer ${tokenStudentA}` }
    });
    assert(
      test4.status === 403,
      "TEST 4: Student A attempting to access Student B's profile",
      `Expected 403, got ${test4.status}`
    );

    // -------------------------------------------------------------
    // TEST 5: Frontend sends institutionId = INST002 while logged-in Admin belongs to INST001.
    // -------------------------------------------------------------
    const test5Email = `test5_faculty_${Date.now()}@abc.edu`;
    const test5 = await request({
      method: 'POST',
      path: '/api/users/faculty',
      headers: { Authorization: `Bearer ${tokenAdminA}` },
      body: {
        fullName: 'Test Tenant Override Faculty',
        email: test5Email,
        password: 'Password123!',
        institutionId: instXYZ._id.toString() // Malicious attempt to spoof tenant
      }
    });
    const createdUser5 = await User.findOne({ email: test5Email });
    const isOverrideSuccessful =
      test5.status === 201 && createdUser5 && createdUser5.institutionId.toString() === instABC._id.toString();
    assert(
      isOverrideSuccessful,
      'TEST 5: Server-side forced override of user-supplied institutionId',
      `Expected institutionId ${instABC._id}, got ${createdUser5?.institutionId}`
    );

    // -------------------------------------------------------------
    // TEST 6: Inactive account attempts login.
    // -------------------------------------------------------------
    const inactiveUser = await User.create({
      fullName: 'Inactive User',
      email: `inactive_${Date.now()}@abc.edu`,
      passwordHash: 'Password123!',
      role: 'STUDENT',
      institutionId: instABC._id,
      status: 'INACTIVE'
    });
    const test6 = await request({
      method: 'POST',
      path: '/api/auth/login',
      body: { email: inactiveUser.email, password: 'Password123!' }
    });
    assert(
      test6.status === 403,
      'TEST 6: Inactive account login attempt blocked',
      `Expected status 403, got ${test6.status}`
    );

    // -------------------------------------------------------------
    // TEST 7: Invalid JWT request.
    // -------------------------------------------------------------
    const test7 = await request({
      method: 'GET',
      path: '/api/auth/me',
      headers: { Authorization: 'Bearer invalid_bogus_token_string' }
    });
    assert(
      test7.status === 401,
      'TEST 7: Invalid JWT rejected with 401 Unauthorized',
      `Expected status 401, got ${test7.status}`
    );

    // -------------------------------------------------------------
    // TEST 8: Duplicate email registration.
    // -------------------------------------------------------------
    const test8 = await request({
      method: 'POST',
      path: '/api/users/student',
      headers: { Authorization: `Bearer ${tokenAdminA}` },
      body: {
        fullName: 'Duplicate Student',
        email: 'alice@abc.edu', // Already exists
        password: 'Password123!'
      }
    });
    assert(
      test8.status === 409,
      'TEST 8: Duplicate email rejected with 409 Conflict',
      `Expected status 409, got ${test8.status}`
    );

    // -------------------------------------------------------------
    // TEST 9: Admin A attempts to create Faculty using a department from Institution B.
    // -------------------------------------------------------------
    const test9 = await request({
      method: 'POST',
      path: '/api/users/faculty',
      headers: { Authorization: `Bearer ${tokenAdminA}` },
      body: {
        fullName: 'Foreign Dept Faculty',
        email: `foreigndept_${Date.now()}@abc.edu`,
        password: 'Password123!',
        departmentId: deptXYZ._id.toString() // Foreign department from INST002
      }
    });
    assert(
      test9.status === 403,
      'TEST 9: Admin A creating faculty with foreign department blocked',
      `Expected status 403, got ${test9.status}`
    );

    // -------------------------------------------------------------
    // TEST 10: Faculty from INST001 attempts to query /api/users?institutionId=INST002.
    // -------------------------------------------------------------
    const test10 = await request({
      method: 'GET',
      path: `/api/users?institutionId=${instXYZ._id}`,
      headers: { Authorization: `Bearer ${tokenAdminA}` }
    });
    const returnedUsers10 = test10.body?.data?.users || [];
    const containsForeignUsers = returnedUsers10.some(
      (u) => u.institutionId?._id?.toString() === instXYZ._id.toString() || u.institutionId?.toString() === instXYZ._id.toString()
    );
    assert(
      test10.status === 200 && !containsForeignUsers,
      'TEST 10: Query parameter tenant spoofing ignored by backend filters',
      `Contains foreign users: ${containsForeignUsers}`
    );

    console.log('\n=======================================================');
    console.log(`MULTI-TENANCY SECURITY TEST SUMMARY:`);
    console.log(`Passed: ${passedCount} / 10`);
    console.log(`Failed: ${failedCount} / 10`);
    console.log('=======================================================\n');

    server.close();
    process.exit(failedCount === 0 ? 0 : 1);
  } catch (error) {
    console.error('[Test Error] Security suite failed execution:', error);
    if (server) server.close();
    process.exit(1);
  }
};

runSecurityTests();
