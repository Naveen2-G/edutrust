import { Institution } from '../models/Institution.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { logAudit } from '../utils/auditLogger.js';

// GET /api/institution
export const getOwnInstitution = async (req, res, next) => {
  try {
    if (!req.user.institutionId) {
      return res.status(400).json({
        success: false,
        message: 'No institution associated with this user account'
      });
    }

    const institution = await Institution.findById(req.user.institutionId);
    if (!institution) {
      return res.status(404).json({
        success: false,
        message: 'Institution not found'
      });
    }

    const totalFaculty = await User.countDocuments({ institutionId: institution._id, role: 'FACULTY' });
    const totalStudents = await User.countDocuments({ institutionId: institution._id, role: 'STUDENT' });
    const totalDepartments = await Department.countDocuments({ institutionId: institution._id });
    const activeUsers = await User.countDocuments({ institutionId: institution._id, status: 'ACTIVE' });
    const inactiveUsers = await User.countDocuments({ institutionId: institution._id, status: { $ne: 'ACTIVE' } });

    res.status(200).json({
      success: true,
      data: {
        institution,
        stats: {
          totalFaculty,
          totalStudents,
          totalDepartments,
          activeUsers,
          inactiveUsers
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/institution
export const updateOwnInstitution = async (req, res, next) => {
  try {
    if (!req.user.institutionId) {
      return res.status(400).json({
        success: false,
        message: 'No institution associated with this account'
      });
    }

    // Prevent attempt to change ID or Code
    if (req.body._id || req.body.code) {
      return res.status(400).json({
        success: false,
        message: 'Institution ID and Code cannot be changed'
      });
    }

    const { name, email, phone, address, city, state, country, logo } = req.body;

    const institution = await Institution.findById(req.user.institutionId);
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
      message: 'Institution profile updated successfully',
      data: institution
    });
  } catch (error) {
    next(error);
  }
};
