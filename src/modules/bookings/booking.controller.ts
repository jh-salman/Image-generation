import type { Request, Response } from 'express';
import type { BookingStatus } from '@prisma/client';
import { asyncHandler } from '../../utils/asyncHandler';
import * as bookingService from './booking.service';

export const createBookingHandler = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.createBooking(req.user!.sub, req.body);
  res.status(201).json({ data: booking });
});

export const availabilityHandler = asyncHandler(async (req: Request, res: Response) => {
  const { staffId, serviceId, date } = req.query as Record<string, string>;
  const result = await bookingService.getAvailability(staffId, serviceId, date);
  res.json({ data: result });
});

export const listBookingsHandler = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status as BookingStatus | undefined;
  const bookings = await bookingService.listBookingsForUser(req.user!, status);
  res.json({ data: bookings });
});

export const getBookingHandler = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.getBooking(req.user!, req.params.id);
  res.json({ data: booking });
});

export const cancelBookingHandler = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.cancelBooking(req.user!, req.params.id);
  res.json({ data: booking });
});

export const updateBookingStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const booking = await bookingService.updateBookingStatus(
    req.user!,
    req.params.id,
    req.body.status,
  );
  res.json({ data: booking });
});
