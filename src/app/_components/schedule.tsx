import {
  MAX_DURATION,
  MIN_DURATION,
  WORK_END,
  WORK_START,
  toMinutes,
  type Booking,
} from "@/lib/bookings";
import { listBookings } from "@/lib/bookings.server";
import { BookingActions, BookingControls, NewBooking } from "./booking-controls";
import { Icon } from "./icon";
import { RefreshSchedule, ScheduleError } from "./schedule-error";
import {
  MINUTES_PER_HOUR,
  SCHEDULE_HEADING_ID,
  UNTITLED_BOOKING,
  WORK_END_MINUTES,
  WORK_START_MINUTES,
  durationLabel,
  formatMinutes,
  getFirstBookableMinute,
  getOpenings,
} from "./view-data";

interface ScheduleProps {
  date: string;
  now: { date: string; earliestStartMinute: number };
}

interface DayTimelineProps {
  bookings: readonly Booking[];
  firstBookableMinute: number;
}

const TIMELINE_TICK_MINUTES = 3 * MINUTES_PER_HOUR;
const DAY_DURATION = WORK_END_MINUTES - WORK_START_MINUTES;
const timeTicks = Array.from(
  { length: DAY_DURATION / TIMELINE_TICK_MINUTES + 1 },
  (_, index) => formatMinutes(WORK_START_MINUTES + index * TIMELINE_TICK_MINUTES),
);

function DayTimeline({ bookings, firstBookableMinute }: DayTimelineProps) {
  return (
    <div className="day-timeline" aria-hidden="true">
      <div className="time-ticks">
        {timeTicks.map((time) => <span key={time}>{time}</span>)}
      </div>
      <div className="time-track">
        <div
          className="time-past"
          style={{ width: `${((Math.min(firstBookableMinute, WORK_END_MINUTES) - WORK_START_MINUTES) / DAY_DURATION) * 100}%` }}
        />
        {bookings.map((booking) => {
          const start = toMinutes(booking.start);
          const end = toMinutes(booking.end);

          return (
            <div
              className={end <= firstBookableMinute ? "time-block finished" : "time-block"}
              key={booking.id}
              style={{
                left: `${((start - WORK_START_MINUTES) / DAY_DURATION) * 100}%`,
                width: `${((end - start) / DAY_DURATION) * 100}%`,
              }}
            />
          );
        })}
      </div>
      <div className="timeline-legend">
        <span><i className="legend-dot occupied" /> Занято</span>
        <span><i className="legend-dot available" /> Свободно</span>
        {firstBookableMinute > WORK_START_MINUTES && (
          <span><i className="legend-dot elapsed" /> Прошло</span>
        )}
      </div>
    </div>
  );
}

export function ScheduleFallback() {
  return (
    <section className="main-panel schedule-fallback" aria-busy="true">
      <h2>Расписание дня</h2>
      <p className="status-message" role="status">Загружаем бронирования…</p>
    </section>
  );
}

export async function Schedule({ date, now }: ScheduleProps) {
  let bookings: Booking[];

  try {
    bookings = await listBookings(date);
  } catch {
    return <ScheduleError />;
  }

  const sortedBookings = [...bookings].sort((first, second) => first.start.localeCompare(second.start));
  const firstBookableMinute = getFirstBookableMinute(date, now);
  const openings = getOpenings(sortedBookings, firstBookableMinute);
  const datesInPast = date < now.date;
  const workdayEnded = firstBookableMinute >= WORK_END_MINUTES;
  const canBook = openings.length > 0;
  const editDisabled = WORK_END_MINUTES - firstBookableMinute < MIN_DURATION;
  const unavailableMessage = datesInPast
    ? "Выбрана прошедшая дата."
    : workdayEnded
      ? "Рабочий день завершился."
      : "Свободных интервалов для бронирования нет.";

  return (
    <BookingControls key={date} date={date} bookings={sortedBookings}>
      <div className="schedule-grid">
        <section className="main-panel schedule-panel" aria-labelledby={SCHEDULE_HEADING_ID}>
          <div className="panel-heading">
            <div>
              <h2 id={SCHEDULE_HEADING_ID} tabIndex={-1}>Расписание дня</h2>
              <p className="panel-note"><Icon name="clock" /> {WORK_START}–{WORK_END}</p>
            </div>
            <NewBooking disabled={!canBook} />
          </div>
          <DayTimeline bookings={sortedBookings} firstBookableMinute={firstBookableMinute} />
          <div className="bookings-heading">
            <h3>Бронирования</h3>
            <span className="booking-count" aria-label={`Количество бронирований: ${sortedBookings.length}`}>{sortedBookings.length}</span>
            <RefreshSchedule />
          </div>
          {sortedBookings.length > 0 ? (
            <ul className="booking-list">
              {sortedBookings.map((booking) => {
                const end = toMinutes(booking.end);
                const elapsed = end <= firstBookableMinute;

                return (
                  <li className={elapsed ? "booking-row booking-row-elapsed" : "booking-row"} key={booking.id}>
                    <div className="booking-time">
                      <span>{booking.start}–{booking.end}</span>
                      <small>{durationLabel(end - toMinutes(booking.start))}</small>
                    </div>
                    <p className="booking-title">{booking.title || UNTITLED_BOOKING}</p>
                    <BookingActions booking={booking} editDisabled={editDisabled} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="empty-state">
              <span className="empty-mark"><Icon name="calendar" /></span>
              <p>На эту дату бронирований пока нет</p>
              {canBook && <span>Выберите удобное время, чтобы забронировать комнату.</span>}
            </div>
          )}
        </section>
        <aside className="schedule-aside" aria-label="Доступность и условия бронирования">
          <section className="main-panel availability-panel">
            <h2>Свободное время</h2>
            {canBook ? (
              <ul className="opening-list">
                {openings.map(({ start, end }) => (
                  <li key={start}>
                    <NewBooking start={start} end={end} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="availability-empty">{unavailableMessage}</p>
            )}
          </section>
          <section className="rules-panel">
            <span className="rules-mark"><Icon name="clock" /></span>
            <div>
              <h2>Длительность брони</h2>
              <p>От {durationLabel(MIN_DURATION)} до {durationLabel(MAX_DURATION)} в рабочее время.</p>
            </div>
          </section>
        </aside>
      </div>
    </BookingControls>
  );
}
