import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes';
import { serviceRouter } from './modules/services/service.routes';
import { staffRouter } from './modules/staff/staff.routes';
import { bookingRouter } from './modules/bookings/booking.routes';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/services', serviceRouter);
apiRouter.use('/staff', staffRouter);
apiRouter.use('/bookings', bookingRouter);

apiRouter.get('/', (_req, res) => {
  res.json({
    name: 'Salon Booking System API',
    version: '1.0.0',
    endpoints: ['/auth', '/services', '/staff', '/bookings'],
  });
});
