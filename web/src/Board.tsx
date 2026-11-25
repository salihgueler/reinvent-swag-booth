import { useEffect, useRef, useState } from "react";
import {
  PRIZES,
  STARTING_STOCK,
  type BoardState,
  type Outcome,
  type Prize,
  type ScanRecord,
} from "../../shared/booth.js";
import { SwagIcon } from "./icons.js";

const SHELF_NAME: Readonly<Record<Prize, string>> = {
  hoodie: "Hoodies",
  socks: "Socks",
  stickers: "Stickers",
};

const RECEIPT_ITEM: Readonly<Record<Outcome, string>> = {
  hoodie: "HOODIE",
  socks: "SOCKS",
  stickers: "STICKERS",
  "high-five": "HIGH FIVE",
};

const TOKEN_SIZE: Readonly<Record<Prize, number>> = { hoodie: 76, socks: 56, stickers: 30 };
const POLL_MS = 1000;

type Connection = "connecting" | "live" | "offline";

function isBoardState(value: unknown): value is BoardState {
  return (
    typeof value === "object" && value !== null && "stock" in value && "scans" in value && "totalScans" in value
  );
}

function clock(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

function useBoardState(): { state: BoardState | null; connection: Connection } {
  const [state, setState] = useState<BoardState | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      try {
        const res = await fetch("/api/state");
        const body: unknown = await res.json();
        if (!active) return;
        if (res.ok && isBoardState(body)) {
          setState(body);
          setConnection("live");
        } else {
          setConnection("offline");
        }
      } catch {
        if (active) setConnection("offline");
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return { state, connection };
}

/** Remembers which receipt lines were already on screen, so only new ones print. */
function useFreshIds(scans: ScanRecord[] | undefined): ReadonlySet<string> {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!scans) return;
    if (seen.current === null) {
      seen.current = new Set(scans.map((s) => s.id));
      return;
    }
    const known = seen.current;
    const next = new Set(scans.filter((s) => !known.has(s.id)).map((s) => s.id));
    next.forEach((id) => known.add(id));
    if (next.size > 0) setFresh(next);
  }, [scans]);

  return fresh;
}

function ShelfRow({ prize, left }: { prize: Prize; left: number }) {
  const total = STARTING_STOCK[prize];
  const gone = left === 0;
  return (
    <section className={`shelf-row shelf-${prize}${gone ? " is-gone" : ""}`} aria-label={`${SHELF_NAME[prize]}: ${left} of ${total} left`}>
      <div className="shelf-label">
        <h2>{SHELF_NAME[prize]}</h2>
        <p className="shelf-count">{gone ? "Gone" : `${left} of ${total} left`}</p>
      </div>
      <div className="shelf-tokens">
        {Array.from({ length: total }, (_, i) => (
          <SwagIcon key={i} prize={prize} taken={i >= left} size={TOKEN_SIZE[prize]} />
        ))}
      </div>
    </section>
  );
}

function Receipt({ state, connection }: { state: BoardState | null; connection: Connection }) {
  const fresh = useFreshIds(state?.scans);
  const scans = state?.scans ?? [];
  const total = state?.totalScans ?? 0;

  return (
    <aside className="printer" aria-label="Badge scan receipt">
      <div className="printer-slot" aria-hidden="true" />
      <div className="paper">
        <header className="paper-head">
          <p>AWS EMULATOR SWAG CO.</p>
          <p>BOOTH 1 · EXPO HALL</p>
        </header>
        {connection === "offline" ? (
          <p className="paper-note">
            Printer jammed. The board can't reach AWS Emulator on 127.0.0.1:9297.
          </p>
        ) : scans.length === 0 ? (
          <p className="paper-note">Waiting for the first badge. Type your name in chat.</p>
        ) : (
          <ol className="lines">
            {scans.map((scan, i) => (
              <li key={scan.id} className={fresh.has(scan.id) ? "line is-fresh" : "line"}>
                <span className="line-no">#{String(total - i).padStart(3, "0")}</span>
                <span className="line-who">{scan.attendee.toUpperCase()}</span>
                <span className="line-dots" aria-hidden="true" />
                <span className={`line-item item-${scan.outcome}`}>{RECEIPT_ITEM[scan.outcome]}</span>
                <span className="line-time">{clock(scan.scannedAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}

export function Board() {
  const { state, connection } = useBoardState();

  return (
    <div className="booth">
      <header className="booth-head">
        <h1>Swag booth</h1>
        <p className="booth-sub">Scan your badge. First come, first served.</p>
      </header>

      <main className="shelf">
        {PRIZES.map((prize) => (
          <ShelfRow key={prize} prize={prize} left={state?.stock[prize] ?? STARTING_STOCK[prize]} />
        ))}
      </main>

      <Receipt state={state} connection={connection} />

      <footer className={`pipeline pipeline-${connection}`}>
        {connection === "offline" ? (
          <span>AWS Emulator isn't answering. Check the container with docker ps.</span>
        ) : (
          <>
            <span>Badge scan</span>
            <span className="arrow" aria-hidden="true" />
            <span>EventBridge</span>
            <span className="arrow" aria-hidden="true" />
            <span>SQS</span>
            <span className="arrow" aria-hidden="true" />
            <span>Lambda</span>
            <span className="arrow" aria-hidden="true" />
            <span>DynamoDB</span>
            <span className="pipeline-where">all on AWS Emulator, on this laptop</span>
          </>
        )}
      </footer>
    </div>
  );
}
