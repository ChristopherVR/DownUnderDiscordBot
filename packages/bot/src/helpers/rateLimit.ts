import { rateLimit } from 'express-rate-limit';
import type { Request } from 'express';

/** Same-machine clients (the desktop app with its bundled bot, E2E runs) are
 *  not limited. Behind a reverse proxy on the same host, set TRUST_PROXY=true
 *  so `req.ip` is the real client rather than the proxy. */
function isLoopbackClient(req: Request): boolean {
  return req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1';
}

function createLimiter(limit: number) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: isLoopbackClient,
    message: { error: 'Too many requests, please try again later' },
  });
}

/** Applies to every route. High enough for the dashboard's polling and for
 *  probing a large music library, which issues one request per file. */
export const createApiLimiter = () => createLimiter(1200);

/** Stricter limit for login and token endpoints. */
export const createAuthLimiter = () => createLimiter(60);
