import type { ReactNode } from "react";
import "@mantine/core/styles.css";
import { currentUser } from "../identity";
import { startChangelogPoller } from "../poller";
import { AppMantineProvider } from "./mantine-provider";
import { AppQueryProvider } from "./query-provider";
import { SignIn } from "./sign-in";
import { SiteFrame } from "./site-frame";
import { WrongSide } from "./wrong-side";

export const metadata = {
  title: "TaskFlow Knowledge Brain",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const admin = process.env.KNOWLEDGE_BRAIN_MODE === "admin";
  if (admin) {
    startChangelogPoller();
  }
  const user = await currentUser();
  const mode = admin ? "admin" : "customer";
  const matched = user !== null && user.side === mode;
  const screen = matched ? children : user ? <WrongSide username={user.username} side={user.side} /> : <SignIn />;
  return (
    <html lang="en">
      <body>
        <AppQueryProvider>
          <AppMantineProvider>
            <SiteFrame admin={admin} username={matched ? user.username : null}>{screen}</SiteFrame>
          </AppMantineProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
