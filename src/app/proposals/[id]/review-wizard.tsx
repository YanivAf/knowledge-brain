"use client";

import { useState } from "react";
import type { SuggestionLine } from "../../suggestion";
import { documentFromChoices } from "../../suggestion";
import { saveReviewedArticle } from "./actions";

type Choice = "adopt" | "ignore" | null;

export function ReviewWizard({
  proposalId,
  before,
  after,
  hunks,
}: {
  proposalId: string;
  before: string;
  after: string;
  hunks: SuggestionLine[][];
}) {
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Choice[]>(() => hunks.map(() => null));
  const [draft, setDraft] = useState<string | null>(hunks.length === 0 ? before : null);
  const editing = draft !== null;

  function openDocument(nextChoices: Choice[]) {
    const adopted = nextChoices.flatMap((choice, index) => (choice === "adopt" ? [index] : []));
    setDraft(documentFromChoices(before, after, adopted));
    setStep(hunks.length);
  }

  function choose(choice: "adopt" | "ignore") {
    const nextChoices = choices.slice();
    nextChoices[step] = choice;
    setChoices(nextChoices);
    if (step + 1 >= hunks.length) {
      openDocument(nextChoices);
      return;
    }
    setStep(step + 1);
  }

  return (
    <div className="wizard">
      <ol className="steps">
        {hunks.map((_, index) => (
          <li key={index} aria-current={step === index && !editing ? "step" : undefined}>
            Suggestion {index + 1}
            {choices[index] === "adopt" ? " · Adopted" : null}
            {choices[index] === "ignore" ? " · Ignored" : null}
          </li>
        ))}
        <li aria-current={editing ? "step" : undefined}>Full document</li>
      </ol>
      {editing ? (
        <form action={saveReviewedArticle}>
          <input type="hidden" name="proposalId" value={proposalId} />
          <p>Suggestions left undecided are left out. Nothing is written until you save.</p>
          <label htmlFor="body">Article text</label>
          <textarea id="body" name="body" rows={24} value={draft} onChange={(event) => setDraft(event.target.value)} required />
          <label htmlFor="reason">Notes (optional)</label>
          <input id="reason" name="reason" />
          <button type="submit">Save article</button>
        </form>
      ) : (
        <section className="suggestion">
          <header>Suggestion {step + 1} of {hunks.length}</header>
          <div className="diff">
            {hunks[step]?.map((line, lineIndex) => (
              <div key={lineIndex} className={line.kind}>
                <span>{line.kind === "add" ? "+" : "−"}</span>
                {line.text.length > 0 ? line.text : " "}
              </div>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="secondary" onClick={() => choose("ignore")}>Ignore</button>
            <button type="button" onClick={() => choose("adopt")}>Adopt</button>
            <button type="button" className="secondary" onClick={() => openDocument(choices)}>Edit the full document</button>
          </div>
        </section>
      )}
    </div>
  );
}
