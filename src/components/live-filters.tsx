"use client";

import { Button, Group } from "@mantine/core";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";

const waitMs = 300;

const ScheduleFilters = createContext<() => void>(() => {});
const ResetFilters = createContext<() => void>(() => {});

export function useScheduleFilters(): () => void {
  return useContext(ScheduleFilters);
}

export function FilterResetButton() {
  const reset = useContext(ResetFilters);
  return (
    <Button type="button" variant="default" onClick={reset}>
      Reset filters
    </Button>
  );
}

export function FilterToolbar({
  children,
  filters,
}: {
  children?: ReactNode;
  filters?: ReactNode;
}) {
  return (
    <Group justify="space-between" align="center" mb="sm" wrap="wrap">
      {children ? <Group gap="md">{children}</Group> : <span />}
      <Group gap="md" wrap="nowrap">
        {filters}
        <FilterResetButton />
      </Group>
    </Group>
  );
}

export function filterQuery(entries: Iterable<[string, FormDataEntryValue]>): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (typeof value !== "string") {
      continue;
    }
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      params.append(key, trimmed);
    }
  }
  return params.toString();
}

export function LiveFilters({ action, children }: { action: string; children: ReactNode }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRef = useRef<() => void>(() => {});

  const schedule = useCallback(() => {
    scheduleRef.current();
  }, []);

  const reset = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    window.location.assign(action);
  }, [action]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    const apply = () => {
      const next = filterQuery(new FormData(form).entries());
      const current = window.location.search.startsWith("?") ? window.location.search.slice(1) : "";
      if (new URLSearchParams(next).toString() === new URLSearchParams(current).toString()) {
        return;
      }
      router.replace(next.length > 0 ? `${action}?${next}` : action, { scroll: false });
    };
    const queue = () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(apply, waitMs);
    };
    scheduleRef.current = queue;
    form.addEventListener("input", queue);
    form.addEventListener("change", queue);
    return () => {
      form.removeEventListener("input", queue);
      form.removeEventListener("change", queue);
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [action, router]);

  return (
    <ScheduleFilters.Provider value={schedule}>
      <ResetFilters.Provider value={reset}>
        <form ref={formRef} action={action} method="get">
          {children}
        </form>
      </ResetFilters.Provider>
    </ScheduleFilters.Provider>
  );
}