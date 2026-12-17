"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { bookingInputSchema } from "@/lib/bookings-schema";
import {
  TITLE_MAX_LENGTH,
  WORK_END,
  WORK_START,
  getOfficeBookingTime,
  validateBookableTime,
  type Booking,
  type BookingInput,
} from "@/lib/bookings";
import { BookingApiError, createBooking, deleteBooking, updateBooking } from "@/lib/bookings-api";
import type { BookingMode } from "./booking-controls";
import { Icon } from "./icon";
import {
  CONFLICT_MESSAGE,
  DEFAULT_ERROR,
  UNTITLED_BOOKING,
  dateLabel,
  formatMinutes,
  getFirstBookableMinute,
} from "./view-data";

interface BookingDialogProps {
  mode: BookingMode;
  onClose: () => void;
  onComplete: (kind: BookingMode["kind"]) => void;
  onRefresh: () => void;
}

interface ModalProps {
  heading: string;
  children: ReactNode;
  pending: boolean;
  onClose: () => void;
}

function Modal({ heading, children, pending, onClose }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;

    element.showModal();
    element.querySelector<HTMLElement>("[data-initial-focus]")?.focus();

    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="booking-dialog"
      aria-labelledby={headingId}
      aria-busy={pending}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="dialog-heading">
        <h2 id={headingId}>{heading}</h2>
        <button className="button button-icon" type="button" aria-label="Закрыть" disabled={pending} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof BookingApiError ? error.message : DEFAULT_ERROR;
}

interface EditFormProps extends Omit<BookingDialogProps, "mode"> {
  mode: Extract<BookingMode, { kind: "create" | "edit" }>;
}

function EditForm({ mode, onClose, onComplete, onRefresh }: EditFormProps) {
  const inputId = useId();
  const form = useForm<BookingInput>({
    resolver: zodResolver(bookingInputSchema),
    defaultValues: mode.kind === "create"
      ? mode.input
      : { date: mode.booking.date, start: mode.booking.start, end: mode.booking.end, title: mode.booking.title ?? "" },
  });
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = form;
  const [serverError, setServerError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const date = mode.kind === "create" ? mode.input.date : mode.booking.date;
  const now = getOfficeBookingTime();
  const minStart = formatMinutes(getFirstBookableMinute(date, now));
  const dateId = `${inputId}-date`;
  const startId = `${inputId}-start`;
  const endId = `${inputId}-end`;
  const titleId = `${inputId}-title`;
  const hoursId = `${inputId}-hours`;

  async function submit(input: BookingInput) {
    setServerError("");
    const invalidTime = validateBookableTime(input);

    if (invalidTime) {
      setError("start", { message: invalidTime }, { shouldFocus: true });
      return;
    }

    setIsSending(true);

    try {
      if (mode.kind === "create") {
        await createBooking(input);
      } else {
        await updateBooking(mode.booking.id, input);
      }

      onComplete(mode.kind);
    } catch (error) {
      if (error instanceof BookingApiError && error.status === 409) {
        setServerError(`${error.message} ${CONFLICT_MESSAGE}`);
        onRefresh();
      } else {
        setServerError(getErrorMessage(error));
        if (error instanceof BookingApiError && error.status === 404) onRefresh();
      }
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Modal heading={mode.kind === "create" ? "Новое бронирование" : "Редактирование бронирования"} pending={isSubmitting} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit(submit)}>
        <fieldset className="booking-fields" disabled={isSending}>
          <div className="form-field">
            <label htmlFor={titleId}>Название <span>(необязательно)</span></label>
            <input id={titleId} type="text" maxLength={TITLE_MAX_LENGTH} autoComplete="off" placeholder="Например, встреча команды" data-initial-focus {...register("title")} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? `${titleId}-error` : undefined} />
            {errors.title?.message && <span id={`${titleId}-error`} className="field-error">{errors.title.message}</span>}
          </div>
          <div className="form-field">
            <label htmlFor={dateId}>Дата</label>
            <input id={dateId} className="readonly-date" type="text" value={dateLabel(date)} readOnly />
          </div>
          <div className="time-fields">
            <div className="form-field">
              <label htmlFor={startId}>Начало</label>
              <input id={startId} type="time" min={minStart} max={WORK_END} required {...register("start")} aria-invalid={Boolean(errors.start)} aria-describedby={errors.start ? `${startId}-error ${hoursId}` : hoursId} />
              {errors.start?.message && <span id={`${startId}-error`} className="field-error">{errors.start.message}</span>}
            </div>
            <div className="form-field">
              <label htmlFor={endId}>Окончание</label>
              <input id={endId} type="time" min={minStart} max={WORK_END} required {...register("end")} aria-invalid={Boolean(errors.end)} aria-describedby={errors.end ? `${endId}-error ${hoursId}` : hoursId} />
              {errors.end?.message && <span id={`${endId}-error`} className="field-error">{errors.end.message}</span>}
            </div>
          </div>
          <p className="form-hint" id={hoursId}>Рабочие часы: {WORK_START}–{WORK_END}.</p>
        </fieldset>
        {serverError && <p className="error-message" role="alert"><Icon name="alert" /> {serverError}</p>}
        <div className="dialog-actions">
          <button className="button" type="button" disabled={isSubmitting} onClick={onClose}>Отмена</button>
          <button className="button button-primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Сохраняем…" : mode.kind === "create" ? "Забронировать" : "Сохранить"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface DeleteDialogProps extends Omit<BookingDialogProps, "mode"> {
  booking: Booking;
}

function DeleteDialog({ booking, onClose, onComplete, onRefresh }: DeleteDialogProps) {
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function confirm() {
    setPending(true);
    setErrorMessage("");

    try {
      await deleteBooking(booking.id);
      onComplete("delete");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      if (error instanceof BookingApiError && error.status === 404) onRefresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal heading="Удалить бронирование?" pending={pending} onClose={onClose}>
      <p className="delete-details"><strong>{booking.title || UNTITLED_BOOKING}</strong><br />{dateLabel(booking.date)}, {booking.start}–{booking.end}</p>
      {errorMessage && <p className="error-message" role="alert"><Icon name="alert" /> {errorMessage}</p>}
      <div className="dialog-actions">
        <button className="button" type="button" disabled={pending} onClick={onClose} data-initial-focus>Отмена</button>
        <button className="button button-danger" type="button" disabled={pending} onClick={confirm}>
          {pending ? "Удаляем…" : "Удалить"}
        </button>
      </div>
    </Modal>
  );
}

export function BookingDialog({ mode, onClose, onComplete, onRefresh }: BookingDialogProps) {
  if (mode.kind === "delete") {
    return <DeleteDialog booking={mode.booking} onClose={onClose} onComplete={onComplete} onRefresh={onRefresh} />;
  }

  return <EditForm mode={mode} onClose={onClose} onComplete={onComplete} onRefresh={onRefresh} />;
}
