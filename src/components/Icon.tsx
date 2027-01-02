// Small line icons drawn inline: no icon font or extra download, which matters on slow rural connections.
// Icons are decorative (aria-hidden); the text next to them carries the meaning.

const paths = {
  home: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  sprout: "M12 21v-9M12 12C12 7 8 4 3 4c0 5 4 8 9 8zM12 14c0-5 4-8 9-8 0 5-4 8-9 8",
  store: "M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6",
  cart: "M3 4h2l2.5 11h11L21 7H7M9 20a1 1 0 100-2 1 1 0 000 2zM18 20a1 1 0 100-2 1 1 0 000 2z",
  basket: "M4 10h16l-1.5 10h-13L4 10zM8 10l4-6 4 6M9 14v3M15 14v3",
  book: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13",
  market: "M4 11v9h16v-9M3 10l1.5-6h15L21 10M3 10a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0M10 20v-5h4v5",
  truck: "M2 6h11v10H2zM13 10h4l4 3v3h-8M6 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z",
  idCard: "M3 5h18v14H3zM7 10a2 2 0 104 0 2 2 0 00-4 0zM6 16c.5-2 2-3 3-3s2.5 1 3 3M14 9h4M14 13h4",
  check: "M5 12l5 5L20 7",
  verified: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM8.5 12l2.5 2.5 5-5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  chat: "M4 5h16v11H9l-5 4V5z",
  bug: "M9 7a3 3 0 016 0M8 9h8v5a4 4 0 01-8 0V9zM4 10l4 1M20 10l-4 1M4 16l4-1M20 16l-4-1M12 9v9",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  barn: "M3 10l9-6 9 6v10H3V10zM9 20v-6h6v6M9 14l6 6M15 14l-6 6",
  users: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 15c2.5.5 4 2.3 4 5",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  bellRing: "M6 16V11a6 6 0 0112 0v5l2 2H4l2-2zM10 20a2 2 0 004 0M3 7c1-2 2-3 3-4M21 7c-1-2-2-3-3-4",
  clipboard: "M8 4h8v3H8zM6 5H5v16h14V5h-1M9 12h6M9 16h4",
  wallet: "M3 7h16v13H3zM3 7l12-3v3M16 13h2",
  scale: "M12 4v16M6 20h12M5 8h14M5 8l-3 6a3 3 0 006 0L5 8zM19 8l-3 6a3 3 0 006 0l-3-6",
  mail: "M3 6h18v12H3zM3 6l9 7 9-7",
  bell: "M6 16V11a6 6 0 0112 0v5l2 2H4l2-2zM10 20a2 2 0 004 0",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  info: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01",
  alert: "M12 3l10 18H2L12 3zM12 10v4M12 17h.01",
  error: "M12 21a9 9 0 100-18 9 9 0 000 18zM9 9l6 6M15 9l-6 6",
  success: "M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6",
  phone: "M8 3h8v18H8zM11 18h2",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  inbox: "M3 13l3-8h12l3 8v6H3v-6zM3 13h5l1 2h6l1-2h5",
  wifiOff: "M2 8c3-3 7-4 10-4 1.5 0 3 .2 4.5.7M22 8a15 15 0 00-3-2.2M5 12a10 10 0 0110-2.5M19 12a10 10 0 00-1.5-1.2M9 16a4 4 0 016 0M12 20h.01M3 3l18 18",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}
