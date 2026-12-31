import { Router } from 'express';
import {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  updateCourseGrade,
  archiveCourse,
  updateCourseAttendance,
  deleteCourse,
  restoreCourse,
} from '../controllers/courses.controller.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  courseSchema,
  courseArchiveSchema,
  courseAttendanceSchema,
  courseGradeSchema,
} from '../schemas/courses.schema.js';

const router = Router();

router.use(auth);

router.get('/', listCourses);
router.post('/', validate(courseSchema), createCourse);
router.get('/:id', getCourse);
router.put('/:id', validate(courseSchema), updateCourse);
router.patch('/:id/grade', validate(courseGradeSchema), updateCourseGrade);
router.patch('/:id/archive', validate(courseArchiveSchema), archiveCourse);
router.patch(
  '/:id/attendance',
  validate(courseAttendanceSchema),
  updateCourseAttendance
);
router.delete('/:id', deleteCourse);
router.post('/:id/restore', restoreCourse);

export default router;
