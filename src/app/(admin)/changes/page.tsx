import { Alert, Anchor, Button, Checkbox, Fieldset, Group, Paper, Stack, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/table";
import Link from "next/link";
import { ClosedFilter } from "../../../components/closed-filter";
import { changeSourceFromLabel, changeSourceOptions, draftLabel, draftStatusChoices, draftStatusFromLabel, draftTone, queryList, sourceLabel } from "../../../business/proposals/change-status";
import { StatusFilter } from "../../../components/status-filter";
import { StatusPill } from "../../../components/status-pill";
import { PageTitle } from "../../../components/site-frame";
import { readConfig } from "../../../infra/config";
import { getArticleStore } from "../../../infra/store/get-article-store";
import { LiveFilters } from "../../../components/live-filters";
import { KeepFresh } from "../../../components/keep-fresh";
import { readChangeListRevision } from "../../reads";
import { changeListRevision } from "../../revisions";
import { staleTime } from "../../stale-time.constants";
import { LocalTime } from "../../../components/local-time";
import { saveChange } from "./actions";
import { ChangeTypeField } from "./change-type-field";
import { planOptions, plansText } from "../../../business/changes/plans";

export const dynamic = "force-dynamic";

export default async function ChangesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; need?: string; id?: string; title?: string; published?: string; plans?: string; source?: string; draft?: string | string[] }>;
}) {
  const config = readConfig();
  const params = await searchParams;
  const id = params.id?.trim() ?? "";
  const title = params.title?.trim() ?? "";
  const published = params.published?.trim() ?? "";
  const plans = params.plans?.trim() ?? "";
  const source = params.source?.trim() ?? "";
  const draft = queryList(params.draft);
  const filtered = Boolean(id || title || published || plans || source || draft.length > 0);
  const changeFilter = {
    id,
    title,
    publishedAt: published,
    plans,
    source: source ? changeSourceFromLabel(source) : "",
    status: draft.map(draftStatusFromLabel),
  };
  const listed = getArticleStore().listProductChangePage(changeFilter);
  return (
    <>
      <KeepFresh
        queryKey={["changes", id, title, published, plans, source, draft.join(",")]}
        staleTime={staleTime.changes}
        read={readChangeListRevision}
        readArg={changeFilter}
        initialData={{ revision: changeListRevision(listed.changes) }}
      />
      <PageTitle title="Product changes" />
      <Stack gap="md">
        {params.saved ? <Alert>The product change is stored. A proposal is drafted after that.</Alert> : null}
        {params.error === "invalid" ? (
          <Alert>{params.need ? `Still needed: ${params.need}.` : "Enter a title, a description, a change type, a published date, and at least one plan."}</Alert>
        ) : null}
        <LiveFilters action="/changes">
          <Table withTableBorder>
            <TableHead>
              <TableRow>
                <TableHeader>Change id</TableHeader>
                <TableHeader>Title</TableHeader>
                <TableHeader>Published at</TableHeader>
                <TableHeader>Plans affected</TableHeader>
                <TableHeader>Source</TableHeader>
                <TableHeader>Drafting status</TableHeader>
                <TableHeader>Proposals</TableHeader>
                <TableHeader>By</TableHeader>
              </TableRow>
              <TableRow>
                <TableHeader><TextInput name="id" aria-label="Change id" defaultValue={id} /></TableHeader>
                <TableHeader><TextInput name="title" aria-label="Title" defaultValue={title} /></TableHeader>
                <TableHeader><TextInput name="published" aria-label="Published at" defaultValue={published} /></TableHeader>
                <TableHeader><TextInput name="plans" aria-label="Plans affected" defaultValue={plans} /></TableHeader>
                <TableHeader><ClosedFilter name="source" label="Source" options={changeSourceOptions} defaultValue={source} /></TableHeader>
                <TableHeader><StatusFilter name="draft" label="Drafting status" options={draftStatusChoices} defaultValue={draft} /></TableHeader>
                <TableHeader />
                <TableHeader />
              </TableRow>
            </TableHead>
            <TableBody>
              {listed.changes.map((change) => (
                <TableRow key={change.id}>
                  <TableCell>{change.id}</TableCell>
                  <TableCell><Anchor component={Link} href={`/changes/${change.id}`}>{change.title}</Anchor></TableCell>
                  <TableCell>{change.publishedAt ? <LocalTime value={change.publishedAt} /> : ""}</TableCell>
                  <TableCell>{plansText(change.plansAffected)}</TableCell>
                  <TableCell>{sourceLabel(change.source)}</TableCell>
                  <TableCell>
                    <StatusPill tone={draftTone(change.status)}>{draftLabel(change.status)}</StatusPill>
                  </TableCell>
                  <TableCell>
                    {change.proposalCount > 0 ? (
                      <Anchor component={Link} href={`/proposals?changeId=${encodeURIComponent(change.id)}`}>Review proposals</Anchor>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Stack gap={2}>
                      {change.username ? <Text size="sm">{change.username}</Text> : null}
                      {change.retryUsername ? <Text size="xs" c="dimmed">{`Retry ${change.retryUsername}`}</Text> : null}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Text mt="md">
            {listed.changes.length === listed.total
              ? `${listed.total} product changes`
              : `Showing ${listed.changes.length} of ${listed.total}. Narrow a column.`}
          </Text>
        </LiveFilters>
        {listed.total === 0 ? (
          <Alert>{filtered ? "No product changes match those columns." : "No product changes yet."}</Alert>
        ) : null}
        <Title order={3}>Manual product change</Title>
        <Paper withBorder p="md" radius="md">
          <form action={saveChange}>
            <Stack gap="sm">
              <TextInput id="title" name="title" label="Title" required maxLength={200} />
              <TextInput id="publishedAt" name="publishedAt" type="date" label="Published at" required />
              <ChangeTypeField />
              <Fieldset legend={<>Plans affected<span className="mantine-InputWrapper-required" aria-hidden> *</span></>}>
                <Group>
                  {planOptions.map((plan) => (
                    <Checkbox key={plan} name="plans" value={plan} label={plan} />
                  ))}
                </Group>
              </Fieldset>
              <Textarea id="description" name="description" label="What changed" required rows={6} maxLength={config.maxInputChars} />
              <Button type="submit" w="fit-content">Save product change</Button>
            </Stack>
          </form>
        </Paper>
      </Stack>
    </>
  );
}
