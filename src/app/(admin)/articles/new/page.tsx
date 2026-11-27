import { Paper, Stack, Textarea, TextInput } from "@mantine/core";
import { SubmitButton } from "../../../../components/submit-button";
import { adminAlert } from "../../../../business/answers/notices";
import { getArticleStore } from "../../../../infra/store/get-article-store";
import { PageTitle } from "../../../../components/site-frame";
import { CategoryField } from "../category-field";
import { TagField } from "../tag-field";
import { createArticle } from "./actions";
import { Notice } from "../../../../components/notice";

export const dynamic = "force-dynamic";

export default async function NewArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const alert = adminAlert(error);
  return (
    <Stack gap="md">
      <PageTitle title="New article" />
      {alert ? <Notice tone="danger">{alert}</Notice> : null}
      <Paper withBorder p="md" radius="md">
        <form action={createArticle}>
          <Stack gap="sm">
            <TextInput id="title" name="title" label="Title" required />
            <CategoryField id="new-article-category" category="" suggestions={getArticleStore().listCategories()} />
            <TagField id="new-article-tags" tags={[]} suggestions={getArticleStore().listTags()} />
            <Textarea id="body" name="body" label="Article text" rows={24} required />
            <SubmitButton w="fit-content">Save article</SubmitButton>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
