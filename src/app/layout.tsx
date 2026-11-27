import type { ReactNode } from "react";
import "@mantine/core/styles.css";
import { currentUser } from "../business/identity/session";
import { AppMantineProvider } from "../components/mantine-provider";
import { AppQueryProvider } from "../components/query-provider";
import { SignIn } from "../components/sign-in";
import { SiteFrame } from "../components/site-frame";
import { WrongSide } from "../components/wrong-side";

export const metadata = {
  title: "TaskFlow Knowledge Brain",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const admin = process.env.KNOWLEDGE_BRAIN_MODE === "admin";
  const user = await currentUser();
  const mode = admin ? "admin" : "customer";
  const matched = user !== null && user.side === mode;
  const screen = matched ? children : user ? <WrongSide username={user.username} side={user.side} /> : <SignIn />;
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <AppQueryProvider>
          <AppMantineProvider>
            <SiteFrame admin={admin} username={matched ? user.username : null}>{screen}</SiteFrame>
          </AppMantineProvider>
        </AppQueryProvider>
      </body>
    </html>
  );
}
