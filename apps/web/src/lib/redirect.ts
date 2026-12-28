// Its own module so tests can mock it: the test environment doesn't allow
// `window.location` to be replaced.

/** A full page load, so no state from the ended session survives. */
export const redirectToLogin = () => {
  if (typeof window !== 'undefined') {
    window.location.href = '/login';
  }
};
