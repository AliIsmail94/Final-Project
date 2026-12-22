const { z } = require('zod');
const { badRequest } = require('./errors');

// Validation always happens on the server, whatever the app or dashboard already checked.
function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.') || '(body)', message: i.message }));
    throw badRequest('validation_error', 'Some fields are missing or invalid.', details);
  }
  return result.data;
}
const body = (schema) => (req, _res, next) => { try { req.body = parse(schema, req.body); next(); } catch (e) { next(e); } };
// Express 5 makes req.query a getter, so the parsed copy is defined as an own property.
const queryString = (schema) => (req, _res, next) => {
  try { Object.defineProperty(req, 'query', { value: parse(schema, req.query), writable: true, configurable: true }); next(); } catch (e) { next(e); }
};
const params = (schema) => (req, _res, next) => { try { req.params = parse(schema, req.params); next(); } catch (e) { next(e); } };

const str = (label) => z.string({ error: (i) => (i.input === undefined ? `${label} is required` : `${label} must be text`) });
const num = (label) => z.coerce.number({ error: () => `${label} must be a number` });
const id = (label = 'Id') => num(label).int(`${label} must be a whole number`).positive(`${label} must be positive`);
const text = (min, max, label = 'Value') => str(label).trim().min(min, `${label} is required`).max(max, `${label} must be at most ${max} characters`);
const bool = (label) => z.boolean({ error: (i) => (i.input === undefined ? `${label} is required` : `${label} must be true or false`) });

const email = str('Email').trim().toLowerCase().max(120, 'Email is too long').email('Email is not valid');
// "+961 70 123 456", "00961 70123456", "070 123 456" and "70123456" are the same Lebanese number:
// all are stored as +96170123456. Numbers with another country code keep it.
const normalizePhone = (raw) => {
  const s = String(raw).trim();
  let d = s.replace(/\D/g, '');
  if (s.startsWith('+') && !d.startsWith('961')) return `+${d}`;
  if (d.startsWith('00961')) d = d.slice(5);
  else if (d.startsWith('961')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return `+961${d}`;
};
const phone = str('Phone').regex(/^[+\d\s()-]{7,22}$/, 'Phone must contain only digits, spaces and an optional +')
  .transform(normalizePhone).pipe(z.string().regex(/^\+\d{8,15}$/, 'Phone must have 7-15 digits'));
const password = str('Password').min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter').regex(/[0-9]/, 'Password must contain a digit');
// Plates are stored upper case with single spaces, e.g. "B 123456".
const normalizePlate = (s) => s.trim().toUpperCase().replace(/\s+/g, ' ');
const plate = str('Plate number').transform(normalizePlate)
  .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9 -]{1,13}[A-Z0-9]$/, 'Plate number must be 3-15 letters, digits, spaces or dashes'));
const date = str('Date').regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine((s) => !Number.isNaN(Date.parse(s)), 'Not a real date');
const paging = { limit: num('Limit').int().min(1).max(200).default(50), offset: num('Offset').int().min(0).default(0) };

module.exports = { z, parse, body, queryString, params, id, text, bool, num, str, email, phone, password, plate, date, paging, normalizePlate, normalizePhone };
