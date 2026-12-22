// Small helpers for dates, plates and CSV files.

const pad = (n) => String(n).padStart(2, '0');

export const formatTime = (d) => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—');

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const formatDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const formatShortDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const weekdayName = (d) => WEEKDAYS[d.getDay()];

// "Today 08:10", "Yesterday 18:31" or "12 Oct"
export function formatWhen(d, withTime = true) {
  if (!d) return '—';
  const today = new Date();
  if (sameDay(d, today)) return withTime ? `Today ${formatTime(d)}` : 'Today';
  if (sameDay(d, addDays(today, -1))) return withTime ? `Yesterday ${formatTime(d)}` : 'Yesterday';
  return formatShortDate(d);
}

// yyyy-mm-dd for <input type="date">
export const toInputDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromInputDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Compare plates ignoring spaces and case: "b123456" matches "B 123456".
export const normalisePlate = (p) => (p || '').replace(/\s+/g, '').toUpperCase();

// Does this vehicle match what the admin typed? One search for everywhere:
// the plate, the owner's name, the owner's e-mail, or the owner's phone number
// (3+ digits, in any format: "444", "70 123", "+961 70 123 456", "070123456").
export const vehicleMatches = (vehicle, owner, query) => {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  const plate = normalisePlate(q);
  const digits = (s) => (s || '').replace(/\D/g, '');
  // "070 123 456" and "0096170123456" are the same number as "+961 70 123 456".
  const typed = digits(q).replace(/^0+/, '');
  return (
    (plate !== '' && normalisePlate(vehicle.plateNumber).includes(plate)) ||
    owner.fullName.toLowerCase().includes(q) ||
    owner.email.toLowerCase().includes(q) ||
    (typed.length >= 3 && digits(owner.phone).includes(typed))
  );
};

// One letter, a space, then 1–6 digits, e.g. "B 123456".
export const isValidPlate = (p) => /^[A-Z] \d{1,6}$/.test((p || '').trim().toUpperCase());

export function downloadCsv(filename, header, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(escape).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// "Entry" or "Exit" for a gate event.
export const gateLabel = (gate) => (gate === 'exit' ? 'Exit' : 'Entry');
