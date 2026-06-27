import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate, authorize } from '../../middleware/auth';
import {
  availabilityQuery,
  bookingIdParam,
  createBookingSchema,
  listBookingsQuery,
  updateBookingStatusSchema,
} from './booking.schema';
import {
  availabilityHandler,
  cancelBookingHandler,
  createBookingHandler,
  getBookingHandler,
  listBookingsHandler,
  updateBookingStatusHandler,
} from './booking.controller';

export const bookingRouter = Router();

// Public availability lookup.
bookingRouter.get('/availability', validate({ query: availabilityQuery }), availabilityHandler);

bookingRouter.use(authenticate);

bookingRouter.post('/', validate({ body: createBookingSchema }), createBookingHandler);
bookingRouter.get('/', validate({ query: listBookingsQuery }), listBookingsHandler);
bookingRouter.get('/:id', validate({ params: bookingIdParam }), getBookingHandler);
bookingRouter.post('/:id/cancel', validate({ params: bookingIdParam }), cancelBookingHandler);
bookingRouter.patch(
  '/:id/status',
  authorize('STAFF', 'ADMIN'),
  validate({ params: bookingIdParam, body: updateBookingStatusSchema }),
  updateBookingStatusHandler,
);
