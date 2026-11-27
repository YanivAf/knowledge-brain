import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";
import { createLog } from "./log";

test("a log names the file and function that reported it", () => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk));
      done();
    },
  });
  const logger = createLog(stream);
  function recordSaved() {
    logger.info({ action: "save-article" }, "saved");
  }
  recordSaved();
  const saved = JSON.parse(lines[0]) as { file: string; function: string; action: string };
  assert.equal(saved.function, "recordSaved");
  assert.match(saved.file, /src\/infra\/log\.test\.ts$/);
  assert.equal(saved.action, "save-article");
});
