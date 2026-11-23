import { AuditLog } from '../models/AuditLog.js';

export const logAudit = async ({
  req,
  actorUserId = null,
  actorRole = 'SYSTEM',
  institutionId = null,
  action,
  entityType = '',
  entityId = null,
  metadata = {}
}) => {
  try {
    const ipAddress = req?.ip || req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || '';
    
    // Extract actor details from req if available
    const user = req?.user;
    const finalActorId = actorUserId || user?._id || user?.id || null;
    const finalActorRole = actorRole !== 'SYSTEM' ? actorRole : (user?.role || 'SYSTEM');
    const finalInstId = institutionId || user?.institutionId || null;

    await AuditLog.create({
      actorUserId: finalActorId,
      actorRole: finalActorRole,
      institutionId: finalInstId,
      action,
      entityType,
      entityId,
      ipAddress,
      metadata,
      timestamp: new Date()
    });
  } catch (error) {
    console.error('[Audit Log Error] Failed to log activity:', error.message);
  }
};
