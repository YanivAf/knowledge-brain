import Link from "next/link";
import { readConfig } from "../../config";
import { getArticleStore } from "../../store/runtime";
import { saveChange } from "./actions";

export const dynamic = "force-dynamic";

export default async function ChangesPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const config = readConfig();
  if (config.mode !== "admin") {
    return null;
  }
  const { saved, error } = await searchParams;
  const changes = getArticleStore().listProductChanges();
  return (
    <>
      <p><Link href="/">Library</Link></p>
      <h1>Product change</h1>
      {saved ? <p className="notice">The product change is stored. Proposals are drafted after that, not in this response.</p> : null}
      {error === "invalid" ? <p className="notice">Enter a title and a description within the allowed length.</p> : null}
      <form action={saveChange}>
        <label htmlFor="title">Title</label>
        <input id="title" name="title" required maxLength={200} />
        <label htmlFor="description">What changed</label>
        <textarea id="description" name="description" rows={6} required maxLength={config.maxInputChars} />
        <button type="submit">Save product change</button>
      </form>
      <h2>Stored product changes</h2>
      {changes.length === 0 ? <p>No product changes yet.</p> : (
        <ul>
          {changes.map((change) => (
            <li key={change.id}>{change.id}: {change.title} ({change.status})</li>
          ))}
        </ul>
      )}
    </>
  );
}
