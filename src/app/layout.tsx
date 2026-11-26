import type { ReactNode } from "react";
import Link from "next/link";
import { startChangelogPoller } from "../poller";
import "./globals.css";

export const metadata = {
  title: "Knowledge Brain",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const mode = process.env.KNOWLEDGE_BRAIN_MODE === "admin" ? "Admin" : "Customer";
  if (mode === "Admin") {
    startChangelogPoller();
  }
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/"><strong>Knowledge Brain</strong></Link>
          <nav>
            {mode === "Admin" ? (
              <>
                <Link href="/changes">Product change</Link>
                <Link href="/proposals">Review</Link>
              </>
            ) : null}
            <span>{mode}</span>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
