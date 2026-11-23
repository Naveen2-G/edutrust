export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || (res.statusCode === 200 ? 500 : res.statusCode);
  let message = err.message || 'Internal Server Error';

  // Mongoose Duplicate Key Error (E11000)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate field value entered for '${field}'. Must be unique.`;
  }

  // Mongoose Validation Error
  if (err.name === 'ValidationError') {
    statusCode = 422;
    message = Object.values(err.errors).map((val) => val.message).join(', ');
  }

  // Mongoose CastError (invalid ObjectId format)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ID format for ${err.path}`;
  }

  console.error(`[Express Error] [${req.method} ${req.originalUrl}] Status ${statusCode}:`, err);

  const publicMessage = statusCode >= 500 && process.env.NODE_ENV !== 'development'
    ? 'Internal server error'
    : message;

  res.status(statusCode).json({
    success: false,
    message: process.env.NODE_ENV === 'production' && statusCode === 500
      ? 'Something went wrong on the server'
      : publicMessage,
    code: err.publicCode || (statusCode >= 500 ? 'INTERNAL_ERROR' : undefined),
    stack: process.env.NODE_ENV === 'development' && statusCode < 500 ? err.stack : undefined
  });
};
