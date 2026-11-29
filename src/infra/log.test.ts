import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";
import { createLog } from "./log";

test("a log records the file the caller named", () => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk));
      done();
    },
  });
  const log = createLog(stream).child({ file: "src/infra/log.test.ts" });
  log.info({ action: "save-article" }, "saved");
  const saved = JSON.parse(lines[0]) as { file: string; function?: string; action: string };
  assert.equal(saved.file, "src/infra/log.test.ts");
  assert.equal(saved.function, undefined);
  assert.equal(saved.action, "save-article");
});
