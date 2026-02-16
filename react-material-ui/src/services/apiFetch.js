/**
 * Wrapper around fetch() that automatically includes credentials (cookies)
 * and the Django CSRF token for cross-origin session-authenticated requests.
 */

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop().split(';').shift();
  return null;
}

export default function apiFetch(url, options = {}) {
  const csrfToken = getCookie('csrftoken');
  const headers = { ...(options.headers || {}) };

  // Add CSRF token for unsafe methods
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfToken) {
    headers['X-CSRFToken'] = csrfToken;
  }

  return fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
}
