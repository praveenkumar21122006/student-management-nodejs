const { pool, isPostgres } = require('../config/db');
const { AppError } = require('../utils/errors');
const { validateStudentPayload, validateId } = require('../utils/validation');

const SELECT_COLUMNS = 'id, name, email, age, course, created_at, updated_at';

async function healthCheck(_req, res) {
  const [rows] = await pool.query('SELECT 1 AS ok');
  res.json({
    status: 'ok',
    database: 'connected',
    driver: isPostgres ? 'postgres' : 'mysql',
    mysqlVersion: (await pool.query('SELECT VERSION() AS version'))[0][0].version,
    ping: rows[0].ok,
  });
}

async function getStudents(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
  const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'limit must be an integer between 1 and 100');
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new AppError(400, 'offset must be a non-negative integer');
  }

  const where = search ? 'WHERE name LIKE ? OR email LIKE ? OR course LIKE ?' : '';
  const pattern = `%${search}%`;
  const params = search ? [pattern, pattern, pattern] : [];

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM students ${where}`,
    params
  );
  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM students ${where} ORDER BY id ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  res.json({
    success: true,
    count: rows.length,
    total,
    limit,
    offset,
    data: rows,
  });
}

async function getStudentById(req, res) {
  const id = validateId(req.params.id);
  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM students WHERE id = ?`,
    [id]
  );

  if (rows.length === 0) {
    throw new AppError(404, `Student with id ${id} not found`);
  }

  res.json({ success: true, data: rows[0] });
}

async function createStudent(req, res) {
  const student = validateStudentPayload(req.body);
  const [result] = await pool.query(
    'INSERT INTO students (name, email, age, course) VALUES (?, ?, ?, ?)',
    [student.name, student.email, student.age ?? null, student.course ?? null]
  );

  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM students WHERE id = ?`,
    [result.insertId]
  );

  res.status(201).json({ success: true, message: 'Student registered successfully', data: rows[0] });
}

async function updateStudent(req, res) {
  const id = validateId(req.params.id);
  const updates = validateStudentPayload(req.body, { partial: true });

  const [existing] = await pool.query('SELECT id FROM students WHERE id = ?', [id]);
  if (existing.length === 0) {
    throw new AppError(404, `Student with id ${id} not found`);
  }

  const assignments = Object.keys(updates).map((field) => `${field} = ?`);
  const values = Object.values(updates);
  await pool.query(`UPDATE students SET ${assignments.join(', ')} WHERE id = ?`, [...values, id]);

  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM students WHERE id = ?`,
    [id]
  );

  res.json({ success: true, message: 'Student updated successfully', data: rows[0] });
}

async function deleteStudent(req, res) {
  const id = validateId(req.params.id);
  const [result] = await pool.query('DELETE FROM students WHERE id = ?', [id]);

  if (result.affectedRows === 0) {
    throw new AppError(404, `Student with id ${id} not found`);
  }

  res.json({ success: true, message: 'Student deleted successfully', deletedId: id });
}

module.exports = {
  healthCheck,
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
