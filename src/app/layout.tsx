import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "Knowledge Brain",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const mode = process.env.KNOWLEDGE_BRAIN_MODE === "admin" ? "Admin" : "Customer";
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/"><strong>Knowledge Brain</strong></Link>
          <span>{mode}</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
