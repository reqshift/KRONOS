export const roleLabel = { STUDENT: 'Student', PROFESSOR: 'Professor', ADMIN: 'Administrator' };
/** dayOfWeek is ISO: 1 = Monday … 7 = Sunday (index 0 unused). */
export const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayOptions = [1, 2, 3, 4, 5, 6, 7];

export function errorText(error) {
  if (!error) return '';
  if (error.code === 'TOO_MANY_ATTEMPTS') return 'Too many attempts, try again later';
  return error.message || 'Something went wrong.';
}

/** Message for one field from a VALIDATION_ERROR's details, if any. */
export function fieldError(error, field) {
  return error?.details?.find((item) => item.field === field)?.message;
}

export function normalizeStatus(status) { return String(status || '').toLowerCase(); }
