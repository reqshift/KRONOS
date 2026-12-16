import { AppError } from '../http.js';

/** 400 VALIDATION_ERROR with field details: [{ field, message }]. */
export const validation = (details) => new AppError(400, 'VALIDATION_ERROR', 'The provided data is invalid.', details);

/** Positive integer id from a path/body value, else 400 (never a 500 from the database). */
export function parseId(value, field = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw validation([{ field, message: `${field} must be a positive integer.` }]);
  return id;
}
