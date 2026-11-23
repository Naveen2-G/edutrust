import http from 'http';
import mongoose from 'mongoose';
import app from '../app.js';
import { connectDB } from '../config/db.js';
import { Institution } from '../models/Institution.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';

const adminPassword = process.env.SEED_INSTITUTION_ADMIN_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;
const facultyPassword = process.env.SEED_FACULTY_PASSWORD || process.env.LOCAL_DEV_SEED_PASSWORD;

const request = (baseUrl, method, path, token, body) => new Promise((resolve, reject) => {
  const url = new URL(baseUrl + path);
  const req = http.request({ hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

const run = async () => {
  await connectDB();
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let passed = 0;
  const assert = (condition, name) => { if (!condition) throw new Error(`FAIL: ${name}`); console.log(`[PASS] ${name}`); passed += 1; };
  try {
    const abc = await Institution.findOne({ code: 'ABC001' });
    const xyz = await Institution.findOne({ code: 'XYZ002' });
    const abcDepartment = await Department.findOne({ institutionId: abc._id });
    const xyzDepartment = await Department.findOne({ institutionId: xyz._id });
    const login = await request(baseUrl, 'POST', '/api/auth/login', null, { email: 'admin@abc.edu', password: adminPassword });
    const token = login.body.token;
    const foreignProgram = await Program.findOne({ institutionId: xyz._id });
    const foreignGet = await request(baseUrl, 'GET', `/api/programs/${foreignProgram._id}`, token);
    assert(foreignGet.status === 404, 'Institution admin cannot read a foreign program');
    const crossCreate = await request(baseUrl, 'POST', '/api/programs', token, { institutionId: xyz._id, departmentId: xyzDepartment._id, name: 'Cross Tenant', code: `CROSS-${Date.now()}`, degreeType: 'OTHER', durationYears: 1, totalSemesters: 1 });
    assert(crossCreate.status === 400, 'Cross-institution department relationship is rejected');
    const spoofCreate = await request(baseUrl, 'POST', '/api/programs', token, { institutionId: xyz._id, departmentId: abcDepartment._id, name: 'Tenant Safe', code: `SAFE-${Date.now()}`, degreeType: 'OTHER', durationYears: 1, totalSemesters: 1 });
    assert(spoofCreate.status === 201 && spoofCreate.body.data.institutionId.toString() === abc._id.toString(), 'Frontend institution spoofing is ignored');
    await Program.findByIdAndDelete(spoofCreate.body.data._id);
    const facultyLogin = await request(baseUrl, 'POST', '/api/auth/login', null, { email: 'alan@abc.edu', password: facultyPassword });
    const facultyCreate = await request(baseUrl, 'POST', '/api/programs', facultyLogin.body.token, { departmentId: abcDepartment._id, name: 'Forbidden', code: `FORBIDDEN-${Date.now()}`, degreeType: 'OTHER', durationYears: 1, totalSemesters: 1 });
    assert(facultyCreate.status === 403, 'Faculty cannot create programs');
    const currentYears = await AcademicYear.countDocuments({ institutionId: abc._id, isCurrent: true });
    assert(currentYears === 1, 'An institution has exactly one current academic year');
    const semester = await Semester.findOne({ institutionId: abc._id });
    const invalidSection = await request(baseUrl, 'POST', '/api/sections', token, { programId: foreignProgram.programId, academicYearId: semester.academicYearId, semesterId: semester._id, name: 'Invalid', code: `INVALID-${Date.now()}`, capacity: 10 });
    assert(invalidSection.status === 400, 'Invalid academic relationships are rejected');
    console.log(`Academic structure tests passed: ${passed}/6`);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
  }
};

run().catch((error) => { console.error(error); process.exitCode = 1; });