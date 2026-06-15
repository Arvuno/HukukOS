/**
 * CSRF helper. The API expects the `hukukos_csrf` cookie value to be
 * echoed in the `x-csrf` header on every mutating request. The web
 * client does not need to read the cookie directly; the auth context
 * exposes the same value (`csrfToken`) on login.
 */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function withCsrf(init: RequestInit, csrfToken: string | null): RequestInit {
  if (!csrfToken) return init;
  if (!init.method || !MUTATING.has(init.method.toUpperCase())) return init;
  return {
    ...init,
    headers: {
      ...(init.headers as Record<string, string> | undefined),
      'x-csrf': csrfToken,
    },
  };
}
