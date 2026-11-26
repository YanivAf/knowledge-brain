import Link from "next/link";
import { notFound } from "next/navigation";
import { readConfig } from "../../../config";
import { adminAlert } from "../../../notices";
import { getArticleStore } from "../../../store/runtime";
import { saveArticle } from "./actions";

export const dynamic = "force-dynamic";

export default async function ArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const config = readConfig();
  if (config.mode !== "admin") {
    notFound();
  }
  const { id } = await params;
  const article = getArticleStore().getArticle(id);
  if (!article) {
    notFound();
  }
  const { error } = await searchParams;
  const alert = adminAlert(error);
  const versions = getArticleStore().listVersions(id);
  return (
    <>
      <p><Link href="/">Library</Link></p>
      <h1>{article.title}</h1>
      <p>{article.category}</p>
      {alert ? <p className="notice">{alert}</p> : null}
      <form action={saveArticle}>
        <input type="hidden" name="articleId" value={article.id} />
        <input type="hidden" name="baseVersionId" value={article.versionId} />
        <label htmlFor="body">Latest approved version</label>
        <textarea id="body" name="body" rows={18} defaultValue={article.body} maxLength={config.maxInputChars} required />
        <button type="submit">Save edit</button>
      </form>
      <h2>Article versions</h2>
      <ul>
        {versions.map((version) => (
          <li key={version.id}>{version.id === article.versionId ? "Latest approved version" : "Older version"} · {version.createdAt}</li>
        ))}
      </ul>
    </>
  );
}
