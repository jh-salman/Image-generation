import { prisma } from '../src/lib/prisma';
import { redis } from '../src/lib/redis';

/** Wipe all data between tests (order respects FK constraints). */
export async function cleanDatabase(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.workingHour.deleteMany();
  await prisma.staffService.deleteMany();
  await prisma.staffProfile.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.service.deleteMany();
  await prisma.user.deleteMany();
  await redis.flushdb();
}

/** Next upcoming weekday (Mon-Fri) at the given UTC hour, as a Date. */
export function nextWeekdayAt(hourUtc: number, minuteUtc = 0): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  d.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return d;
}

export function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}
