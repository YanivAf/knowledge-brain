import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getArticleStore } from "./store/runtime";
import type { AppUser } from "./store/article-store";

export const userCookie = "kb-user";

export function appMode(): "admin" | "customer" {
  return process.env.KNOWLEDGE_BRAIN_MODE === "admin" ? "admin" : "customer";
}

export async function currentUser(): Promise<AppUser | null> {
  const token = (await cookies()).get(userCookie)?.value;
  if (!token) {
    return null;
  }
  return getArticleStore().userByToken(token);
}

export async function actorId(): Promise<number> {
  const user = await currentUser();
  if (!user || user.side !== appMode()) {
    redirect("/");
  }
  return user.id;
}

const usernamePattern = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,39}$/u;

export function cleanUsername(value: string): string | null {
  const username = value.trim().replace(/\s+/g, " ");
  return usernamePattern.test(username) ? username : null;
}
