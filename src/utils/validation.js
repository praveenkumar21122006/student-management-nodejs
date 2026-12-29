const { AppError } = require('./errors');

const ALLOWED_FIELDS = ['name', 'email', 'age', 'course'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateStudentPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }

  const unknownFields = Object.keys(body).filter((key) => !ALLOWED_FIELDS.includes(key));
  if (unknownFields.length > 0) {
    throw new AppError(400, `Unknown field(s): ${unknownFields.join(', ')}`, {
      allowedFields: ALLOWED_FIELDS,
    });
  }

  const errors = {};
  const value = {};

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'name')) {
    if (typeof body.name !== 'string' || body.name.trim().length === 0) {
      errors.name = 'name is required and must be a non-empty string';
    } else if (body.name.trim().length > 100) {
      errors.name = 'name must be at most 100 characters';
    } else {
      value.name = body.name.trim();
    }
  }

  if (!partial || Object.prototype.hasOwnProperty.call(body, 'email')) {
    if (typeof body.email !== 'string' || body.email.trim().length === 0) {
      errors.email = 'email is required and must be a non-empty string';
    } else {
      const email = body.email.trim().toLowerCase();
      if (email.length > 150 || !EMAIL_PATTERN.test(email)) {
        errors.email = 'email must be a valid email address (max 150 characters)';
      } else {
        value.email = email;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'age') && body.age !== null) {
    const age = Number(body.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      errors.age = 'age must be an integer between 1 and 120';
    } else {
      value.age = age;
    }
  } else if (Object.prototype.hasOwnProperty.call(body, 'age')) {
    value.age = null;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'course') && body.course !== null) {
    if (typeof body.course !== 'string') {
      errors.course = 'course must be a string';
    } else if (body.course.trim().length > 100) {
      errors.course = 'course must be at most 100 characters';
    } else {
      value.course = body.course.trim() || null;
    }
  } else if (Object.prototype.hasOwnProperty.call(body, 'course')) {
    value.course = null;
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, 'Validation failed', errors);
  }

  if (partial && Object.keys(value).length === 0) {
    throw new AppError(400, 'At least one updatable field is required');
  }

  return value;
}

function validateId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError(400, 'id must be a positive integer');
  }
  return id;
}

module.exports = { validateStudentPayload, validateId };
