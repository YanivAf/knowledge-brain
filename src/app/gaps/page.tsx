import { Alert, Anchor, Button, Group, Stack, Text } from "@mantine/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";
import { GapStatus, gapKindLabels, gapStatusLabels, gapStatusTones } from "../../terms";
import { PageTitle } from "../site-frame";
import { StatusPill } from "../status-pill";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import { acknowledgeGap, resolveGap } from "./actions";

export const dynamic = "force-dynamic";

export default async function GapsPage() {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const gaps = getArticleStore().listGaps();
  return (
    <Stack gap="md">
      <PageTitle title="Gaps" />
      <Text>
        These questions were declined. No section means search found nothing. Did not answer means sections were found and still did not support an answer. Write the missing article, or open an existing one and add the text or tags a later answer should use.
      </Text>
      <Group>
        <Button component={Link} href="/articles/new">New article</Button>
        <Button component={Link} href="/" variant="default">Edit an article</Button>
      </Group>
      {gaps.length === 0 ? <Alert>No questions are waiting on missing information.</Alert> : (
        <Table withTableBorder>
          <TableHead>
            <TableRow>
              <TableHeader>Question</TableHeader>
              <TableHeader>Gap</TableHeader>
              <TableHeader>Asked</TableHeader>
              <TableHeader>Status</TableHeader>
              <TableHeader>Handling</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {gaps.map((gap) => (
              <TableRow key={gap.id}>
                <TableCell>{gap.question}</TableCell>
                <TableCell>{gapKindLabels[gap.kind]}</TableCell>
                <TableCell>{gap.createdAt}</TableCell>
                <TableCell><StatusPill tone={gapStatusTones[gap.status]}>{gapStatusLabels[gap.status]}</StatusPill></TableCell>
                <TableCell>
                  <Group gap="xs">
                    {gap.status === GapStatus.Open ? (
                      <form action={acknowledgeGap}>
                        <input type="hidden" name="id" value={gap.id} />
                        <Button type="submit" size="xs">Acknowledge</Button>
                      </form>
                    ) : null}
                    {gap.status !== GapStatus.Resolved ? (
                      <form action={resolveGap}>
                        <input type="hidden" name="id" value={gap.id} />
                        <Button type="submit" size="xs" variant="default">Resolve</Button>
                      </form>
                    ) : null}
                  </Group>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Stack>
  );
}
