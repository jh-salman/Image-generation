import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  assignServicesSchema,
  createStaffSchema,
  setWorkingHoursSchema,
  staffIdParam,
  updateStaffSchema,
} from './staff.schema';
import {
  assignServicesHandler,
  createStaffHandler,
  getStaffHandler,
  listStaffHandler,
  setWorkingHoursHandler,
  updateStaffHandler,
} from './staff.controller';

export const staffRouter = Router();

staffRouter.get('/', listStaffHandler);
staffRouter.get('/:id', validate({ params: staffIdParam }), getStaffHandler);

staffRouter.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate({ body: createStaffSchema }),
  createStaffHandler,
);
staffRouter.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate({ params: staffIdParam, body: updateStaffSchema }),
  updateStaffHandler,
);
staffRouter.post(
  '/:id/services',
  authenticate,
  authorize('ADMIN'),
  validate({ params: staffIdParam, body: assignServicesSchema }),
  assignServicesHandler,
);
staffRouter.put(
  '/:id/working-hours',
  authenticate,
  authorize('ADMIN'),
  validate({ params: staffIdParam, body: setWorkingHoursSchema }),
  setWorkingHoursHandler,
);
