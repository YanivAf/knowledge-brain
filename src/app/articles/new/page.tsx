import { Alert, Button, Paper, Stack, Textarea, TextInput } from "@mantine/core";
import { notFound } from "next/navigation";
import { readConfig } from "../../../config";
import { adminAlert } from "../../../notices";
import { getArticleStore } from "../../../store/runtime";
import { PageTitle } from "../../site-frame";
import { CategoryField } from "../category-field";
import { TagField } from "../tag-field";
import { createArticle } from "./actions";

export const dynamic = "force-dynamic";

export default async function NewArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (readConfig().mode !== "admin") {
    notFound();
  }
  const { error } = await searchParams;
  const alert = adminAlert(error);
  return (
    <Stack gap="md">
      <PageTitle title="New article" />
      {alert ? <Alert>{alert}</Alert> : null}
      <Paper withBorder p="md" radius="md">
        <form action={createArticle}>
          <Stack gap="sm">
            <TextInput id="title" name="title" label="Title" required />
            <CategoryField id="new-article-category" category="" suggestions={getArticleStore().listCategories()} />
            <TagField id="new-article-tags" tags={[]} suggestions={getArticleStore().listTags()} />
            <Textarea id="body" name="body" label="Article text" rows={24} required />
            <Button type="submit" w="fit-content">Save article</Button>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
