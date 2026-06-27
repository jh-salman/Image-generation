import { addMinutes } from 'date-fns';
import { BookingStatus, type Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { withLock } from '../../lib/lock';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors';
import type { CreateBookingInput } from './booking.schema';

const ACTIVE_STATUSES: BookingStatus[] = [BookingStatus.PENDING, BookingStatus.CONFIRMED];

const bookingInclude = {
  service: { select: { id: true, name: true, durationMinutes: true, priceCents: true } },
  staff: { include: { user: { select: { id: true, name: true } } } },
  customer: { select: { id: true, name: true, email: true } },
};

/** Minutes elapsed since midnight (UTC) for a given date. */
function minutesOfDay(date: Date): number {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

async function loadBookingContext(staffId: string, serviceId: string) {
  const [service, staff, offering] = await Promise.all([
    prisma.service.findUnique({ where: { id: serviceId } }),
    prisma.staffProfile.findUnique({ where: { id: staffId }, include: { workingHours: true } }),
    prisma.staffService.findUnique({
      where: { staffId_serviceId: { staffId, serviceId } },
    }),
  ]);

  if (!service || !service.isActive) throw new BadRequestError('Service is not available');
  if (!staff || !staff.isActive) throw new BadRequestError('Staff member is not available');
  if (!offering) throw new BadRequestError('Staff member does not offer this service');

  return { service, staff };
}

function isWithinWorkingHours(
  workingHours: { dayOfWeek: number; startMinutes: number; endMinutes: number }[],
  start: Date,
  end: Date,
): boolean {
  const day = start.getUTCDay();
  const startMin = minutesOfDay(start);
  const endMin = minutesOfDay(end);
  // Reject bookings that would span past midnight.
  if (endMin <= startMin) return false;
  return workingHours.some(
    (wh) => wh.dayOfWeek === day && startMin >= wh.startMinutes && endMin <= wh.endMinutes,
  );
}

export async function createBooking(customerId: string, input: CreateBookingInput) {
  const { service, staff } = await loadBookingContext(input.staffId, input.serviceId);

  const startTime = input.startTime;
  const endTime = addMinutes(startTime, service.durationMinutes);

  if (!isWithinWorkingHours(staff.workingHours, startTime, endTime)) {
    throw new BadRequestError('Requested time is outside the staff member working hours');
  }

  // Serialize per-staff booking creation to prevent double-booking races.
  return withLock(`booking:staff:${staff.id}`, async () => {
    const overlap = await prisma.booking.findFirst({
      where: {
        staffId: staff.id,
        status: { in: ACTIVE_STATUSES },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });
    if (overlap) {
      throw new ConflictError('The selected time slot is no longer available');
    }

    return prisma.booking.create({
      data: {
        customerId,
        staffId: staff.id,
        serviceId: service.id,
        startTime,
        endTime,
        priceCents: service.priceCents,
        notes: input.notes,
        status: BookingStatus.PENDING,
      },
      include: bookingInclude,
    });
  });
}

export async function getAvailability(staffId: string, serviceId: string, date: string) {
  const { service, staff } = await loadBookingContext(staffId, serviceId);

  const dayStart = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(dayStart.getTime())) throw new BadRequestError('Invalid date');
  const dayEnd = new Date(`${date}T23:59:59.999Z`);
  const dayOfWeek = dayStart.getUTCDay();

  const windows = staff.workingHours.filter((wh) => wh.dayOfWeek === dayOfWeek);
  if (windows.length === 0) return { staffId, serviceId, date, slots: [] };

  const bookings = await prisma.booking.findMany({
    where: {
      staffId,
      status: { in: ACTIVE_STATUSES },
      startTime: { lt: dayEnd },
      endTime: { gt: dayStart },
    },
    select: { startTime: true, endTime: true },
  });

  const duration = service.durationMinutes;
  const now = Date.now();
  const slots: { startTime: string; endTime: string }[] = [];

  for (const window of windows) {
    for (let m = window.startMinutes; m + duration <= window.endMinutes; m += duration) {
      const slotStart = addMinutes(dayStart, m);
      const slotEnd = addMinutes(slotStart, duration);
      if (slotStart.getTime() <= now) continue;
      const conflicts = bookings.some(
        (b) => b.startTime < slotEnd && b.endTime > slotStart,
      );
      if (!conflicts) {
        slots.push({ startTime: slotStart.toISOString(), endTime: slotEnd.toISOString() });
      }
    }
  }

  return { staffId, serviceId, date, slots };
}

export async function listBookingsForUser(
  user: { sub: string; role: Role },
  status?: BookingStatus,
) {
  // Admins see everything; staff see their own appointments; customers see theirs.
  const where: Record<string, unknown> = {};
  if (status) where.status = status;

  if (user.role === 'CUSTOMER') {
    where.customerId = user.sub;
  } else if (user.role === 'STAFF') {
    const staff = await prisma.staffProfile.findUnique({ where: { userId: user.sub } });
    where.staffId = staff?.id ?? '__none__';
  }

  return prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { startTime: 'desc' },
  });
}

export async function getBooking(user: { sub: string; role: Role }, id: string) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new NotFoundError('Booking not found');
  await assertCanAccess(user, booking);
  return booking;
}

export async function cancelBooking(user: { sub: string; role: Role }, id: string) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new NotFoundError('Booking not found');
  await assertCanAccess(user, booking);

  if (booking.status === BookingStatus.CANCELLED) return booking;
  if (booking.status === BookingStatus.COMPLETED) {
    throw new BadRequestError('Completed bookings cannot be cancelled');
  }

  return prisma.booking.update({
    where: { id },
    data: { status: BookingStatus.CANCELLED },
    include: bookingInclude,
  });
}

export async function updateBookingStatus(
  user: { sub: string; role: Role },
  id: string,
  status: BookingStatus,
) {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new NotFoundError('Booking not found');
  // Only staff assigned to the booking or admins can change status.
  if (user.role === 'STAFF') {
    const staff = await prisma.staffProfile.findUnique({ where: { userId: user.sub } });
    if (!staff || staff.id !== booking.staffId) {
      throw new ForbiddenError('You can only manage your own appointments');
    }
  } else if (user.role !== 'ADMIN') {
    throw new ForbiddenError('Insufficient permissions');
  }

  return prisma.booking.update({ where: { id }, data: { status }, include: bookingInclude });
}

async function assertCanAccess(
  user: { sub: string; role: Role },
  booking: { customerId: string; staffId: string },
): Promise<void> {
  if (user.role === 'ADMIN') return;
  if (user.role === 'CUSTOMER' && booking.customerId === user.sub) return;
  if (user.role === 'STAFF') {
    const staff = await prisma.staffProfile.findUnique({ where: { userId: user.sub } });
    if (staff && staff.id === booking.staffId) return;
  }
  throw new ForbiddenError('You do not have access to this booking');
}
