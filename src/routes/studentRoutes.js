const express = require('express');
const {
  healthCheck,
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
} = require('../controllers/studentController');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

// Connectivity check
router.get('/health', asyncHandler(healthCheck));

// Register (create)
router.post('/students', asyncHandler(createStudent));
router.post('/students/register', asyncHandler(createStudent)); // alias

// Retrieve
router.get('/students', asyncHandler(getStudents));
router.get('/students/:id', asyncHandler(getStudentById));

// Update
router.put('/students/:id', asyncHandler(updateStudent));
router.patch('/students/:id', asyncHandler(updateStudent)); // alias

// Delete
router.delete('/students/:id', asyncHandler(deleteStudent));

module.exports = router;
