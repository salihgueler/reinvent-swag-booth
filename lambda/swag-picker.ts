import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  PutItemCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";
import type { EventBridgeEvent, SQSBatchResponse, SQSEvent, SQSRecord } from "aws-lambda";
import {
  PRIZES,
  TABLE_NAME,
  type BadgeScanDetail,
  type Outcome,
  type Prize,
} from "../shared/booth.js";

const table = process.env.TABLE_NAME ?? TABLE_NAME;
const ddb = new DynamoDBClient({});

/** Takes one item of a prize. Returns false when that prize is gone. */
async function claim(prize: Prize): Promise<boolean> {
  try {
    await ddb.send(
      new UpdateItemCommand({
        TableName: table,
        Key: { pk: { S: `SWAG#${prize}` } },
        UpdateExpression: "SET remaining = remaining - :one",
        ConditionExpression: "remaining > :zero",
        ExpressionAttributeValues: { ":one": { N: "1" }, ":zero": { N: "0" } },
      }),
    );
    return true;
  } catch (error: unknown) {
    if (error instanceof ConditionalCheckFailedException) return false;
    throw error;
  }
}

async function pickSwag(): Promise<Outcome> {
  for (const prize of PRIZES) {
    if (await claim(prize)) return prize;
  }
  return "high-five";
}

async function handleRecord(record: SQSRecord): Promise<void> {
  const event = JSON.parse(record.body) as EventBridgeEvent<"BadgeScanned", BadgeScanDetail>;
  const attendee = event.detail.attendee.trim().slice(0, 40) || "mystery attendee";
  const outcome = await pickSwag();
  await ddb.send(
    new PutItemCommand({
      TableName: table,
      Item: {
        pk: { S: `SCAN#${event.id}` },
        attendee: { S: attendee },
        outcome: { S: outcome },
        scannedAt: { S: event.time },
      },
    }),
  );
  console.log(`SWAG ${attendee} -> ${outcome}`);
}

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: SQSBatchResponse["batchItemFailures"] = [];
  for (const record of event.Records) {
    try {
      await handleRecord(record);
    } catch (error: unknown) {
      console.error(`Failed on message ${record.messageId}`, error);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
};
