# re:Invent swag booth on AWS Emulator

Livestream demo app. A badge scan goes through Amazon EventBridge to an Amazon SQS queue, and an AWS Lambda function picks the swag from a DynamoDB table. Everything runs on [AWS Emulator](https://github.com/aws/aws-emulator) on your laptop, with no AWS account.

```
npm run scan  ->  EventBridge rule riv-badge-scanned  ->  SQS queue riv-badge-scans  ->  Lambda riv-swag-picker  ->  DynamoDB table riv-booth
                                                                                                                    ^
                                                                                       npm run board (127.0.0.1:5199) reads it
```

Stock starts at 5 hoodies, 10 socks and 50 stickers. The Lambda takes the first prize that's left, so hoodies run out after five scans. After everything is gone, people get a high five.

## Before you start

- AWS Emulator running in Docker on port 9297, with `~/.aws/emulator/9297.env` written (see the aws-emulator skill, `references/container.md` and `references/connect.md`).
- Node.js 22 or later, the AWS CLI v2, `jq` and `zip`.

Every script checks that the credentials resolve to the emulator account `000000000000` and stops otherwise, so nothing reaches a real AWS account.

## Run it

```bash
npm install
npm run build        # type check, Lambda bundle, web board
npm run board        # keep this running, then open http://127.0.0.1:5199
npm run setup        # creates the app WITHOUT the queue policy
npm run scan -- Matt # this scan disappears: EventBridge may not send to the queue yet
npm run add-policy   # the fix
npm run scan -- Matt Salih
npm run scan         # chat mode: type a name, press Enter, Ctrl+D to stop
```

For rehearsals, `npm run setup -- --with-policy` creates the app with the policy already in place.

`npm run reset` restarts the emulator container, which clears every resource. Run `npm run setup` again after it.

## Run the same app on AWS

The app code doesn't change. Only the environment does: the cloud scripts unset the emulator settings and use your AWS profile (`default` in `us-east-1` unless you set `RIV_CLOUD_PROFILE` and `RIV_CLOUD_REGION`). They stop if the credentials point at the emulator.

```bash
npm run build
npm run cloud:setup      # same table, queue, rule and Lambda, plus an IAM role; the queue policy is included
npm run cloud:board      # board reading the table in AWS, on http://127.0.0.1:5199
npm run cloud:scan -- Matt
npm run cloud:teardown   # removes the riv-* resources and the riv-swag-picker-role role
```

This creates real resources in your account. Run `cloud:teardown` when you're done.

## Demo beats

1. **The booth app.** Run `npm run setup` on screen. Each numbered step is one AWS CLI call.
2. **The missing scan.** The first scan never reaches the board. The queue has no policy that lets EventBridge send to it, and AWS drops the delivery the same way. `npm run add-policy` fixes it, and the next scan shows up.
3. **Chat scans badges.** A host runs `npm run scan` in chat mode and types the names from chat. The board refreshes every second, and the hoodies run out after five.

## Layout

| Path | What it is |
|---|---|
| `lambda/swag-picker.ts` | The SQS-triggered function. Takes one item with a conditional update and records the scan |
| `scripts/scan.ts` | Sends badge scans to EventBridge |
| `server/board.ts` | Read-only board server, bound to 127.0.0.1 |
| `web/` | React board shown on the stream |
| `demo/*.sh` | Setup, policy fix, reset and the emulator env wrapper |
| `shared/booth.ts` | Names, prizes and stock shared by all parts |

Tested on AWS Emulator 1.0.611 (2026-11-25) with the `nodejs22.x` runtime.
