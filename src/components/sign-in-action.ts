"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appMode, cleanUsername, currentUser, userCookie } from "../business/identity/session";
import { logRejected, logSaved } from "../infra/log";
import { getArticleStore } from "../infra/store/get-article-store";

export async function signIn(_previous: { error: string }, formData: FormData): Promise<{ error: string }> {
  const username = cleanUsername(String(formData.get("username") ?? ""));
  if (!username) {
    logRejected("sign-in", "invalid-username", { length: String(formData.get("username") ?? "").trim().length });
    return { error: "Enter a username of up to 40 letters, numbers, spaces, dots, hyphens, or underscores." };
  }
  const mode = appMode();
  const store = getArticleStore();
  const existing = store.userByUsername(username);
  if (existing && existing.side !== mode) {
    const other = existing.side === "admin" ? "admin" : "customer";
    logRejected("sign-in", "wrong-side", { userId: existing.id, username: existing.username, side: existing.side, app: mode });
    return { error: `${existing.username} is a ${other} username and cannot be used here.` };
  }
  const user = existing ?? store.createUser(username, mode);
  logSaved("sign-in", { userId: user.id, username: user.username, side: user.side, created: !existing });
  (await cookies()).set(userCookie, user.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  redirect("/");
}

export async function signOut(): Promise<void> {
  const user = await currentUser();
  logSaved("sign-out", { userId: user?.id ?? null, username: user?.username ?? null });
  (await cookies()).delete(userCookie);
  redirect("/");
}
