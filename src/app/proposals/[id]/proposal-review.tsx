"use client";

import { Accordion, Button, Group, SegmentedControl, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import { documentFromChoices, type SuggestionLine } from "../../suggestion";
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
  const [included, setIncluded] = useState<boolean[]>(() => hunks.map(() => true));
  const [body, setBody] = useState(after);

  function choose(index: number, include: boolean) {
    const next = included.slice();
    next[index] = include;
    setIncluded(next);
    const adopted = next.flatMap((chosen, choiceIndex) => (chosen ? [choiceIndex] : []));
    setBody(documentFromChoices(before, after, adopted));
  }

  return (
    <>
      <form action={saveReviewedArticle}>
        <Stack gap="sm">
          <input type="hidden" name="proposalId" value={proposalId} />
          {hunks.length > 0 ? (
            <Accordion defaultValue="suggestions" variant="contained">
              <Accordion.Item value="suggestions">
                <Accordion.Control>{`Suggestions (${hunks.length})`}</Accordion.Control>
                <Accordion.Panel>
                  <Stack gap="md">
                    {hunks.map((lines, index) => (
                      <Stack key={index} gap="xs">
                        <Group justify="space-between" align="center" wrap="nowrap">
                          <Text fw={600}>Suggestion {index + 1}</Text>
                          <SegmentedControl
                            w="fit-content"
                            value={included[index] ? "approve" : "reject"}
                            onChange={(value) => choose(index, value === "approve")}
                            color={included[index] ? "green" : "red"}
                            data={[
                              { label: "Reject", value: "reject" },
                              { label: "Approve", value: "approve" },
                            ]}
                          />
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
                    ))}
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
    </>
  );
}
