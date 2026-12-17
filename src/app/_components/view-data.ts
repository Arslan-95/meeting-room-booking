import {
  MIN_DURATION,
  WORK_END,
  WORK_START,
  toMinutes,
  type Booking,
} from "@/lib/bookings";

export const UNTITLED_BOOKING = "Бронирование";
export const SCHEDULE_HEADING_ID = "schedule-heading";
export const DEFAULT_ERROR = "Возникла ошибка. Попробуйте ещё раз.";
export const CONFLICT_MESSAGE = "Расписание обновляется. Введённые данные сохранены в форме.";

export const WORK_START_MINUTES = toMinutes(WORK_START);
export const WORK_END_MINUTES = toMinutes(WORK_END);
export const MINUTES_PER_HOUR = 60;

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const weekdayFormatter = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  timeZone: "UTC",
});

export function dateUrl(date: string): string {
  return `/?date=${encodeURIComponent(date)}`;
}

export function dateLabel(date: string): string {
  return dateFormatter.format(new Date(`${date}T12:00:00Z`));
}

export function weekdayLabel(date: string): string {
  return weekdayFormatter.format(new Date(`${date}T12:00:00Z`));
}

export function formatMinutes(minutes: number): string {
  const hours = String(Math.floor(minutes / MINUTES_PER_HOUR)).padStart(2, "0");
  const remainder = String(minutes % MINUTES_PER_HOUR).padStart(2, "0");
  return `${hours}:${remainder}`;
}

export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const remainder = minutes % MINUTES_PER_HOUR;

  if (hours === 0) return `${remainder} мин`;
  if (remainder === 0) return `${hours} ч`;
  return `${hours} ч ${remainder} мин`;
}

interface Opening {
  start: number;
  end: number;
}

export function getOpenings(
  bookings: readonly Booking[],
  firstBookableMinute: number,
): Opening[] {
  const openings: Opening[] = [];
  let cursor = firstBookableMinute;

  for (const booking of bookings) {
    const start = toMinutes(booking.start);

    if (start - cursor >= MIN_DURATION) {
      openings.push({ start: cursor, end: start });
    }

    cursor = Math.max(cursor, toMinutes(booking.end));
  }

  if (WORK_END_MINUTES - cursor >= MIN_DURATION) {
    openings.push({ start: cursor, end: WORK_END_MINUTES });
  }

  return openings;
}

export function getFirstBookableMinute(
  date: string,
  now: { date: string; earliestStartMinute: number },
): number {
  if (date < now.date) return WORK_END_MINUTES;
  if (date > now.date) return WORK_START_MINUTES;
  return Math.min(WORK_END_MINUTES, Math.max(WORK_START_MINUTES, now.earliestStartMinute));
}
