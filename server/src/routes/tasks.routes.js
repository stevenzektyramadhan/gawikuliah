import { Router } from 'express';
import {
  listTasks,
  getTask,
  createTask,
  updateTask,
  updateTaskStatus,
  addSubtask,
  updateSubtask,
  deleteSubtask,
  deleteTask,
  restoreTask,
  sendTaskReminders,
} from '../controllers/tasks.controller.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  taskBodySchema,
  taskStatusSchema,
  taskQuerySchema,
  taskReminderSchema,
  subtaskCreateSchema,
  subtaskUpdateSchema,
} from '../schemas/tasks.schema.js';

const router = Router();

router.use(auth);

router.get('/', validate(taskQuerySchema, 'query'), listTasks);
router.post('/', validate(taskBodySchema), createTask);
router.post('/send-reminders', validate(taskReminderSchema), sendTaskReminders);
router.get('/:id', getTask);
router.put('/:id', validate(taskBodySchema), updateTask);
router.patch('/:id/status', validate(taskStatusSchema), updateTaskStatus);
router.post('/:id/subtasks', validate(subtaskCreateSchema), addSubtask);
router.patch(
  '/:id/subtasks/:subtaskId',
  validate(subtaskUpdateSchema),
  updateSubtask
);
router.delete('/:id/subtasks/:subtaskId', deleteSubtask);
router.delete('/:id', deleteTask);
router.post('/:id/restore', restoreTask);

export default router;
