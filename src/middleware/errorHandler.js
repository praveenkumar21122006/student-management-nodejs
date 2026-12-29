const { AppError } = require('../utils/errors');

function notFoundHandler(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let message = 'Internal server error';
  let details;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  } else if (err.code === 'ER_DUP_ENTRY' || err.code === '23505') {
    statusCode = 409;
    message = 'A student with this email already exists';
    details = { field: 'email' };
  } else if (
    err.code === 'ER_NO_SUCH_TABLE' ||
    err.code === '42P01' ||
    err.code === 'ECONNREFUSED' ||
    err.code === 'PROTOCOL_CONNECTION_LOST' ||
    err.code === 'EAI_AGAIN' ||
    err.code === 'ENOTFOUND'
  ) {
    statusCode = 503;
    message = 'Database unavailable. Check MySQL connectivity and DB environment variables (locally run "npm run db:setup").';
  } else if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    statusCode = 400;
    message = 'Data violates a database constraint';
  } else {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(process.env.NODE_ENV === 'development' && statusCode === 500 ? { error: err.message } : {}),
  });
}

module.exports = { notFoundHandler, errorHandler };
