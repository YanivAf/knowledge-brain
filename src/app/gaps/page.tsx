import { Alert, Button, Checkbox, Group, Stack, Text } from "@mantine/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";
import { GapStatus, gapKindLabels } from "../../terms";
import { LiveFilters } from "../live-filters";
import { PageTitle } from "../site-frame";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../table";
import { KeepFresh } from "../keep-fresh";
import { readGapRevisions } from "../reads";
import { gapRevision } from "../revisions";
import { staleTime } from "../stale-time";
import { LocalTime } from "../local-time";
import { GapStatusField } from "./status-field";

export const dynamic = "force-dynamic";

export default async function GapsPage({
  searchParams,
}: {
  searchParams: Promise<{ hideResolved?: string; error?: string }>;
}) {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const params = await searchParams;
  const hideResolved = params.hideResolved === "1";
  const stored = getArticleStore().listGaps();
  const revision = gapRevision(stored);
  const gaps = stored.filter((gap) => !hideResolved || gap.status !== GapStatus.Resolved);
  return (
    <Stack gap="md">
      <KeepFresh
        queryKey={["gaps"]}
        staleTime={staleTime.gaps}
        read={readGapRevisions}
        readArg=""
        initialData={{ revision }}
      />
      <PageTitle title="Gaps" />
      {params.error === "conflict" ? <Alert>This gap status changed. The list shows the current status.</Alert> : null}
      <Text>
        These gaps are missing knowledge. A single word is not listed. Write the missing article, or open an existing one and add the text or tags a later answer should use.
      </Text>
      <Group>
        <Button component={Link} href="/articles/new">New article</Button>
        <Button component={Link} href="/" variant="default">Edit an article</Button>
      </Group>
      <LiveFilters action="/gaps">
        <Checkbox name="hideResolved" value="1" label="Hide resolved" defaultChecked={hideResolved} />
      </LiveFilters>
      {gaps.length === 0 ? <Alert>No gaps to show.</Alert> : (
        <Table withTableBorder>
          <TableHead>
            <TableRow>
              <TableHeader>Gap</TableHeader>
              <TableHeader>Kind</TableHeader>
              <TableHeader>Asked</TableHeader>
              <TableHeader>Status</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {gaps.map((gap) => (
              <TableRow key={gap.id}>
                <TableCell>{gap.question}</TableCell>
                <TableCell>{gapKindLabels[gap.kind]}</TableCell>
                <TableCell>
                  <Stack gap={2}>
                    <LocalTime value={gap.createdAt} />
                    {gap.username ? <Text size="xs" c="dimmed">{gap.username}</Text> : null}
                  </Stack>
                </TableCell>
                <TableCell><GapStatusField id={gap.id} status={gap.status} hideResolved={hideResolved} gapRevision={revision} statusBy={gap.statusUsername} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Stack>
  );
}
