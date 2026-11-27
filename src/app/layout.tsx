import type { ReactNode } from "react";
import "@mantine/core/styles.css";
import { startChangelogPoller } from "../poller";
import { AppMantineProvider } from "./mantine-provider";
import { AppQueryProvider } from "./query-provider";
import { SiteFrame } from "./site-frame";

export const metadata = {
  title: "TaskFlow Knowledge Brain",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const admin = process.env.KNOWLEDGE_BRAIN_MODE === "admin";
  if (admin) {
    startChangelogPoller();
  }
  return (
    <html lang="en">
      <body>
        <AppQueryProvider>
          <AppMantineProvider>
            <SiteFrame admin={admin}>{children}</SiteFrame>
          </AppMantineProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
