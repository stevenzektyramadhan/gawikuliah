import { Router } from 'express';
import { z } from 'zod';
import { getDashboardSummary } from '../controllers/dashboard.controller.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { DEADLINE_REGEX, isValidDateTime } from '../schemas/tasks.schema.js';

const summaryQuerySchema = z.object({
  now: z
    .string({
      required_error: 'Parameter now wajib diisi.',
      invalid_type_error: 'Parameter now harus berupa teks.',
    })
    .trim()
    .regex(DEADLINE_REGEX, 'Format parameter now harus YYYY-MM-DD HH:MM.')
    .refine(isValidDateTime, 'Tanggal parameter now tidak valid.'),
});

const router = Router();

router.use(auth);

router.get('/summary', validate(summaryQuerySchema, 'query'), getDashboardSummary);

export default router;
