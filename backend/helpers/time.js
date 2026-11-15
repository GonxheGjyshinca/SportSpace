// ------------------------------------------------------------
// Date and time helpers
// ------------------------------------------------------------
// The whole app stores dates as text in the format "YYYY-MM-DD"
// and times as text in the format "HH:MM" (24-hour clock).
// Text in these formats can be compared alphabetically, which is
// the same as comparing them in time order. That keeps the MongoDB queries and
// JavaScript simple.
//
// All times use the server's local time zone (the time zone of the
// computer running the server, or the TZ setting in backend/.env).

// How many days ahead (including today) users can book.
const BOOKING_DAYS_AHEAD = 14;

// Adds a leading zero: 7 -> "07"
function pad(number) {
  return String(number).padStart(2, '0');
}

// Turns a JavaScript Date into "YYYY-MM-DD" using LOCAL time.
// (We avoid toISOString() because it converts to UTC and can
// return the wrong day late in the evening.)
function formatDate(dateObject) {
  return dateObject.getFullYear() + '-' + pad(dateObject.getMonth() + 1) + '-' + pad(dateObject.getDate());
}

// Today's date as "YYYY-MM-DD"
function todayString() {
  return formatDate(new Date());
}

// The current moment as "YYYY-MM-DD HH:MM"
function nowString() {
  const now = new Date();
  return formatDate(now) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
}

// Returns the date that is `days` days after today, as "YYYY-MM-DD"
function addDaysToToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

// Checks that a value looks like "YYYY-MM-DD" and is a real calendar date
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

// Is the date between today and the last bookable day?
function isDateInBookingWindow(dateString) {
  const lastDay = addDaysToToday(BOOKING_DAYS_AHEAD - 1);
  return dateString >= todayString() && dateString <= lastDay;
}

// 9 -> "09:00"
function hourToTime(hour) {
  return pad(hour) + ':00';
}

// Builds the list of one-hour slots between opening and closing hour.
// Example: buildHourlySlots(8, 11) ->
//   [{start_time: "08:00", end_time: "09:00"}, {"09:00"-"10:00"}, {"10:00"-"11:00"}]
function buildHourlySlots(openHour, closeHour) {
  const slots = [];
  for (let hour = openHour; hour < closeHour; hour++) {
    slots.push({ start_time: hourToTime(hour), end_time: hourToTime(hour + 1) });
  }
  return slots;
}

// A slot is "past" once its start time has been reached.
function isPastSlot(dateString, startTime) {
  return dateString + ' ' + startTime <= nowString();
}

module.exports = {
  BOOKING_DAYS_AHEAD,
  formatDate,
  todayString,
  nowString,
  addDaysToToday,
  isValidDateString,
  isDateInBookingWindow,
  hourToTime,
  buildHourlySlots,
  isPastSlot
};
