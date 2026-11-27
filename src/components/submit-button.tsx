"use client";

import { Button, Loader, type ButtonProps } from "@mantine/core";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

const BusyContext = createContext<{
  busy: Readonly<Record<string, boolean>>;
  setBusy: (id: string, value: boolean) => void;
} | null>(null);

export function FormBusy({ children }: { children: ReactNode }) {
  const [busy, setBusyState] = useState<Readonly<Record<string, boolean>>>({});
  const setBusy = useCallback((id: string, value: boolean) => {
    setBusyState((current) => (current[id] === value ? current : { ...current, [id]: value }));
  }, []);
  const scope = useMemo(() => ({ busy, setBusy }), [busy, setBusy]);
  return <BusyContext.Provider value={scope}>{children}</BusyContext.Provider>;
}

export function FormPending({ id }: { id: string }) {
  const { pending } = useFormStatus();
  const scope = useContext(BusyContext);
  useEffect(() => {
    scope?.setBusy(id, pending);
  }, [id, pending, scope]);
  return null;
}

export function FormLoader() {
  const { pending } = useFormStatus();
  if (!pending) {
    return null;
  }
  return <Loader size="xs" />;
}

export function SubmitButton({
  form,
  name,
  value,
  loading,
  disabled,
  ...props
}: ButtonProps & { form?: string; name?: string; value?: string }) {
  const status = useFormStatus();
  const scope = useContext(BusyContext);
  const named = name !== undefined && value !== undefined;
  const own = form
    ? Boolean(scope?.busy[form])
    : named
      ? status.pending && status.data?.get(name) === value
      : status.pending;
  const blocked = Boolean(disabled) || status.pending || Object.values(scope?.busy ?? {}).some(Boolean);
  return (
    <Button
      type="submit"
      form={form}
      name={name}
      value={value}
      loading={Boolean(loading) || own}
      disabled={blocked}
      {...props}
    />
  );
}
