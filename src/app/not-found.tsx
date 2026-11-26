import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>That page is not available</h1>
      <p>The link does not match an article or a screen in this mode.</p>
      <p><Link href="/">Back home</Link></p>
    </>
  );
}
