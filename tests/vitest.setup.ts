import { config } from 'dotenv';

// Load test env (override real .env) before any src module reads process.env.
config({ path: '.env.test', override: true });
