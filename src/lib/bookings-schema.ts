import { z } from "zod";
import {
  EARLIEST_DATE,
  LATEST_DATE,
  MAX_DURATION,
  MIN_DURATION,
  TITLE_MAX_LENGTH,
  WORK_END,
  WORK_START,
  toMinutes,
} from "./bookings";

export const dateSchema = z
  .iso.date("Укажите дату в формате ГГГГ-ММ-ДД.")
  .refine((date) => date >= EARLIEST_DATE && date <= LATEST_DATE, {
    message: "Укажите существующую дату.",
  });

const timeSchema = z.iso.time({
  precision: -1,
  error: "Укажите время в формате ЧЧ:ММ.",
});

const bookingFieldsSchema = z.object({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  title: z
    .string({ error: "Укажите название текстом." })
    .trim()
    .max(TITLE_MAX_LENGTH, `Название должно содержать до ${TITLE_MAX_LENGTH} символов.`)
    .optional(),
});

const workHoursMessage = `Выберите время с ${WORK_START} до ${WORK_END}.`;

export const bookingInputSchema = bookingFieldsSchema.superRefine((input, context) => {
  const { start, end } = input;
  const startInWorkHours = start >= WORK_START && start <= WORK_END;
  const endInWorkHours = end >= WORK_START && end <= WORK_END;

  if (!startInWorkHours) {
    context.addIssue({ code: "custom", path: ["start"], message: workHoursMessage });
  }
  if (!endInWorkHours) {
    context.addIssue({ code: "custom", path: ["end"], message: workHoursMessage });
  }
  if (!startInWorkHours || !endInWorkHours) {
    return;
  }

  const duration = toMinutes(end) - toMinutes(start);

  if (duration <= 0) {
    context.addIssue({
      code: "custom",
      path: ["end"],
      message: "Окончание должно быть позже начала.",
    });
  } else if (duration < MIN_DURATION) {
    context.addIssue({
      code: "custom",
      path: ["end"],
      message: `Минимальная длительность — ${MIN_DURATION} минут.`,
    });
  } else if (duration > MAX_DURATION) {
    context.addIssue({
      code: "custom",
      path: ["end"],
      message: `Максимальная длительность — ${MAX_DURATION} минут.`,
    });
  }
});

export const bookingPatchSchema = bookingFieldsSchema.partial();
export const bookingSchema = bookingFieldsSchema.extend({ id: z.string().min(1) });
