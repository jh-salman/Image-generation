import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { redis, connectRedis } from '../src/lib/redis';
import { cleanDatabase } from './helpers';

const app = createApp();

beforeEach(async () => {
  await connectRedis();
  await cleanDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
  await redis.quit();
});

describe('Auth', () => {
  it('registers a new user and returns tokens', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'new@user.test',
      password: 'Password123',
      name: 'New User',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('new@user.test');
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.tokens.accessToken).toBeTruthy();
    expect(res.body.tokens.refreshToken).toBeTruthy();
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects duplicate registration', async () => {
    const payload = { email: 'dup@user.test', password: 'Password123', name: 'Dup' };
    await request(app).post('/api/v1/auth/register').send(payload);
    const res = await request(app).post('/api/v1/auth/register').send(payload);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('rejects weak passwords with a validation error', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'weak@user.test', password: 'short', name: 'Weak' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in and returns the profile via /me', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'me@user.test', password: 'Password123', name: 'Me' });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'me@user.test', password: 'Password123' });
    expect(login.status).toBe(200);

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.tokens.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('me@user.test');
  });

  it('rejects invalid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@user.test', password: 'Password123' });
    expect(res.status).toBe(401);
  });

  it('rotates refresh tokens', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'refresh@user.test', password: 'Password123', name: 'R' });
    const { refreshToken } = reg.body.tokens;

    const refreshed = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.tokens.accessToken).toBeTruthy();

    // Old token is now revoked.
    const reused = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(reused.status).toBe(401);
  });
});
