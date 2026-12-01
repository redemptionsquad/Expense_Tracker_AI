const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Lightweight CSRF protection for browser requests.
 *
 * A cross-site HTML form can send a POST with cookies, but it cannot add a
 * custom header. Requiring X-Requested-With on state-changing requests that
 * carry an Origin header forces a CORS preflight for cross-origin callers,
 * which the API's origin allow-list rejects. Non-browser clients (curl,
 * server-to-server) do not send Origin and are unaffected.
 */
export const requireCsrfHeader = (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();
  if (!req.get('Origin')) return next();
  if (req.get('X-Requested-With') === 'XMLHttpRequest') return next();

  return res.status(403).json({
    code: 403,
    error: 'Missing required X-Requested-With header.',
  });
};
