import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  createServiceSchema,
  listServiceQuery,
  serviceIdParam,
  updateServiceSchema,
} from './service.schema';
import {
  createServiceHandler,
  deleteServiceHandler,
  getServiceHandler,
  listServicesHandler,
  updateServiceHandler,
} from './service.controller';

export const serviceRouter = Router();

serviceRouter.get('/', validate({ query: listServiceQuery }), listServicesHandler);
serviceRouter.get('/:id', validate({ params: serviceIdParam }), getServiceHandler);

serviceRouter.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate({ body: createServiceSchema }),
  createServiceHandler,
);
serviceRouter.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate({ params: serviceIdParam, body: updateServiceSchema }),
  updateServiceHandler,
);
serviceRouter.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate({ params: serviceIdParam }),
  deleteServiceHandler,
);
