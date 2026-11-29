import pino, { type DestinationStream, type Logger } from "pino";

export function createLog(stream?: DestinationStream): Logger {
  const options = { base: undefined };
  return stream ? pino(options, stream) : pino(options);
}

const root = createLog();

export function logger(file: string): Logger {
  return root.child({ file });
}

type LogValue = string | number | boolean | null | string[];
type LogFields = Record<string, LogValue>;

export function logRejected(file: string, action: string, reason: string, fields: LogFields = {}): void {
  root.warn({ file, action, reason, ...fields }, "rejected");
}

export function logSaved(file: string, action: string, fields: LogFields = {}): void {
  root.info({ file, action, ...fields }, "saved");
}
