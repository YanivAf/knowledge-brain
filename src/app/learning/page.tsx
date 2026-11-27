import { Alert, Button, Stack, Text, Textarea } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import { PageTitle } from "../site-frame";
import { readConfig } from "../../config";
import { countsFromOutcomes, calculatedSignal, changeTypeLabel, actionName, learningNoteLimit } from "../../proposals/learning";
import { getArticleStore } from "../../store/runtime";
import { ChangeType, ProposalAction } from "../../terms";
import { saveLearningGuidance } from "./actions";
import { SignalChoice } from "./signal-choice";

export const dynamic = "force-dynamic";

export default async function LearningPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  if (readConfig().mode !== "admin") {
    return null;
  }
  const params = await searchParams;
  const store = getArticleStore();
  const counts = countsFromOutcomes(store.learningOutcomes());
  const overrides = new Map(store.learningOverrides().map((override) => [`${override.changeType}:${override.action}`, override.signal]));
  const note = store.learningNote();
  const pairs = Object.values(ChangeType).flatMap((changeType) => Object.values(ProposalAction).map((action) => ({ changeType, action })));
  return (
    <>
      <PageTitle title="Learning" />
      <Stack gap="md">
        {params.saved ? <Alert>The learning guidance is saved. The next proposal uses it.</Alert> : null}
        {params.error === "conflict" ? <Alert>A change type can have only one instruction. Propose and do not propose are instructions.</Alert> : null}
        {params.error === "note" ? <Alert>{`The note must be ${learningNoteLimit} characters or fewer.`}</Alert> : null}
        <form action={saveLearningGuidance}>
          <Stack gap="md">
            <Table withTableBorder>
              <TableHead>
                <TableRow>
                  <TableHeader>Change type</TableHeader>
                  <TableHeader>Kind</TableHeader>
                  <TableHeader>Kept</TableHeader>
                  <TableHeader>Rejected</TableHeader>
                  <TableHeader>Signal</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {pairs.map(({ changeType, action }) => {
                  const count = counts.find((item) => item.changeType === changeType && item.action === action);
                  const calculated = calculatedSignal(count, counts);
                  const enforced = overrides.get(`${changeType}:${action}`) ?? calculated;
                  return (
                    <TableRow key={`${changeType}:${action}`}>
                      <TableCell>{changeTypeLabel(changeType)}</TableCell>
                      <TableCell>{actionName(action)}</TableCell>
                      <TableCell>{count?.kept ?? 0}</TableCell>
                      <TableCell>{count?.rejected ?? 0}</TableCell>
                      <TableCell>
                        <SignalChoice
                          name={`${changeType}:${action}`}
                          label={`${changeTypeLabel(changeType)} ${actionName(action)} signal`}
                          calculated={calculated}
                          enforced={enforced}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Text c="dimmed" size="sm">
              Gray is none, blue is information, and red is an instruction. The signal starts as the system recommendation. Choosing another one names the recommended signal beside it. A change type can have several information or none signals, and only one instruction.
            </Text>
            <Textarea
              name="note"
              label="Reviewer note"
              description={`Used only where a change type and kind have no instruction. ${learningNoteLimit} characters at most.`}
              defaultValue={note}
              maxLength={learningNoteLimit}
              minRows={3}
              autosize
            />
            <Button type="submit" w="fit-content">Save learning</Button>
          </Stack>
        </form>
        <Text c="dimmed" size="sm">Saving does not call the model. The next product change uses this table.</Text>
      </Stack>
    </>
  );
}
