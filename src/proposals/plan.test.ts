import assert from "node:assert/strict";
import test from "node:test";
import { proposalPrompt, readPlan } from "./plan";
import type { ProductChange, RetrievedSection } from "../store/article-store";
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
};

test("past review decisions are visible to the next proposal", () => {
  const prompt = proposalPrompt(change, [], [], [{
    outcome: "reject",
    reason: "A partial deprecation must be an update",
    proposedBody: "",
    keptBody: null,
  }]);
  assert.match(prompt.user, /must be an update/);
  assert.match(prompt.system, /propose an update, not an archive/);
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
