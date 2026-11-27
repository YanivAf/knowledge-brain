"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, type FormEvent, type ReactNode } from "react";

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
  const bypass = useRef(false);
  const query = useQuery({ queryKey, queryFn: () => read(readArg), initialData, staleTime });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (bypass.current) {
      bypass.current = false;
      return;
    }
    event.preventDefault();
    const form = event.currentTarget;
    const shown = String(new FormData(form).get(field) ?? "");
    let data = query.data;
    if (query.isStale) {
      const next = await query.refetch();
      if (next.data) {
        data = next.data;
      }
    }
    if (data.revision !== shown) {
      router.replace(conflictHref);
      return;
    }
    bypass.current = true;
    const submitter = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null;
    form.requestSubmit(submitter instanceof HTMLElement ? submitter : undefined);
  }

  return (
    <form id={id} action={action} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
