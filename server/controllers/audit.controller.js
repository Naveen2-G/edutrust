import { AuditLog } from '../models/AuditLog.js';

// GET /api/audit-logs
export const getAuditLogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 15;
    const skip = (page - 1) * limit;

    const query = {};

    // Multi-tenant filter
    if (req.user.role !== 'SUPER_ADMIN') {
      query.institutionId = req.user.institutionId;
    } else if (req.query.institutionId) {
      query.institutionId = req.query.institutionId;
    }

    if (req.query.action) {
      query.action = req.query.action;
    }

    const total = await AuditLog.countDocuments(query);
    const logs = await AuditLog.find(query)
      .populate('actorUserId', 'fullName email role')
      .populate('institutionId', 'name code')
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      data: {
        logs,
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
