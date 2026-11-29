"use client";

import { type FormEvent, type ReactNode } from "react";
import { holdInvalidSubmit } from "./form-validity";

export function ValidatedForm({
  action,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    holdInvalidSubmit(event);
  }
  return (
    <form action={action} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
