"use client";

import { Accordion, Button, Group, Stack, Text, Textarea, TextInput, Tooltip } from "@mantine/core";
import { SubmitButton } from "../../../../components/submit-button";
import { useState } from "react";
import { FreshForm } from "../../../../components/fresh-form";
import { readProposalRevision } from "../../../../lib/reads";
import { staleTime } from "../../../../lib/stale-time.constants";
import { adoptDisabledReason, adoptSuggestion, type SuggestionLine } from "../../../../business/articles/suggestion";
import { DiffView } from "../../../../components/diff-view";
import { reviewProposal } from "./actions";

export function ProposalReview({
  proposalId,
  revision,
  title,
  before,
  after,
  hunks,
}: {
  proposalId: string;
  revision: string;
  title: string;
  before: string;
  after: string;
  hunks: SuggestionLine[][];
}) {
  const [articleTitle, setArticleTitle] = useState(title);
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
    <FreshForm
      action={reviewProposal}
      queryKey={["proposal", proposalId]}
      staleTime={staleTime.proposal}
      read={readProposalRevision}
      readArg={proposalId}
      initialData={{ revision }}
      field="revision"
      conflictHref={`/proposals/${proposalId}?error=conflict`}
    >
      <Stack gap="sm">
        <input type="hidden" name="proposalId" value={proposalId} />
        <input type="hidden" name="revision" value={revision} />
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
                        <DiffView lines={lines} />
                      </Stack>
                    );
                  })}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        ) : null}
        <TextInput
          id="title"
          name="title"
          label="Article title"
          value={articleTitle}
          onChange={(event) => setArticleTitle(event.currentTarget.value)}
          required
        />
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
        <TextInput id="edit-reason" name="reason" label="Reviewer notes" />
        <Group>
          <SubmitButton name="decision" value="save">Save edits</SubmitButton>
          <SubmitButton name="decision" value="reject" variant="light" color="red">Reject suggestion</SubmitButton>
        </Group>
      </Stack>
    </FreshForm>
  );
}
