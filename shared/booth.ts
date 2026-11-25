/** Names and shapes shared by the Lambda, the scan sender, the board server and the web board. */

export const TABLE_NAME = "riv-booth";
export const EVENT_SOURCE = "riv.booth";
export const EVENT_DETAIL_TYPE = "BadgeScanned";

/** Prizes in the order the Lambda tries them. */
export const PRIZES = ["hoodie", "socks", "stickers"] as const;
export type Prize = (typeof PRIZES)[number];
export type Outcome = Prize | "high-five";

/** Starting stock, seeded by demo/setup.sh. Hoodies run out first on purpose. */
export const STARTING_STOCK: Readonly<Record<Prize, number>> = {
  hoodie: 5,
  socks: 10,
  stickers: 50,
};

export interface BadgeScanDetail {
  attendee: string;
  booth: string;
}

export interface ScanRecord {
  id: string;
  attendee: string;
  outcome: Outcome;
  scannedAt: string;
}

export interface BoardState {
  stock: Record<Prize, number>;
  /** Newest first, at most a screenful. */
  scans: ScanRecord[];
  /** Every scan recorded so far, used for receipt numbers. */
  totalScans: number;
}

export function isPrize(value: string): value is Prize {
  return (PRIZES as readonly string[]).includes(value);
}
