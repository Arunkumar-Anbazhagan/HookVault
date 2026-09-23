import * as dotenv from 'dotenv';
dotenv.config();

export const config = {
  PORT: parseInt(process.env.PORT || '8080', 10),
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://hookvault:hookvault_dev@localhost:5432/hookvault',
  JWT_SECRET: process.env.JWT_SECRET || 'change-me',
  DASHBOARD_URL: process.env.DASHBOARD_URL || 'http://localhost:3000',
  MAX_BODY_SIZE: 5 * 1024 * 1024, // 5MB
  RATE_LIMIT_MAX: 100,
  RATE_LIMIT_WINDOW_MS: 1000
};
