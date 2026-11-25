/**
 * Read-only board server for the livestream. Serves the built web board and GET /api/state,
 * which reads the swag table on the emulator. Binds to 127.0.0.1 only.
 */
import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { DynamoDBClient, ScanCommand, type AttributeValue } from "@aws-sdk/client-dynamodb";
import {
  STARTING_STOCK,
  TABLE_NAME,
  isPrize,
  type BoardState,
  type Outcome,
  type ScanRecord,
} from "../shared/booth.js";

const HOST = "127.0.0.1";
const PORT = Number(process.env.BOARD_PORT ?? "5199");
const WEB_ROOT = resolve("dist/web");
const ddb = new DynamoDBClient({});

const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

function str(item: Record<string, AttributeValue>, key: string): string {
  const value = item[key];
  return value && "S" in value && value.S !== undefined ? value.S : "";
}

function num(item: Record<string, AttributeValue>, key: string): number {
  const value = item[key];
  return value && "N" in value && value.N !== undefined ? Number(value.N) : 0;
}

async function readState(): Promise<BoardState> {
  const stock = { ...STARTING_STOCK };
  const scans: ScanRecord[] = [];
  let startKey: Record<string, AttributeValue> | undefined;
  do {
    const page = await ddb.send(new ScanCommand({ TableName: TABLE_NAME, ExclusiveStartKey: startKey }));
    for (const item of page.Items ?? []) {
      const pk = str(item, "pk");
      if (pk.startsWith("SWAG#")) {
        const prize = pk.slice(5);
        if (isPrize(prize)) stock[prize] = num(item, "remaining");
      } else if (pk.startsWith("SCAN#")) {
        const outcome = str(item, "outcome");
        scans.push({
          id: pk.slice(5),
          attendee: str(item, "attendee"),
          outcome: (isPrize(outcome) ? outcome : "high-five") satisfies Outcome,
          scannedAt: str(item, "scannedAt"),
        });
      }
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  scans.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt) || b.id.localeCompare(a.id));
  return { stock, scans: scans.slice(0, 9), totalScans: scans.length };
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer): void {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

async function serveStatic(pathname: string, res: ServerResponse): Promise<void> {
  const relative = normalize(pathname === "/" ? "/index.html" : pathname).replace(/^([/\\])+/, "");
  const file = join(WEB_ROOT, relative);
  if (!file.startsWith(WEB_ROOT + sep)) return send(res, 404, "text/plain", "not found");
  try {
    send(res, 200, TYPES[extname(file)] ?? "application/octet-stream", await readFile(file));
  } catch {
    send(res, 404, "text/plain", "not found (run npm run build first)");
  }
}

const server = createServer((req, res) => {
  if (req.method !== "GET") return send(res, 405, "text/plain", "method not allowed");
  const { pathname } = new URL(req.url ?? "/", `http://${HOST}`);
  if (pathname === "/api/state") {
    readState()
      .then((state) => send(res, 200, "application/json", JSON.stringify(state)))
      .catch((error: unknown) => {
        console.error(error);
        send(res, 502, "application/json", JSON.stringify({ error: "emulator not reachable" }));
      });
    return;
  }
  void serveStatic(pathname, res);
});

server.listen(PORT, HOST, () => console.log(`Board on http://${HOST}:${PORT}`));
