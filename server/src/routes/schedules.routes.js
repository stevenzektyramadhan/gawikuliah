import { Router } from 'express';
import {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from '../controllers/schedules.controller.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  scheduleSchema,
  scheduleQuerySchema,
} from '../schemas/schedules.schema.js';

const router = Router();

router.use(auth);

router.get('/', validate(scheduleQuerySchema, 'query'), listSchedules);
router.post('/', validate(scheduleSchema), createSchedule);
router.put('/:id', validate(scheduleSchema), updateSchedule);
router.delete('/:id', deleteSchedule);

export default router;
