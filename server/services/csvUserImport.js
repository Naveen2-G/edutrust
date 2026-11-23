const MAX_ROWS = 500;
const MAX_BYTES = 1024 * 1024;
const REQUIRED_HEADERS = ['fullName', 'email', 'password'];
const headers = {
  fullName: ['fullname', 'full_name', 'name'], email: ['email', 'emailaddress', 'officialemail'],
  password: ['password', 'initialpassword', 'temporarypassword'], departmentId: ['departmentid', 'department_id'],
  departmentName: ['department', 'departmentname', 'department_name', 'dept', 'deptname', 'deptcode', 'departmentcode'],
  phone: ['phone', 'phonenumber', 'mobile', 'contactnumber'], registrationNumber: ['registrationnumber', 'registrationid', 'studentid', 'rollnumber'],
  status: ['status']
};
const normalizeHeader = value => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
export const normalizeDepartmentName = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const safeCell = value => String(value ?? '').replace(/^\uFEFF/, '').trim();

export const parseCsv = buffer => {
  if (!Buffer.isBuffer(buffer) || buffer.length > MAX_BYTES) throw Object.assign(new Error('CSV file is missing or exceeds the 1 MB limit'), { status: 413 });
  const text = buffer.toString('utf8'), rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i], next = text[i + 1];
    if (c === '"' && quoted && next === '"') { cell += '"'; i += 1; continue; }
    if (c === '"') { quoted = !quoted; continue; }
    if (!quoted && c === ',') { row.push(cell); cell = ''; continue; }
    if (!quoted && (c === '\n' || c === '\r')) { if (c === '\r' && next === '\n') i += 1; row.push(cell); if (row.some(value => safeCell(value))) rows.push(row); row = []; cell = ''; continue; }
    cell += c;
  }
  if (quoted) throw Object.assign(new Error('Malformed CSV: unterminated quoted field'), { status: 400 });
  if (cell.length || row.length) { row.push(cell); if (row.some(value => safeCell(value))) rows.push(row); }
  if (rows.length < 2) throw Object.assign(new Error('CSV must contain a header and at least one data row'), { status: 400 });
  if (rows.length - 1 > MAX_ROWS) throw Object.assign(new Error(`CSV cannot contain more than ${MAX_ROWS} data rows`), { status: 400 });
  const map = {};
  rows[0].forEach((value, index) => { const field = Object.entries(headers).find(([, aliases]) => aliases.includes(normalizeHeader(value)))?.[0]; if (field && map[field] === undefined) map[field] = index; });
  const missing = REQUIRED_HEADERS.filter(field => map[field] === undefined);
  if (missing.length) throw Object.assign(new Error(`Missing required CSV headers: ${missing.join(', ')}`), { status: 400 });
  return rows.slice(1).map((values, index) => { const get = field => safeCell(values[map[field]]); return { row: index + 2, fullName: get('fullName'), email: get('email').toLowerCase(), password: get('password'), departmentId: get('departmentId'), departmentName: get('departmentName'), phone: get('phone'), registrationNumber: get('registrationNumber'), status: get('status') || 'ACTIVE' }; });
};

export const parseImportFile = (file) => {
  if (!file?.buffer) throw Object.assign(new Error('Import file is required'), { status: 400 });
  const extension = String(file.originalname || '').toLowerCase().split('.').pop();
  if (extension === 'csv' || file.mimetype === 'text/csv') return parseCsv(file.buffer);
  if (!['xlsx', 'xls'].includes(extension)) throw Object.assign(new Error('Only CSV, XLS, and XLSX files are supported'), { status: 400 });
  if (file.buffer.length > MAX_BYTES) throw Object.assign(new Error('Spreadsheet exceeds the 1 MB limit'), { status: 413 });
  const workbook = xlsx.read(file.buffer, { type: 'buffer', cellDates: false });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const csv = xlsx.utils.sheet_to_csv(firstSheet);
  return parseCsv(Buffer.from(csv, 'utf8'));
};

export const validateImportRows = async ({ rows, role, institutionId, User, Department }) => {
  const errors = [], valid = [], seen = new Set(), seenRegistrationNumbers = new Set();
  const departments = await Department.find({ institutionId }).select('_id name normalizedName code').lean();
  const byId = new Map(departments.map(department => [String(department._id), department]));
  const byName = new Map(departments.map(department => [department.normalizedName || normalizeDepartmentName(department.name), department]));
  const planned = new Map();
  for (const row of rows) {
    const rowErrors = [];
    if (!row.fullName || row.fullName.length > 200) rowErrors.push('fullName is required and must be 200 characters or fewer');
    if (!/^\S+@\S+\.\S+$/.test(row.email)) rowErrors.push('email is invalid');
    if (!row.password || row.password.length < 8) rowErrors.push('password must contain at least 8 characters');
    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(row.status)) rowErrors.push('status is invalid');
    if (seen.has(row.email)) rowErrors.push('duplicate email in this CSV');
    seen.add(row.email);
    if (row.registrationNumber) {
      if (seenRegistrationNumbers.has(row.registrationNumber)) rowErrors.push('duplicate registration number in this CSV');
      seenRegistrationNumbers.add(row.registrationNumber);
      if (await User.exists({ institutionId, registrationNumber: row.registrationNumber })) rowErrors.push('registration number is already registered');
    }
    let department = null;
    if (row.departmentId) {
      department = byId.get(String(row.departmentId));
      if (!department) rowErrors.push('departmentId does not exist in this institution');
    } else if (row.departmentName) {
      const key = normalizeDepartmentName(row.departmentName);
      department = byName.get(key) || planned.get(key) || { name: row.departmentName.trim().replace(/\s+/g, ' '), normalizedName: key, _planned: true };
      if (department._planned) planned.set(key, department);
    } else rowErrors.push('departmentId or departmentName is required');
    if (rowErrors.length) { errors.push({ row: row.row, email: row.email, errors: rowErrors }); continue; }
    if (await User.exists({ email: row.email })) { errors.push({ row: row.row, email: row.email, errors: ['email is already registered'] }); continue; }
    valid.push({ ...row, role, institutionId, department });
  }
  return { valid, errors, plannedDepartments: [...planned.values()], reusedDepartments: new Set(valid.filter(row => row.department?._id).map(row => String(row.department._id))).size };
};

const departmentCode = (name, institutionId) => `CSV-${normalizeDepartmentName(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18).toUpperCase() || 'DEPT'}-${String(institutionId).slice(-6).toUpperCase()}`;

export const ensureDepartments = async ({ rows, institutionId, Department }) => {
  const created = [], reused = [], cache = new Map(), rowErrors = [];
  for (const row of rows) {
    try {
      if (row.department?._id) { cache.set(String(row.department._id), row.department); continue; }
      const key = normalizeDepartmentName(row.department?.name || row.departmentName);
      if (!key) { rowErrors.push({ row: row.row, email: row.email, errors: ['departmentName is required'] }); continue; }
      if (cache.has(key)) { row.department = cache.get(key); continue; }
      let department = await Department.findOne({ institutionId, normalizedName: key });
      if (department) reused.push(department);
      if (!department) {
        try {
          department = await Department.create({ institutionId, name: row.department?.name || row.departmentName.trim().replace(/\s+/g, ' '), normalizedName: key, code: departmentCode(key, institutionId), status: 'ACTIVE' });
          created.push(department);
        } catch (error) {
          if (error.code !== 11000) throw error;
          department = await Department.findOne({ institutionId, normalizedName: key });
          if (!department) throw error;
          reused.push(department);
        }
      }
      cache.set(key, department);
      row.department = department;
    } catch (error) {
      rowErrors.push({ row: row.row, email: row.email, errors: ['department could not be resolved or created'] });
    }
  }
  return { rows: rows.filter(row => row.department?._id), created: [...new Map(created.map(d => [String(d._id), d])).values()], reused: [...new Map(reused.map(d => [String(d._id), d])).values()], rowErrors, cache };
};

export const errorCsv = errors => { const escape = value => { const text = String(value ?? ''); const safe = /^[=+@-]/.test(text) ? `'${text}` : text; return `"${safe.replace(/"/g, '""')}"`; }; return ['row,email,errors', ...errors.map(error => `${error.row},${escape(error.email)},${escape(error.errors.join('; '))}`)].join('\r\n'); };
import xlsx from 'xlsx';
