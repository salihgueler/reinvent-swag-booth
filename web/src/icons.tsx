import type { Prize } from "../../shared/booth.js";

/** Authored swag icons on one 48-unit grid with one stroke weight. */
const PATHS: Readonly<Record<Prize, string>> = {
  hoodie:
    "M17 7c3-2 11-2 14 0l8 4 6 15-6 3-3-6v20H12V23l-3 6-6-3 6-15 8-4Zm1 1c1 6 11 6 12 0M18 33h12v7H18Z",
  socks: "M17 4h13v21l8 8c3 3 2 9-2 11-3 2-7 1-9-1L16 32c-2-2-2-4-2-6V4h3Zm0 6h13",
  stickers: "M24 4 41 14v20L24 44 7 34V14L24 4Zm0 9 9 5v12l-9 5-9-5V18l9-5Z",
};

interface SwagIconProps {
  prize: Prize;
  taken: boolean;
  size: number;
}

export function SwagIcon({ prize, taken, size }: SwagIconProps) {
  return (
    <svg
      className={taken ? "token taken" : "token"}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[prize]} fillRule="evenodd" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
