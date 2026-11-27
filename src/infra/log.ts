import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import pino, { type DestinationStream } from "pino";

const here = fileURLToPath(import.meta.url);

function caller(): { file: string; function: string } {
  const lines = new Error().stack?.split("\n") ?? [];
  for (const line of lines) {
    const at = line.match(/^\s*at (?:async )?(.+)$/);
    if (!at) {
      continue;
    }
    const named = at[1].match(/^(.*) \((.*)\)$/);
    const name = named?.[1] ?? "";
    const location = named?.[2] ?? at[1];
    const position = location.match(/^(.*):\d+:\d+$/);
    if (!position) {
      continue;
    }
    const token = position[1];
    const file = token.startsWith("file://") ? fileURLToPath(token) : token.startsWith("/") ? token : undefined;
    if (!file || file === here || file.includes("/node_modules/") || file.includes("node:")) {
      continue;
    }
    const fn = name.split(".").filter((part) => part.length > 0).pop() ?? "";
    return {
      file: relative(process.cwd(), file) || file,
      function: fn.length > 0 ? fn : "<anonymous>",
    };
  }
  return { file: "unknown", function: "unknown" };
}

export function createLog(stream?: DestinationStream) {
  const options = { base: undefined, mixin: () => caller() };
  return stream ? pino(options, stream) : pino(options);
}

export const log = createLog();

type LogValue = string | number | boolean | null | string[];
type LogFields = Record<string, LogValue>;

export function logRejected(action: string, reason: string, fields: LogFields = {}): void {
  log.warn({ action, reason, ...fields }, "rejected");
}

export function logSaved(action: string, fields: LogFields = {}): void {
  log.info({ action, ...fields }, "saved");
}
