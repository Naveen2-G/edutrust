export const requireInstitutionAccess = (paramName = 'institutionId') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }

    // Super Admin has global platform access
    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    // Target institution ID derived from route params, query, or body
    const targetInstId =
      req.params[paramName] ||
      req.params.id ||
      req.query[paramName] ||
      req.query.institutionId ||
      req.body[paramName] ||
      req.body.institutionId;

    // If target institution specified, enforce equality with req.user.institutionId
    if (targetInstId && req.user.institutionId) {
      if (targetInstId.toString() !== req.user.institutionId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to access this institution.'
        });
      }
    }

    next();
  };
};
