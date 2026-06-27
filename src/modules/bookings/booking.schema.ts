import { z } from 'zod';
import { BookingStatus } from '@prisma/client';

export const createBookingSchema = z.object({
  staffId: z.string().min(1),
  serviceId: z.string().min(1),
  startTime: z.coerce.date().refine((d) => d.getTime() > Date.now(), {
    message: 'startTime must be in the future',
  }),
  notes: z.string().max(1000).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.nativeEnum(BookingStatus),
});

export const availabilityQuery = z.object({
  staffId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
});

export const listBookingsQuery = z.object({
  status: z.nativeEnum(BookingStatus).optional(),
});

export const bookingIdParam = z.object({ id: z.string().min(1) });

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
