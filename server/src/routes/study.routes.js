import { Router } from 'express';
import {
  listStudyNotes,
  createStudyNote,
  updateStudyNote,
  deleteStudyNote,
  restoreStudyNote,
  listPomodoroSessions,
  createPomodoroSession,
} from '../controllers/study.controller.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  studyNoteBodySchema,
  studyNoteQuerySchema,
  pomodoroCreateSchema,
} from '../schemas/study.schema.js';

const router = Router();

router.use(auth);

router.get('/notes', validate(studyNoteQuerySchema, 'query'), listStudyNotes);
router.post('/notes', validate(studyNoteBodySchema), createStudyNote);
router.put('/notes/:id', validate(studyNoteBodySchema), updateStudyNote);
router.delete('/notes/:id', deleteStudyNote);
router.post('/notes/:id/restore', restoreStudyNote);

router.get('/pomodoro', listPomodoroSessions);
router.post('/pomodoro', validate(pomodoroCreateSchema), createPomodoroSession);

export default router;
