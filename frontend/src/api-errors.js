// FastAPI uses a string for HTTP errors and a list of issues for validation.
// Extract only messages: validation metadata can echo submitted input.
export function apiErrorMessage(detail, fallback = 'Request failed') {
  if (typeof detail === 'string' && detail.trim()) return detail.trim();
  if (Array.isArray(detail)) {
    const messages = detail
      .map(issue => typeof issue?.msg === 'string' ? issue.msg.trim() : '')
      .filter(Boolean);
    if (messages.length) return messages.join('; ');
  }
  return fallback;
}
