import Form from "next/form";

interface DatePickerProps {
  date: string;
}

export function DatePicker({ date }: DatePickerProps) {
  return (
    <Form className="date-picker" action="/" scroll={false}>
      <label className="sr-only" htmlFor="booking-date">Дата расписания</label>
      <input
        key={date}
        type="date"
        id="booking-date"
        name="date"
        className="date-input"
        defaultValue={date}
        required
      />
      <button className="button date-submit" type="submit">Перейти</button>
    </Form>
  );
}
