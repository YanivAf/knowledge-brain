import assert from "node:assert/strict";
import test from "node:test";
import { proposalPrompt, readPlan } from "./plan";
import { learningText } from "./learning";
import type { ProductChange, RetrievedSection } from "../../infra/store/article-store.types";
import { ChangeSource, DraftStatus } from "../terms";

const change: ProductChange = {
  id: "CHG-9",
  source: ChangeSource.Manual,
  title: "Guests can comment",
  changeType: "update",
  plansAffected: "Pro",
  description: "Guests can now comment on boards on the Pro plan.",
  publishedAt: null,
  status: DraftStatus.Proposing,
  username: null,
  retryUsername: null,
};

test("a proposal sees the change type and the learning text", () => {
  const learning = learningText(
    [{ changeType: "deprecation", action: "archive", kept: 0, rejected: 4 }],
    [],
    "",
  );
  const prompt = proposalPrompt(change, [], [], learning);
  assert.match(prompt.user, /Change type: Update/);
  assert.match(prompt.user, /do not propose archive/);
  assert.doesNotMatch(prompt.system, /partial deprecation/);
  assert.match(prompt.system, /If none of the articles below need a change, return one new proposal/);
  assert.doesNotMatch(prompt.system, /does not describe a real change/);
});

test("an update must name an article that was retrieved", () => {
  const sections: RetrievedSection[] = [];
  void sections;
  const planned = readPlan(JSON.stringify({
    proposals: [
      { action: "update", articleId: "kb-999", title: "Missing", why: "because CHG-9", body: "Next text." },
      { action: "update", articleId: "kb-008", title: "Guests", why: "CHG-9 lets guests comment.", body: "Guests can comment." },
    ],
  }), new Set(["kb-008"]));
  assert.equal(planned.length, 1);
  assert.equal(planned[0]?.articleId, "kb-008");
});
