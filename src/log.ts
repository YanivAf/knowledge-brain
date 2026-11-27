import pino from "pino";

export const log = pino({ base: undefined });

type LogValue = string | number | boolean | null | string[];
type LogFields = Record<string, LogValue>;

export function logRejected(action: string, reason: string, fields: LogFields = {}): void {
  log.warn({ action, reason, ...fields }, "rejected");
}

export function logSaved(action: string, fields: LogFields = {}): void {
  log.info({ action, ...fields }, "saved");
}
