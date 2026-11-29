import { Button, Group, Paper, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { FormBusy, FormPending, SubmitButton } from "../../../../components/submit-button";
import Link from "next/link";
import { CategoryField } from "../category-field";
import { TagField } from "../tag-field";
import { notFound } from "next/navigation";
import { adminAlert } from "../../../../business/answers/notices";
import { PageTitle } from "../../../../components/site-frame";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { archivedArticleBody } from "../../../../business/proposals/archive.constants";
import { earlierArticleBody } from "../earlier-body";
import { FreshForm } from "../../../../components/fresh-form";
import { readArticleRevision } from "../../../../lib/reads";
import { staleTime } from "../../../../lib/stale-time.constants";
import { SaveWhenChanged } from "../save-when-changed";
import { archiveArticle, restoreArticle, saveArticle } from "./actions";
import { VersionChoice } from "./version-choice";
import { Notice } from "../../../../components/notice";
import { readableDisabledField } from "../locked-field";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; version?: string }>;
}) {
  const { id } = await params;
  const store = getArticleStore();
  const article = store.getArticle(id);
  if (!article) {
    notFound();
  }
  const { error, version } = await searchParams;
  const versions = store.listVersions(id);
  const requested = version && version !== article.versionId ? version : null;
  if (requested && !versions.some((item) => item.id === requested)) {
    notFound();
  }
  const selectedId = requested ?? article.versionId;
  const latest = selectedId === article.versionId;
  const archived = article.body === archivedArticleBody;
  const editable = latest && !archived;
  const body = latest ? article.body : store.versionBody(selectedId) ?? "";
  const saved = store.versionFields(selectedId);
  const category = saved?.category ?? article.category;
  const tags = saved?.tags ?? article.tags;
  const alert = adminAlert(error);
  const options = versions.map((item, index) => ({
    value: item.id,
    createdAt: item.createdAt,
    number: index + 1,
    latest: item.id === article.versionId,
    username: item.username,
  }));
  const fields = (
    <Group key={selectedId} align="flex-start" gap="lg">
      <Stack gap="sm" flex="2 1 36rem">
        <TextInput id="title" name="title" label="Title" defaultValue={article.title} required disabled={!editable} styles={editable ? undefined : readableDisabledField} />
        <Textarea id="body" name="body" label="Article text" rows={24} defaultValue={body} required disabled={!editable} styles={editable ? undefined : readableDisabledField} />
        {editable ? (
          <Group>
            <SaveWhenChanged title={article.title} body={body} category={category} tags={tags} />
            <SubmitButton form="archive-article" variant="light" color="red">Archive</SubmitButton>
          </Group>
        ) : latest ? (
          earlierArticleBody(versions, article.versionId, (versionId) => store.versionBody(versionId)) ? (
            <SubmitButton form="restore-article" variant="default" w="fit-content">Restore</SubmitButton>
          ) : null
        ) : (
          <Stack gap="sm" align="flex-start">
            <Button component={Link} href={`/articles/${article.id}`} variant="default">Latest version</Button>
            <Text c="dimmed" size="sm">Only the latest version can be edited.</Text>
          </Stack>
        )}
      </Stack>
      <Stack gap="sm" flex="1 1 16rem">
        <CategoryField id="article-category" category={category} suggestions={store.listCategories()} disabled={!editable} />
        <TagField id="article-tags" tags={tags} suggestions={store.listTags()} disabled={!editable} />
      </Stack>
    </Group>
  );
  return (
    <Stack gap="md">
      <PageTitle title={article.title} />
      {alert ? <Notice tone={error === "conflict" ? "warning" : "danger"}>{alert}</Notice> : null}
      <Group justify="space-between" align="flex-end">
        <Text>{article.id}</Text>
        <VersionChoice articleId={article.id} options={options} selectedId={selectedId} latestId={article.versionId} />
      </Group>
      {editable ? (
        <FormBusy>
        <Paper withBorder p="md" radius="md">
          <FreshForm
            id="save-article"
            action={saveArticle}
            queryKey={["article", article.id]}
            staleTime={staleTime.article}
            read={readArticleRevision}
            readArg={article.id}
            initialData={{ revision: article.versionId }}
            field="baseVersionId"
            conflictHref={`/articles/${article.id}?error=conflict`}
          >
            <FormPending id="save-article" />
            <input type="hidden" name="articleId" value={article.id} />
            <input type="hidden" name="baseVersionId" value={article.versionId} />
            {fields}
          </FreshForm>
          <FreshForm
            id="archive-article"
            action={archiveArticle}
            queryKey={["article", article.id]}
            staleTime={staleTime.article}
            read={readArticleRevision}
            readArg={article.id}
            initialData={{ revision: article.versionId }}
            field="baseVersionId"
            conflictHref={`/articles/${article.id}?error=conflict`}
          >
            <FormPending id="archive-article" />
            <input type="hidden" name="articleId" value={article.id} />
            <input type="hidden" name="baseVersionId" value={article.versionId} />
          </FreshForm>
        </Paper>
        </FormBusy>
      ) : (
        <Paper withBorder p="md" radius="md">
          {fields}
          {latest && archived ? (
            <FreshForm
              id="restore-article"
              action={restoreArticle}
              queryKey={["article", article.id]}
              staleTime={staleTime.article}
              read={readArticleRevision}
              readArg={article.id}
              initialData={{ revision: article.versionId }}
              field="baseVersionId"
              conflictHref={`/articles/${article.id}?error=conflict`}
            >
              <FormPending id="restore-article" />
              <input type="hidden" name="articleId" value={article.id} />
              <input type="hidden" name="baseVersionId" value={article.versionId} />
            </FreshForm>
          ) : null}
        </Paper>
      )}
    </Stack>
  );
}
