// ============================================================
// format.js - small helpers for dates, prices and labels
// Dates use the same text formats as the backend:
//   "YYYY-MM-DD" for dates and "HH:MM" for times, in LOCAL time.
// ============================================================

export const BOOKING_DAYS_AHEAD = 14; // must match backend/helpers/time.js

export function padNumber(number) {
  return String(number).padStart(2, '0');
}

// 12 -> "€12", 12.5 -> "€12.50"
export function formatPrice(amount) {
  const number = Number(amount);
  return '€' + (Number.isInteger(number) ? number : number.toFixed(2));
}

// Date object -> "YYYY-MM-DD" in LOCAL time.
// (toISOString() would switch to UTC and can give the wrong day.)
export function toDateString(dateObject) {
  return dateObject.getFullYear() + '-' + padNumber(dateObject.getMonth() + 1) + '-' + padNumber(dateObject.getDate());
}

// "YYYY-MM-DD" -> Date at local midnight
export function parseDateString(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// "2026-11-20" -> "Friday, 20 November 2026"
export function formatDateLong(dateString) {
  return parseDateString(dateString).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// "2026-11-20" -> "Fri 20 Nov"
export function formatDateShort(dateString) {
  return parseDateString(dateString).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// The next N days as "YYYY-MM-DD"
export function nextDays(count) {
  const days = [];
  for (let offset = 0; offset < count; offset++) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    days.push(toDateString(date));
  }
  return days;
}

const CATEGORY_LABELS = { swimming: 'Swimming', basketball: 'Basketball', football: 'Football', tennis: 'Tennis' };

export function categoryLabel(category) {
  return CATEGORY_LABELS[category] || category;
}

// "0x1234567890abcdef..." -> "0x1234…cdef"
export function shortHash(value) {
  if (!value) return '';
  return value.slice(0, 6) + '…' + value.slice(-4);
}

export function hoursLabel(openHour, closeHour) {
  return padNumber(openHour) + ':00 to ' + padNumber(closeHour) + ':00';
}
