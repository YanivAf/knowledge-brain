import Link from "next/link";
import { readConfig } from "../config";
import { getArticleStore } from "../store/runtime";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const config = readConfig();
  if (config.mode === "customer") {
    return (
      <form action="/questions" method="post">
        <h1>Ask about TaskFlow</h1>
        <label htmlFor="question">Support question</label>
        <textarea id="question" name="question" rows={5} maxLength={config.maxInputChars} required />
        <button type="submit">Ask</button>
      </form>
    );
  }

  const { q } = await searchParams;
  const articles = getArticleStore().listArticles(q);
  return (
    <>
      <h1>Library</h1>
      <form action="/" method="get">
        <label htmlFor="q">Search articles</label>
        <input id="q" name="q" defaultValue={q ?? ""} />
        <button type="submit">Search</button>
      </form>
      {articles.map((article) => (
        <article key={article.id}>
          <Link href={`/articles/${article.id}`}>{article.title}</Link>
          <div>{article.category}</div>
        </article>
      ))}
    </>
  );
}
