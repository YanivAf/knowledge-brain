import { Stack, Text, Textarea } from "@mantine/core";
import { SubmitButton } from "../../../components/submit-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/table";
import { PageTitle } from "../../../components/site-frame";
import { countsFromOutcomes, calculatedSignal, learningNoteLimit } from "../../../business/proposals/learning";
import { getArticleStore } from "../../../infra/store/get-article-store";
import { ChangeType, ProposalAction } from "../../../business/terms";
import { actionLabel, actionTone, changeTypeLabel } from "../../../business/proposals/change-status";
import { StatusPill } from "../../../components/status-pill";
import { FreshForm } from "../../../components/fresh-form";
import { readLearningRevision } from "../../../lib/reads";
import { staleTime } from "../../../lib/stale-time.constants";
import { saveLearningGuidance } from "./actions";
import { SignalChoice } from "./signal-choice";
import { Notice } from "../../../components/notice";

export const dynamic = "force-dynamic";

export default async function LearningPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const params = await searchParams;
  const store = getArticleStore();
  const counts = countsFromOutcomes(store.learningOutcomes());
  const overrides = new Map(store.learningOverrides().map((override) => [`${override.changeType}:${override.action}`, override.signal]));
  const note = store.learningNote();
  const actor = store.learningActor();
  const revision = String(store.learningRevision());
  const pairs = Object.values(ChangeType).flatMap((changeType) => Object.values(ProposalAction).map((action) => ({ changeType, action })));
  return (
    <>
      <PageTitle title="Learning" />
      <Stack gap="md">
        {params.saved ? <Notice tone="success">The learning guidance is saved. The next proposal uses it.</Notice> : null}
        {params.error === "note" ? <Notice tone="danger">{`The note must be ${learningNoteLimit} characters or fewer.`}</Notice> : null}
        {params.error === "conflict" ? <Notice tone="warning">The learning guidance changed. Nothing was written.</Notice> : null}
        <FreshForm
          action={saveLearningGuidance}
          queryKey={["learning"]}
          staleTime={staleTime.learning}
          read={readLearningRevision}
          readArg=""
          initialData={{ revision }}
          field="revision"
          conflictHref="/learning?error=conflict"
        >
          <Stack gap="md">
            <input type="hidden" name="revision" value={revision} />
            <Table withTableBorder>
              <TableHead>
                <TableRow>
                  <TableHeader>Change type</TableHeader>
                  <TableHeader>Proposal kind</TableHeader>
                  <TableHeader>Kept</TableHeader>
                  <TableHeader>Rejected</TableHeader>
                  <TableHeader>Signal</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {pairs.map(({ changeType, action }) => {
                  const count = counts.find((item) => item.changeType === changeType && item.action === action);
                  const calculated = calculatedSignal(count);
                  const enforced = overrides.get(`${changeType}:${action}`) ?? calculated;
                  return (
                    <TableRow key={`${changeType}:${action}`}>
                      <TableCell>{changeTypeLabel(changeType)}</TableCell>
                      <TableCell><StatusPill tone={actionTone(action)}>{actionLabel(action)}</StatusPill></TableCell>
                      <TableCell>{count?.kept ?? 0}</TableCell>
                      <TableCell>{count?.rejected ?? 0}</TableCell>
                      <TableCell>
                        <SignalChoice
                          name={`${changeType}:${action}`}
                          label={`${changeTypeLabel(changeType)} ${actionLabel(action)} signal`}
                          calculated={calculated}
                          enforced={enforced}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Textarea
              name="note"
              label="Context"
              description={`Context the counts do not show. The next proposal reads it with the signals. It does not replace Propose or Do not propose. ${learningNoteLimit} characters at most.`}
              defaultValue={note}
              maxLength={learningNoteLimit}
              minRows={3}
              autosize
            />
            <SubmitButton w="fit-content">Save learning</SubmitButton>
            {actor ? <Text size="sm" c="dimmed">{`Last saved by ${actor}`}</Text> : null}
          </Stack>
        </FreshForm>
        <Text c="dimmed" size="sm">Saving does not call the model. The next product change uses this table.</Text>
      </Stack>
    </>
  );
}
