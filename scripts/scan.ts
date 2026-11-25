/**
 * Sends badge scans to EventBridge on the emulator.
 *   npm run scan -- Matt Salih     one scan per name
 *   npm run scan                   chat mode: type a name, press Enter, repeat (Ctrl+D to stop)
 */
import { createInterface } from "node:readline/promises";
import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import { EVENT_DETAIL_TYPE, EVENT_SOURCE, type BadgeScanDetail } from "../shared/booth.js";

const events = new EventBridgeClient({});

async function scan(attendee: string): Promise<void> {
  const detail: BadgeScanDetail = { attendee, booth: "aws-emulator" };
  const result = await events.send(
    new PutEventsCommand({
      Entries: [
        { Source: EVENT_SOURCE, DetailType: EVENT_DETAIL_TYPE, Detail: JSON.stringify(detail) },
      ],
    }),
  );
  const failed = result.FailedEntryCount ?? 0;
  console.log(failed === 0 ? `scanned ${attendee}` : `EventBridge rejected the scan for ${attendee}`);
}

async function main(): Promise<void> {
  const names = process.argv.slice(2).map((n) => n.trim()).filter((n) => n.length > 0);
  if (names.length > 0) {
    for (const name of names) await scan(name);
    return;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log("Chat mode: type a name and press Enter. Ctrl+D stops.");
  for await (const line of rl) {
    const name = line.trim();
    if (name.length > 0) await scan(name);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
