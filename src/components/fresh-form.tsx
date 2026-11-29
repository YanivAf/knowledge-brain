"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode } from "react";
import { holdInvalidSubmit } from "./form-validity";

export function FreshForm({
  action,
  queryKey,
  staleTime,
  read,
  readArg,
  initialData,
  field,
  conflictHref,
  id,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  queryKey: readonly unknown[];
  staleTime: number;
  read: (arg: string) => Promise<{ revision: string }>;
  readArg: string;
  initialData: { revision: string };
  field: string;
  conflictHref: string;
  id?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const query = useQuery({ queryKey, queryFn: () => read(readArg), initialData, staleTime });

  async function submit(formData: FormData) {
    const shown = String(formData.get(field) ?? "");
    let data = query.data;
    if (query.isStale) {
      const next = await query.refetch();
      if (next.data) {
        data = next.data;
      }
    }
    if (!data || data.revision !== shown) {
      router.replace(conflictHref);
      return;
    }
    await action(formData);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    holdInvalidSubmit(event);
  }

  return (
    <form id={id} action={submit} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
