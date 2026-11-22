const WEEKDAYS = Object.freeze([
  { value: 0, label: 'Sunday', short: 'Sun' },
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' }
]);

const HOUR_OPTIONS = Object.freeze(
  Array.from({ length: 17 }, (_, index) => {
    const hour = index + 6;
    const suffix = hour < 12 ? 'am' : 'pm';
    const display = hour % 12 === 0 ? 12 : hour % 12;
    return { value: hour, label: `${display} ${suffix}` };
  })
);

const DEFAULT_AVAILABILITY = Object.freeze({ days: [0, 1, 2, 3, 4, 6], startHour: 9, endHour: 18 });

const hourLabel = (hour) => HOUR_OPTIONS.find((option) => option.value === hour)?.label || `${hour}:00`;

const normalizeAvailability = (input) => {
  if (!input || typeof input !== 'object') return null;
  const days = [...new Set((Array.isArray(input.days) ? input.days : []).map(Number))]
    .filter((day) => WEEKDAYS.some((weekday) => weekday.value === day))
    .sort((a, b) => a - b);
  const startHour = Number(input.startHour);
  const endHour = Number(input.endHour);
  const validHour = (hour) => HOUR_OPTIONS.some((option) => option.value === hour);
  if (days.length === 0 || !validHour(startHour) || !validHour(endHour) || startHour >= endHour) return null;
  return { days, startHour, endHour };
};

const describeAvailability = (availability) => {
  const value = availability && availability.days && availability.days.length ? availability : DEFAULT_AVAILABILITY;
  return {
    days: WEEKDAYS.filter((weekday) => value.days.includes(weekday.value)).map(({ value: day, label, short }) => ({ value: day, label, short })),
    startHour: value.startHour,
    endHour: value.endHour,
    hours: `${hourLabel(value.startHour)} to ${hourLabel(value.endHour)}`
  };
};

module.exports = { WEEKDAYS, HOUR_OPTIONS, DEFAULT_AVAILABILITY, normalizeAvailability, describeAvailability };
