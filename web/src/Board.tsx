import { useEffect, useState } from "react";
import { PRIZES, STARTING_STOCK, type BoardState, type Outcome } from "../../shared/booth.js";

const LABELS: Readonly<Record<Outcome, string>> = {
  hoodie: "Hoodie",
  socks: "Socks",
  stickers: "Stickers",
  "high-five": "High five",
};

const POLL_MS = 1000;

type Status = "connecting" | "live" | "offline";

function isBoardState(value: unknown): value is BoardState {
  return typeof value === "object" && value !== null && "stock" in value && "scans" in value;
}

export function Board() {
  const [state, setState] = useState<BoardState | null>(null);
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      try {
        const res = await fetch("/api/state");
        const body: unknown = await res.json();
        if (!active) return;
        if (res.ok && isBoardState(body)) {
          setState(body);
          setStatus("live");
        } else {
          setStatus("offline");
        }
      } catch {
        if (active) setStatus("offline");
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <main className="board">
      <header>
        <p className="eyebrow">re:Invent expo hall</p>
        <h1>AWS Emulator swag booth</h1>
        <p className={`status status-${status}`}>
          {status === "live" ? "Running on AWS Emulator" : status === "offline" ? "Emulator not reachable" : "Connecting"}
        </p>
      </header>

      <section className="stock" aria-label="Swag left">
        {PRIZES.map((prize) => {
          const left = state?.stock[prize] ?? STARTING_STOCK[prize];
          const pct = Math.max(0, Math.min(100, (left / STARTING_STOCK[prize]) * 100));
          return (
            <article key={prize} className={left === 0 ? "card gone" : "card"}>
              <h2>{LABELS[prize]}</h2>
              <p className="count">{left}</p>
              <div className="bar" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className="sub">{left === 0 ? "Gone" : `of ${STARTING_STOCK[prize]} left`}</p>
            </article>
          );
        })}
      </section>

      <section className="feed" aria-label="Latest badge scans">
        <h2>Latest scans</h2>
        {state && state.scans.length > 0 ? (
          <ol>
            {state.scans.map((scan) => (
              <li key={scan.id}>
                <span className="who">{scan.attendee}</span>
                <span className={`prize prize-${scan.outcome}`}>{LABELS[scan.outcome]}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">No scans yet. Type your name in chat.</p>
        )}
      </section>
    </main>
  );
}
