import { Department } from '../models/Department.js';
import { logAudit } from '../utils/auditLogger.js';

// POST /api/departments
export const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Department Name and Code are required'
      });
    }

    // Determine target institutionId
    let targetInstId = req.user.institutionId;

    // Super admin can specify institutionId, but for Inst Admin it MUST be req.user.institutionId
    if (req.user.role === 'SUPER_ADMIN') {
      targetInstId = req.body.institutionId || req.user.institutionId;
    }

    if (!targetInstId) {
      return res.status(400).json({
        success: false,
        message: 'Target institution ID is required'
      });
    }

    const uppercaseCode = code.toUpperCase().trim();

    // Check duplicate code inside the SAME institution
    const existingDept = await Department.findOne({
      institutionId: targetInstId,
      code: uppercaseCode
    });

    if (existingDept) {
      return res.status(409).json({
        success: false,
        message: `Department code '${uppercaseCode}' already exists in this institution`
      });
    }

    const department = await Department.create({
      institutionId: targetInstId,
      name,
      code: uppercaseCode,
      description: description || '',
      status: 'ACTIVE'
    });

    await logAudit({
      req,
      institutionId: targetInstId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: department._id,
      metadata: { name: department.name, code: department.code }
    });

    res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: department
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/departments
export const getDepartments = async (req, res, next) => {
  try {
    const query = {};

    // STRICT MULTI-TENANT ISOLATION RULE
    if (req.user.role !== 'SUPER_ADMIN') {
      query.institutionId = req.user.institutionId;
    } else if (req.query.institutionId) {
      query.institutionId = req.query.institutionId;
    }

    if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.search) {
      const search = req.query.search.trim();
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const [departments, total] = await Promise.all([Department.find(query)
      .populate('institutionId', 'name code')
      .sort({ name: 1 }).skip((page - 1) * limit).limit(limit), Department.countDocuments(query)]);

    res.status(200).json({
      success: true,
      data: departments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    next(error);
  }
};

export const deleteDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) return res.status(404).json({ success: false, message: 'Department not found' });
    if (req.user.role !== 'SUPER_ADMIN' && department.institutionId.toString() !== req.user.institutionId.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to delete this department' });
    }
    await Department.findByIdAndDelete(department._id);
    await logAudit({ req, institutionId: department.institutionId, action: 'DELETE_DEPARTMENT', entityType: 'DEPARTMENT', entityId: department._id });
    res.json({ success: true, message: 'Department deleted successfully' });
  } catch (error) { next(error); }
};

// GET /api/departments/:id
export const getDepartmentById = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id).populate('institutionId', 'name code');
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Tenant check
    if (req.user.role !== 'SUPER_ADMIN' && department.institutionId._id.toString() !== req.user.institutionId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to access this department'
      });
    }

    res.status(200).json({
      success: true,
      data: department
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/departments/:id
export const updateDepartment = async (req, res, next) => {
  try {
    const { name, description } = req.body;

    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Tenant check
    if (req.user.role !== 'SUPER_ADMIN' && department.institutionId.toString() !== req.user.institutionId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this department'
      });
    }

    if (name) department.name = name;
    if (description !== undefined) department.description = description;

    await department.save();

    await logAudit({
      req,
      institutionId: department.institutionId,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'DEPARTMENT',
      entityId: department._id,
      metadata: { name: department.name }
    });

    res.status(200).json({
      success: true,
      message: 'Department updated successfully',
      data: department
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/departments/:id/status
export const updateDepartmentStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be ACTIVE or INACTIVE.'
      });
    }

    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }

    // Tenant check
    if (req.user.role !== 'SUPER_ADMIN' && department.institutionId.toString() !== req.user.institutionId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to modify this department'
      });
    }

    department.status = status;
    await department.save();

    await logAudit({
      req,
      institutionId: department.institutionId,
      action: status === 'ACTIVE' ? 'DEPARTMENT_ACTIVATED' : 'DEPARTMENT_DEACTIVATED',
      entityType: 'DEPARTMENT',
      entityId: department._id,
      metadata: { newStatus: status }
    });

    res.status(200).json({
      success: true,
      message: `Department status updated to ${status}`,
      data: department
    });
  } catch (error) {
    next(error);
  }
};
