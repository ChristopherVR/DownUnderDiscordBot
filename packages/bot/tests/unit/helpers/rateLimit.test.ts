import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createAuthLimiter } from '../../../src/helpers/rateLimit';

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(createAuthLimiter());
  app.get('/', (_req, res) => res.json({ ok: true }));
  return app;
}

async function hit(app: express.Express, times: number, ip?: string) {
  let status = 0;
  for (let i = 0; i < times; i++) {
    const req = request(app).get('/');
    status = (await (ip ? req.set('X-Forwarded-For', ip) : req)).status;
  }
  return status;
}

describe('rate limiting', () => {
  it('limits each remote client separately', async () => {
    const app = createApp();
    expect(await hit(app, 60, '203.0.113.1')).toBe(200);
    expect(await hit(app, 1, '203.0.113.1')).toBe(429);
    expect(await hit(app, 1, '203.0.113.2')).toBe(200);
  });

  it('does not limit clients on the same machine', async () => {
    expect(await hit(createApp(), 61)).toBe(200);
  });
});
