import type { ReactNode } from "react";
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
          <strong>Knowledge Brain</strong>
          <span>{mode}</span>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
