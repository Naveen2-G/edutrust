import { Institution } from '../models/Institution.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { logAudit } from '../utils/auditLogger.js';

// POST /api/super-admin/institutions
export const createInstitution = async (req, res, next) => {
  try {
    const { name, code, email, phone, address, city, state, country, logo } = req.body;

    if (!name || !code || !email) {
      return res.status(400).json({
        success: false,
        message: 'Institution Name, Code, and Email are required'
      });
    }

    const uppercaseCode = code.toUpperCase().trim();
    const existingInst = await Institution.findOne({ code: uppercaseCode });
    if (existingInst) {
      return res.status(409).json({
        success: false,
        message: `Institution code '${uppercaseCode}' already exists`
      });
    }

    const institution = await Institution.create({
      name,
      code: uppercaseCode,
      email: email.toLowerCase().trim(),
      phone: phone || '',
      address: address || '',
      city: city || '',
      state: state || '',
      country: country || '',
      logo: logo || '',
      createdBy: req.user._id,
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      action: 'INSTITUTION_CREATED',
      entityType: 'INSTITUTION',
      entityId: institution._id,
      metadata: { name: institution.name, code: institution.code }
    });

    res.status(201).json({
      success: true,
      message: 'Institution created successfully',
      data: institution
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/super-admin/institutions
export const getInstitutions = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search ? req.query.search.trim() : '';
    const status = req.query.status ? req.query.status : null;

    const query = {};
    if (status) {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const total = await Institution.countDocuments(query);
    const institutions = await Institution.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Fetch user counts and Admin per institution
    const enhancedInstitutions = await Promise.all(
      institutions.map(async (inst) => {
        const userCount = await User.countDocuments({ institutionId: inst._id });
        const adminUser = await User.findOne({ institutionId: inst._id, role: 'INSTITUTION_ADMIN' }).select('fullName email phone');
        return {
          ...inst.toObject(),
          userCount,
          admin: adminUser || null
        };
      })
    );

    res.status(200).json({
      success: true,
      data: {
        institutions: enhancedInstitutions,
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

// GET /api/super-admin/institutions/:id
export const getInstitutionById = async (req, res, next) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) {
      return res.status(404).json({
        success: false,
        message: 'Institution not found'
      });
    }

    const adminUser = await User.findOne({ institutionId: institution._id, role: 'INSTITUTION_ADMIN' });
    const userCount = await User.countDocuments({ institutionId: institution._id });
    const facultyCount = await User.countDocuments({ institutionId: institution._id, role: 'FACULTY' });
    const studentCount = await User.countDocuments({ institutionId: institution._id, role: 'STUDENT' });
    const departmentCount = await Department.countDocuments({ institutionId: institution._id });

    res.status(200).json({
      success: true,
      data: {
        ...institution.toObject(),
        admin: adminUser || null,
        stats: {
          totalUsers: userCount,
          totalFaculty: facultyCount,
          totalStudents: studentCount,
          totalDepartments: departmentCount
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/super-admin/institutions/:id
export const updateInstitution = async (req, res, next) => {
  try {
    const { name, email, phone, address, city, state, country, logo } = req.body;

    const institution = await Institution.findById(req.params.id);
    if (!institution) {
      return res.status(404).json({
        success: false,
        message: 'Institution not found'
      });
    }

    if (name) institution.name = name;
    if (email) institution.email = email.toLowerCase().trim();
    if (phone !== undefined) institution.phone = phone;
    if (address !== undefined) institution.address = address;
    if (city !== undefined) institution.city = city;
    if (state !== undefined) institution.state = state;
    if (country !== undefined) institution.country = country;
    if (logo !== undefined) institution.logo = logo;

    await institution.save();

    await logAudit({
      req,
      action: 'INSTITUTION_UPDATED',
      entityType: 'INSTITUTION',
      entityId: institution._id,
      metadata: { name: institution.name }
    });

    res.status(200).json({
      success: true,
      message: 'Institution updated successfully',
      data: institution
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/super-admin/institutions/:id/status
export const updateInstitutionStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value. Must be ACTIVE, INACTIVE, or SUSPENDED.'
      });
    }

    const institution = await Institution.findById(req.params.id);
    if (!institution) {
      return res.status(404).json({
        success: false,
        message: 'Institution not found'
      });
    }

    institution.status = status;
    await institution.save();

    let actionName = 'INSTITUTION_UPDATED';
    if (status === 'ACTIVE') actionName = 'INSTITUTION_ACTIVATED';
    if (status === 'INACTIVE') actionName = 'INSTITUTION_DEACTIVATED';
    if (status === 'SUSPENDED') actionName = 'INSTITUTION_SUSPENDED';

    await logAudit({
      req,
      action: actionName,
      entityType: 'INSTITUTION',
      entityId: institution._id,
      metadata: { newStatus: status }
    });

    res.status(200).json({
      success: true,
      message: `Institution status updated to ${status}`,
      data: institution
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/super-admin/institutions/:id/admin
export const createInstitutionAdmin = async (req, res, next) => {
  try {
    const institutionId = req.params.id;
    const { fullName, email, password, phone } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full Name, Email, and Password are required'
      });
    }

    const institution = await Institution.findById(institutionId);
    if (!institution) {
      return res.status(404).json({
        success: false,
        message: 'Target institution does not exist'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email address already exists'
      });
    }

    const admin = await User.create({
      fullName,
      email: email.toLowerCase().trim(),
      passwordHash: password,
      role: 'INSTITUTION_ADMIN',
      institutionId: institution._id,
      phone: phone || '',
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      institutionId: institution._id,
      action: 'ADMIN_CREATED',
      entityType: 'USER',
      entityId: admin._id,
      metadata: { fullName: admin.fullName, email: admin.email, institutionCode: institution.code }
    });

    res.status(201).json({
      success: true,
      message: `Institution Admin created for ${institution.name}`,
      data: admin
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/super-admin/stats
export const getPlatformStats = async (req, res, next) => {
  try {
    const totalInstitutions = await Institution.countDocuments();
    const activeInstitutions = await Institution.countDocuments({ status: 'ACTIVE' });
    const inactiveInstitutions = await Institution.countDocuments({ status: 'INACTIVE' });
    const suspendedInstitutions = await Institution.countDocuments({ status: 'SUSPENDED' });
    
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ status: 'ACTIVE' });
    const totalFaculty = await User.countDocuments({ role: 'FACULTY' });
    const totalStudents = await User.countDocuments({ role: 'STUDENT' });

    res.status(200).json({
      success: true,
      data: {
        institutions: {
          total: totalInstitutions,
          active: activeInstitutions,
          inactive: inactiveInstitutions,
          suspended: suspendedInstitutions
        },
        users: {
          total: totalUsers,
          active: activeUsers,
          faculty: totalFaculty,
          students: totalStudents
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
