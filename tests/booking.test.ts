import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { redis, connectRedis } from '../src/lib/redis';
import { hashPassword } from '../src/utils/password';
import { cleanDatabase, nextWeekdayAt, toDateString } from './helpers';

const app: Express = createApp();

async function registerCustomer(email: string): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password: 'Password123', name: 'Customer' });
  return res.body.tokens.accessToken;
}

async function createAdminToken(): Promise<string> {
  await prisma.user.create({
    data: {
      email: 'admin@test.local',
      password: await hashPassword('Password123'),
      name: 'Admin',
      role: 'ADMIN',
    },
  });
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@test.local', password: 'Password123' });
  return login.body.tokens.accessToken;
}

/** Full setup: admin creates a service + staff with weekday working hours. */
async function setupSalon(adminToken: string): Promise<{ staffId: string; serviceId: string }> {
  const serviceRes = await request(app)
    .post('/api/v1/services')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Haircut', durationMinutes: 30, priceCents: 3500 });
  const serviceId = serviceRes.body.data.id;

  const stylistUser = await prisma.user.create({
    data: {
      email: 'stylist@test.local',
      password: await hashPassword('Password123'),
      name: 'Stylist',
      role: 'STAFF',
    },
  });

  const staffRes = await request(app)
    .post('/api/v1/staff')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ userId: stylistUser.id, title: 'Stylist', serviceIds: [serviceId] });
  const staffId = staffRes.body.data.id;

  await request(app)
    .put(`/api/v1/staff/${staffId}/working-hours`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      workingHours: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        dayOfWeek,
        startMinutes: 540,
        endMinutes: 1020,
      })),
    });

  return { staffId, serviceId };
}

beforeEach(async () => {
  await connectRedis();
  await cleanDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
  await redis.quit();
});

describe('Booking flow', () => {
  it('creates a service (admin only) and rejects non-admins', async () => {
    const customerToken = await registerCustomer('c1@test.local');
    const denied = await request(app)
      .post('/api/v1/services')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'X', durationMinutes: 30, priceCents: 1000 });
    expect(denied.status).toBe(403);
  });

  it('returns availability and books an appointment end-to-end', async () => {
    const adminToken = await createAdminToken();
    const { staffId, serviceId } = await setupSalon(adminToken);
    const customerToken = await registerCustomer('c2@test.local');

    const date = toDateString(nextWeekdayAt(10));
    const avail = await request(app)
      .get('/api/v1/bookings/availability')
      .query({ staffId, serviceId, date });
    expect(avail.status).toBe(200);
    expect(avail.body.data.slots.length).toBeGreaterThan(0);

    const startTime = nextWeekdayAt(10).toISOString();
    const booking = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ staffId, serviceId, startTime });
    expect(booking.status).toBe(201);
    expect(booking.body.data.status).toBe('PENDING');
    expect(booking.body.data.priceCents).toBe(3500);
  });

  it('prevents double-booking the same slot', async () => {
    const adminToken = await createAdminToken();
    const { staffId, serviceId } = await setupSalon(adminToken);
    const c1 = await registerCustomer('c3@test.local');
    const c2 = await registerCustomer('c4@test.local');
    const startTime = nextWeekdayAt(11).toISOString();

    const first = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${c1}`)
      .send({ staffId, serviceId, startTime });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${c2}`)
      .send({ staffId, serviceId, startTime });
    expect(second.status).toBe(409);
  });

  it('rejects bookings outside working hours', async () => {
    const adminToken = await createAdminToken();
    const { staffId, serviceId } = await setupSalon(adminToken);
    const customerToken = await registerCustomer('c5@test.local');
    // 04:00 UTC is before the 09:00 working-hours window.
    const startTime = nextWeekdayAt(4).toISOString();

    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ staffId, serviceId, startTime });
    expect(res.status).toBe(400);
  });

  it('lets a customer cancel their booking', async () => {
    const adminToken = await createAdminToken();
    const { staffId, serviceId } = await setupSalon(adminToken);
    const customerToken = await registerCustomer('c6@test.local');
    const startTime = nextWeekdayAt(12).toISOString();

    const booking = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ staffId, serviceId, startTime });

    const cancelled = await request(app)
      .post(`/api/v1/bookings/${booking.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
  });
});
