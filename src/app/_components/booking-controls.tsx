"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { getOfficeBookingTime, MIN_DURATION, type Booking, type BookingInput } from "@/lib/bookings";
import { Icon } from "./icon";
import {
  SCHEDULE_HEADING_ID,
  UNTITLED_BOOKING,
  durationLabel,
  formatMinutes,
  getFirstBookableMinute,
  getOpenings,
} from "./view-data";

const BookingDialog = dynamic(() => import("./booking-dialog").then((module) => module.BookingDialog), {
  loading: () => <p className="action-status" role="status">Открываем форму…</p>,
});

export type BookingMode =
  | { kind: "create"; input: BookingInput }
  | { kind: "edit"; booking: Booking }
  | { kind: "delete"; booking: Booking };

interface BookingControlsValue {
  openNew: (trigger: HTMLButtonElement, start?: number, end?: number) => void;
  openEdit: (trigger: HTMLButtonElement, booking: Booking) => void;
  openDelete: (trigger: HTMLButtonElement, booking: Booking) => void;
}

const ControlsContext = createContext<BookingControlsValue | null>(null);

interface BookingControlsProps {
  date: string;
  bookings: readonly Booking[];
  children: ReactNode;
}

const successMessages = {
  create: "Бронирование создано.",
  edit: "Изменения сохранены.",
  delete: "Бронирование удалено.",
};

export function BookingControls({ date, bookings, children }: BookingControlsProps) {
  const router = useRouter();
  const [mode, setMode] = useState<BookingMode | null>(null);
  const [status, setStatus] = useState("");
  const opener = useRef<HTMLButtonElement | null>(null);

  function open(trigger: HTMLButtonElement, nextMode: BookingMode) {
    opener.current = trigger;
    setStatus("");
    setMode(nextMode);
  }

  function openNew(trigger: HTMLButtonElement, requestedStart?: number, requestedEnd?: number) {
    const firstMinute = getFirstBookableMinute(date, getOfficeBookingTime());
    const openings = getOpenings(bookings, firstMinute);
    const opening = requestedStart === undefined || requestedEnd === undefined
      ? openings[0]
      : openings.find(({ start, end }) => Math.min(end, requestedEnd) - Math.max(start, requestedStart) >= MIN_DURATION);

    if (!opening) {
      setStatus("Это время больше недоступно. Расписание обновляется.");
      router.refresh();
      return;
    }

    const start = Math.max(opening.start, requestedStart ?? opening.start);
    open(trigger, {
      kind: "create",
      input: { date, start: formatMinutes(start), end: formatMinutes(start + MIN_DURATION), title: "" },
    });
  }

  function close(focusHeading = false) {
    const trigger = opener.current;
    setMode(null);
    requestAnimationFrame(() => {
      if (!focusHeading && trigger?.isConnected) {
        trigger.focus();
      } else {
        document.getElementById(SCHEDULE_HEADING_ID)?.focus();
      }
    });
  }

  function complete(kind: BookingMode["kind"]) {
    close(kind === "delete");
    setStatus(successMessages[kind]);
    router.refresh();
  }

  const controls: BookingControlsValue = {
    openNew,
    openEdit: (trigger, booking) => open(trigger, { kind: "edit", booking }),
    openDelete: (trigger, booking) => open(trigger, { kind: "delete", booking }),
  };

  return (
    <ControlsContext.Provider value={controls}>
      {children}
      <p className={status ? "action-status" : "sr-only"} role="status">{status}</p>
      {mode && (
        <BookingDialog
          mode={mode}
          onClose={() => close()}
          onComplete={complete}
          onRefresh={() => router.refresh()}
        />
      )}
    </ControlsContext.Provider>
  );
}

interface NewBookingProps {
  start?: number;
  end?: number;
  disabled?: boolean;
}

export function NewBooking({ start, end, disabled }: NewBookingProps) {
  const controls = useContext(ControlsContext);

  if (start !== undefined && end !== undefined) {
    return (
      <button
        type="button"
        className="opening-button"
        onClick={(event) => controls?.openNew(event.currentTarget, start, end)}
        aria-label={`Забронировать время с ${formatMinutes(start)} до ${formatMinutes(end)}`}
      >
        <span className="opening-dot" />
        <span className="opening-details">
          <strong>{formatMinutes(start)}–{formatMinutes(end)}</strong>
          <small>{durationLabel(end - start)}</small>
        </span>
        <Icon name="plus" />
      </button>
    );
  }

  return (
    <button className="button button-primary" type="button" disabled={disabled} onClick={(event) => controls?.openNew(event.currentTarget)}>
      <Icon name="plus" /> <span>Новое бронирование</span>
    </button>
  );
}

interface BookingActionsProps {
  booking: Booking;
  editDisabled: boolean;
}

export function BookingActions({ booking, editDisabled }: BookingActionsProps) {
  const controls = useContext(ControlsContext);
  const description = booking.title || `${UNTITLED_BOOKING} ${booking.start}–${booking.end}`;

  return (
    <div className="booking-actions">
      <button className="button button-icon action-button" type="button" disabled={editDisabled} aria-label={`Редактировать: ${description}`} onClick={(event) => controls?.openEdit(event.currentTarget, booking)}>
        <Icon name="edit" />
      </button>
      <button className="button button-icon action-button delete-button" type="button" aria-label={`Удалить: ${description}`} onClick={(event) => controls?.openDelete(event.currentTarget, booking)}>
        <Icon name="trash" />
      </button>
    </div>
  );
}
