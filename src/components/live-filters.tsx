"use client";

import { Button, Group } from "@mantine/core";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const waitMs = 300;

const ScheduleFilters = createContext<() => void>(() => {});
const ResetFilters = createContext<{ reset: () => void; atDefault: boolean }>({
  reset: () => {},
  atDefault: true,
});

export function useScheduleFilters(): () => void {
  return useContext(ScheduleFilters);
}

export function FilterResetButton() {
  const { reset, atDefault } = useContext(ResetFilters);
  return (
    <Button type="button" variant="default" onClick={reset} disabled={atDefault}>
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

export function sameFilterQuery(left: string, right: string): boolean {
  const pairs = (query: string) => [...new URLSearchParams(query).entries()]
    .map(([key, value]) => `${key}=${value}`)
    .sort();
  const current = pairs(left);
  const expected = pairs(right);
  return current.length === expected.length && current.every((pair, index) => pair === expected[index]);
}

export function LiveFilters({
  action,
  defaultQuery = "",
  atDefault: initialAtDefault,
  children,
}: {
  action: string;
  defaultQuery?: string;
  atDefault: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRef = useRef<() => void>(() => {});
  const defaultQueryRef = useRef(defaultQuery);
  const [atDefault, setAtDefault] = useState(initialAtDefault);
  defaultQueryRef.current = defaultQuery;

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
    setAtDefault(initialAtDefault);
  }, [initialAtDefault]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    let choosingControl = false;
    const apply = () => {
      const next = filterQuery(new FormData(form).entries());
      const current = window.location.search.startsWith("?") ? window.location.search.slice(1) : "";
      if (new URLSearchParams(next).toString() === new URLSearchParams(current).toString()) {
        return;
      }
      router.replace(next.length > 0 ? `${action}?${next}` : action, { scroll: false });
    };
    const readDefault = () => {
      setAtDefault(sameFilterQuery(filterQuery(new FormData(form).entries()), defaultQueryRef.current));
    };
    const queue = () => {
      if (choosingControl) {
        return;
      }
      readDefault();
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => {
        readDefault();
        apply();
      }, waitMs);
    };
    const holdNavigation = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest("a, button")) {
        return;
      }
      choosingControl = true;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
    const releaseNavigation = () => {
      choosingControl = false;
    };
    scheduleRef.current = queue;
    form.addEventListener("pointerdown", holdNavigation);
    form.addEventListener("input", queue);
    form.addEventListener("change", queue);
    form.addEventListener("click", releaseNavigation);
    return () => {
      form.removeEventListener("pointerdown", holdNavigation);
      form.removeEventListener("input", queue);
      form.removeEventListener("change", queue);
      form.removeEventListener("click", releaseNavigation);
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [action, router]);

  return (
    <ScheduleFilters.Provider value={schedule}>
      <ResetFilters.Provider value={{ reset, atDefault }}>
        <form ref={formRef} action={action} method="get">
          {children}
        </form>
      </ResetFilters.Provider>
    </ScheduleFilters.Provider>
  );
}