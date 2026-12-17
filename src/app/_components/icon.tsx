const iconPaths = {
  room: "M3 5h18v14H3z M3 15h18 M9 19v2m6-2v2M10 9h4",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 11h18",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2",
  edit: "m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z",
  trash: "M3 6h18M9 6V3h6v3m4 0-1 14H6L5 6m5 4v6m4-6v6",
  close: "m6 6 12 12M18 6 6 18",
  alert: "M12 9v4m0 4h.01M10 4 2 18a1 1 0 0 0 .9 1.5h18.2A1 1 0 0 0 22 18L14 4a2.3 2.3 0 0 0-4 0Z",
};

interface IconProps {
  name: keyof typeof iconPaths;
}

export function Icon({ name }: IconProps) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}
