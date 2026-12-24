export function readDarkPreference() {
  try {
    return localStorage.getItem('rp-dark') === '1';
  } catch {
    // Optional persistence must not prevent the application from starting.
    return false;
  }
}

export function saveDarkPreference(dark) {
  try {
    localStorage.setItem('rp-dark', dark ? '1' : '0');
  } catch {
    // React state keeps the preference for this session if storage is blocked
    // or full. Persist it again on the next change if storage becomes available.
  }
}
