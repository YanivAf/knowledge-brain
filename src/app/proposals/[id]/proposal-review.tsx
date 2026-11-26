"use client";

import { Accordion, Button, Group, Stack, Text, Textarea, TextInput, Tooltip } from "@mantine/core";
import { useState } from "react";
import { adoptDisabledReason, adoptSuggestion, type SuggestionLine } from "../../suggestion";
import { saveReviewedArticle } from "./actions";

export function ProposalReview({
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
  const [body, setBody] = useState(before);
  const [adopted, setAdopted] = useState<boolean[]>(() => hunks.map(() => false));

  function adopt(index: number) {
    const next = adoptSuggestion(body, before, after, index);
    if (next === body) {
      return;
    }
    setAdopted((current) => current.map((used, usedIndex) => used || usedIndex === index));
    setBody(next);
  }

  return (
    <form action={saveReviewedArticle}>
      <Stack gap="sm">
        <input type="hidden" name="proposalId" value={proposalId} />
        {hunks.length > 0 ? (
          <Accordion defaultValue="suggestions" variant="contained">
            <Accordion.Item value="suggestions">
              <Accordion.Control>{`Suggestions (${hunks.length})`}</Accordion.Control>
              <Accordion.Panel>
                <Stack gap="md">
                  {hunks.map((lines, index) => {
                    const reason = adoptDisabledReason(body, before, after, index, adopted[index]);
                    return (
                      <Stack key={index} gap="xs">
                        <Group justify="space-between" align="center" wrap="nowrap">
                          <Text fw={600}>Suggestion {index + 1}</Text>
                          <Tooltip label={reason ?? ""} disabled={reason === null}>
                            <span>
                              <Button type="button" disabled={reason !== null} onClick={() => adopt(index)}>
                                Adopt
                              </Button>
                            </span>
                          </Tooltip>
                        </Group>
                        <div className="diff">
                          {lines.map((line, lineIndex) => (
                            <div key={lineIndex} className={line.kind}>
                              <span>{line.kind === "add" ? "+" : "−"}</span>
                              {line.text.length > 0 ? line.text : " "}
                            </div>
                          ))}
                        </div>
                      </Stack>
                    );
                  })}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        ) : null}
        <Textarea
          id="body"
          name="body"
          label="Article text"
          value={body}
          onChange={(event) => setBody(event.currentTarget.value)}
          autosize
          minRows={8}
          required
        />
        <TextInput id="edit-reason" name="reason" label="Reviewer notes (optional)" />
        <Button type="submit">Save edits</Button>
      </Stack>
    </form>
  );
}
