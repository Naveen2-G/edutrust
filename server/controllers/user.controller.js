import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { logAudit } from '../utils/auditLogger.js';
import { parseImportFile, validateImportRows, ensureDepartments, errorCsv } from '../services/csvUserImport.js';

// POST /api/users/faculty
export const createFaculty = async (req, res, next) => {
  try {
    const { fullName, email, password, departmentId, phone } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full Name, Email, and Password are required'
      });
    }

    // CRITICAL TENANT ISOLATION RULE: Never trust institutionId from req.body
    let tenantInstId = req.user.institutionId;
    if (req.user.role === 'SUPER_ADMIN') {
      tenantInstId = req.body.institutionId || req.user.institutionId;
    }

    if (!tenantInstId) {
      return res.status(400).json({
        success: false,
        message: 'Institution ID must be associated with the user creation request'
      });
    }

    // Check duplicate email
    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email address already exists'
      });
    }

    // Validate Department belongs to the SAME institution
    if (departmentId) {
      const dept = await Department.findById(departmentId);
      if (!dept) {
        return res.status(404).json({
          success: false,
          message: 'Specified department does not exist'
        });
      }
      if (dept.institutionId.toString() !== tenantInstId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Selected department belongs to a different institution. Access denied.'
        });
      }
    }

    const faculty = await User.create({
      fullName,
      email: normalizedEmail,
      passwordHash: password,
      role: 'FACULTY',
      institutionId: tenantInstId, // Server enforced!
      departmentId: departmentId || null,
      phone: phone || '',
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      institutionId: tenantInstId,
      action: 'FACULTY_CREATED',
      entityType: 'USER',
      entityId: faculty._id,
      metadata: { fullName: faculty.fullName, email: faculty.email }
    });

    res.status(201).json({
      success: true,
      message: 'Faculty created successfully',
      data: faculty
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/users/student
export const createStudent = async (req, res, next) => {
  try {
    const { fullName, email, password, departmentId, phone, registrationNumber } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full Name, Email, and Password are required'
      });
    }

    // CRITICAL TENANT ISOLATION RULE: Server overrides institutionId
    let tenantInstId = req.user.institutionId;
    if (req.user.role === 'SUPER_ADMIN') {
      tenantInstId = req.body.institutionId || req.user.institutionId;
    }

    if (!tenantInstId) {
      return res.status(400).json({
        success: false,
        message: 'Institution ID must be associated with the student creation request'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email address already exists'
      });
    }

    // Validate Department belongs to SAME institution
    if (departmentId) {
      const dept = await Department.findById(departmentId);
      if (!dept) {
        return res.status(404).json({
          success: false,
          message: 'Specified department does not exist'
        });
      }
      if (dept.institutionId.toString() !== tenantInstId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Selected department belongs to a different institution. Access denied.'
        });
      }
    }

    const student = await User.create({
      fullName,
      email: normalizedEmail,
      passwordHash: password,
      role: 'STUDENT',
      institutionId: tenantInstId, // Server enforced!
      departmentId: departmentId || null,
      registrationNumber: registrationNumber || '',
      phone: phone || '',
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      institutionId: tenantInstId,
      action: 'STUDENT_CREATED',
      entityType: 'USER',
      entityId: student._id,
      metadata: { fullName: student.fullName, email: student.email }
    });

    res.status(201).json({
      success: true,
      message: 'Student created successfully',
      data: student
    });
  } catch (error) {
    next(error);
  }
};

const createUsersInBulk = async (req, res, next, role) => {
  try {
    const { users } = req.body;
    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one user row is required' });
    }
    if (users.length > 500) {
      return res.status(400).json({ success: false, message: 'A maximum of 500 users can be imported at once' });
    }

    const tenantInstId = req.user.role === 'SUPER_ADMIN'
      ? req.body.institutionId || req.user.institutionId
      : req.user.institutionId;
    if (!tenantInstId) {
      return res.status(400).json({ success: false, message: 'Institution ID must be associated with the import' });
    }

    const normalizedUsers = users.map((user, index) => ({
      row: index + 2,
      fullName: String(user.fullName || '').trim(),
      email: String(user.email || '').toLowerCase().trim(),
      password: String(user.password || ''),
      departmentId: user.departmentId || null,
      registrationNumber: String(user.registrationNumber || '').trim(),
      phone: String(user.phone || '').trim()
    }));

    const invalidRow = normalizedUsers.find((user) => !user.fullName || !user.email || !user.password);
    if (invalidRow) {
      return res.status(400).json({
        success: false,
        message: `Row ${invalidRow.row} requires Full Name, Official Email, and Initial Password`
      });
    }

    const emails = normalizedUsers.map((user) => user.email);
    const duplicateEmails = emails.filter((email, index) => emails.indexOf(email) !== index);
    if (duplicateEmails.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Duplicate email in import: ${duplicateEmails[0]}`
      });
    }

    const existingUsers = await User.find({ email: { $in: emails } }).select('email');
    if (existingUsers.length > 0) {
      return res.status(409).json({
        success: false,
        message: `A user with this email already exists: ${existingUsers[0].email}`
      });
    }

    const departmentIds = normalizedUsers.filter((user) => user.departmentId).map((user) => user.departmentId);
    if (departmentIds.length > 0) {
      const departments = await Department.find({ _id: { $in: departmentIds }, institutionId: tenantInstId }).select('_id');
      const validDepartmentIds = new Set(departments.map((department) => department._id.toString()));
      const invalidDepartment = normalizedUsers.find(
        (user) => user.departmentId && !validDepartmentIds.has(user.departmentId.toString())
      );
      if (invalidDepartment) {
        return res.status(403).json({
          success: false,
          message: `Row ${invalidDepartment.row} has a department outside your institution or an invalid department`
        });
      }
    }

    const createdUsers = await Promise.all(normalizedUsers.map((user) => User.create({
      fullName: user.fullName,
      email: user.email,
      passwordHash: user.password,
      role,
      institutionId: tenantInstId,
      departmentId: user.departmentId,
      registrationNumber: user.registrationNumber || '',
      phone: user.phone,
      status: 'ACTIVE'
    })));

    await Promise.all(createdUsers.map((user) => logAudit({
      req,
      institutionId: tenantInstId,
      action: `${role}_CREATED`,
      entityType: 'USER',
      entityId: user._id,
      metadata: { fullName: user.fullName, email: user.email, source: 'EXCEL_IMPORT' }
    })));

    return res.status(201).json({
      success: true,
      message: `${createdUsers.length} ${role === 'FACULTY' ? 'faculty' : 'student'} accounts imported successfully`,
      data: { count: createdUsers.length }
    });
  } catch (error) {
    next(error);
  }
};

export const importFaculty = (req, res, next) => createUsersInBulk(req, res, next, 'FACULTY');
export const importStudents = (req, res, next) => createUsersInBulk(req, res, next, 'STUDENT');

export const previewImport = async (req, res, next) => {
  try {
    const role = req.params.role === 'faculty' ? 'FACULTY' : req.params.role === 'student' ? 'STUDENT' : null;
    if (!role) return res.status(400).json({ success: false, message: 'Unsupported import role' });
    const rows = parseImportFile(req.file);
    const result = await validateImportRows({ rows, role, institutionId: req.user.role === 'SUPER_ADMIN' ? req.body.institutionId : req.user.institutionId, User, Department });
    res.json({ success: true, data: { role, total: rows.length, valid: result.valid.map(({ password, department, ...safe }) => ({ ...safe, departmentName: department.name, departmentCreated: !department._id })), errors: result.errors, departments: { planned: result.plannedDepartments, reused: result.reusedDepartments }, counts: { valid: result.valid.length, failed: result.errors.length, departmentsToCreate: result.plannedDepartments.length, departmentsReused: result.reusedDepartments } } });
  } catch (error) { next(error); }
};

export const importCsvUsers = async (req, res, next) => {
  try {
    const role = req.params.role === 'faculty' ? 'FACULTY' : req.params.role === 'student' ? 'STUDENT' : null;
    if (!role) return res.status(400).json({ success: false, message: 'Unsupported import role' });
    const rows = parseImportFile(req.file);
    const institutionId = req.user.role === 'SUPER_ADMIN' ? req.body.institutionId : req.user.institutionId;
    if (!institutionId) return res.status(400).json({ success: false, message: 'Institution is required' });
    const result = await validateImportRows({ rows, role, institutionId, User, Department });
    if (!result.valid.length) return res.status(200).json({ success: false, data: { created: [], errors: result.errors, departments: { created: [], reused: [] }, counts: { total: rows.length, created: 0, failed: result.errors.length, duplicates: 0, departmentsCreated: 0, departmentsReused: result.reusedDepartments } } });
    const departmentResult = await ensureDepartments({ rows: result.valid, institutionId, Department });
    for (const department of departmentResult.created) await logAudit({ req, institutionId, action: 'DEPARTMENT_CREATED', entityType: 'DEPARTMENT', entityId: department._id, metadata: { source: 'CSV_IMPORT', name: department.name } });
    const created = [], errors = [...result.errors, ...departmentResult.rowErrors];
    for (const row of departmentResult.rows) {
      try {
        const user = await User.create({ fullName: row.fullName, email: row.email, passwordHash: row.password, role, institutionId, departmentId: row.department._id, registrationNumber: row.registrationNumber || '', phone: row.phone, status: row.status });
        created.push({ row: row.row, email: row.email, userId: user._id });
        await logAudit({ req, institutionId, action: `${role}_CREATED`, entityType: 'USER', entityId: user._id, metadata: { source: 'CSV_IMPORT', row: row.row } });
      } catch (error) {
        errors.push({ row: row.row, email: row.email, errors: error.code === 11000 ? ['email is already registered'] : ['row could not be created'] });
      }
    }
    res.status(200).json({ success: errors.length === 0, data: { created: created.map(({ userId, ...safe }) => safe), errors, departments: { created: departmentResult.created.map(d => ({ name: d.name, id: d._id })), reused: departmentResult.reused.map(d => ({ name: d.name, id: d._id })) }, counts: { total: rows.length, created: created.length, failed: errors.length, duplicates: errors.filter(e => e.errors.some(message => message.includes('already registered') || message.includes('duplicate'))).length, departmentsCreated: departmentResult.created.length, departmentsReused: departmentResult.reused.length } } });
  } catch (error) { next(error); }
};

export const downloadImportErrors = async (req, res, next) => {
  try { res.type('text/csv').set('Content-Disposition', 'attachment; filename="user-import-errors.csv"').send(errorCsv(JSON.parse(req.body.errors || '[]'))); } catch (error) { next(error); }
};

// GET /api/users
export const getUsers = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = {};

    // STRICT MULTI-TENANT RULE:
    // Non-Super Admins can ONLY query users inside their own institutionId
    if (req.user.role !== 'SUPER_ADMIN') {
      query.institutionId = req.user.institutionId;
    } else if (req.query.institutionId) {
      query.institutionId = req.query.institutionId;
    }

    if (req.query.role) {
      query.role = req.query.role;
    }

    if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.departmentId) {
      query.departmentId = req.query.departmentId;
    }

    if (req.query.search) {
      const search = req.query.search.trim();
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .populate('institutionId', 'name code')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/:id
export const getUserById = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.id)
      .populate('institutionId', 'name code')
      .populate('departmentId', 'name code');

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Multi-tenant protection
    if (req.user.role === 'STUDENT' && req.user.id !== targetUser._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Students are only authorized to view their own profile'
      });
    }

    if (req.user.role !== 'SUPER_ADMIN') {
      if (!targetUser.institutionId || targetUser.institutionId._id.toString() !== req.user.institutionId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to view users from another institution'
        });
      }
    }

    res.status(200).json({
      success: true,
      data: targetUser
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/users/:id
export const updateUser = async (req, res, next) => {
  try {
    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Tenant authorization check
    if (req.user.role !== 'SUPER_ADMIN') {
      if (!targetUser.institutionId || targetUser.institutionId.toString() !== req.user.institutionId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to edit users from another institution'
        });
      }
    }

    const { fullName, phone, departmentId } = req.body;

    if (fullName) targetUser.fullName = fullName;
    if (phone !== undefined) targetUser.phone = phone;

    if (departmentId !== undefined) {
      if (departmentId) {
        const dept = await Department.findById(departmentId);
        if (!dept || dept.institutionId.toString() !== targetUser.institutionId.toString()) {
          return res.status(403).json({
            success: false,
            message: 'Invalid department for this user institution'
          });
        }
      }
      targetUser.departmentId = departmentId || null;
    }

    await targetUser.save();

    await logAudit({
      req,
      institutionId: targetUser.institutionId,
      action: 'USER_UPDATED',
      entityType: 'USER',
      entityId: targetUser._id,
      metadata: { fullName: targetUser.fullName }
    });

    res.status(200).json({
      success: true,
      message: 'User profile updated successfully',
      data: targetUser
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/users/:id/status
export const updateUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be ACTIVE, INACTIVE, or SUSPENDED.'
      });
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent deactivating Super Admin unless requester is Super Admin
    if (targetUser.role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify Super Admin status'
      });
    }

    // Tenant check
    if (req.user.role !== 'SUPER_ADMIN') {
      if (!targetUser.institutionId || targetUser.institutionId.toString() !== req.user.institutionId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to modify users from another institution'
        });
      }
    }

    targetUser.status = status;
    await targetUser.save();

    let actionName = 'USER_UPDATED';
    if (status === 'ACTIVE') actionName = 'USER_ACTIVATED';
    if (status === 'INACTIVE') actionName = 'USER_DEACTIVATED';
    if (status === 'SUSPENDED') actionName = 'USER_SUSPENDED';

    await logAudit({
      req,
      institutionId: targetUser.institutionId,
      action: actionName,
      entityType: 'USER',
      entityId: targetUser._id,
      metadata: { newStatus: status }
    });

    res.status(200).json({
      success: true,
      message: `User status updated to ${status}`,
      data: targetUser
    });
  } catch (error) {
    next(error);
  }
};
