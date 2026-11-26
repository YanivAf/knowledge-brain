import assert from "node:assert/strict";
import test from "node:test";
import { parseCsv } from "./csv";

test("quoted commas stay inside one cell", () => {
  const rows = parseCsv('change_id,description\nCHG-001,"Standard plan: from 250 to 1,000"\n');
  assert.equal(rows[0]?.change_id, "CHG-001");
  assert.equal(rows[0]?.description, "Standard plan: from 250 to 1,000");
});
