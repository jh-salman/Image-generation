import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rateLimit';
import { loginSchema, refreshSchema, registerSchema } from './auth.schema';
import {
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
} from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validate({ body: registerSchema }), registerHandler);
authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), loginHandler);
authRouter.post('/refresh', validate({ body: refreshSchema }), refreshHandler);
authRouter.post('/logout', validate({ body: refreshSchema }), logoutHandler);
authRouter.get('/me', authenticate, meHandler);
