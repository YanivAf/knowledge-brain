"use client";

import { Autocomplete } from "@mantine/core";
import { useScheduleFilters } from "./live-filters";

export function ClosedFilter({
  name,
  label,
  options,
  defaultValue,
  value,
  onValueChange,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const schedule = useScheduleFilters();
  return (
    <Autocomplete
      name={name}
      aria-label={label}
      data={options}
      defaultValue={value === undefined ? defaultValue : undefined}
      value={value}
      autoComplete="off"
      autoSelectOnBlur
      onChange={(next) => {
        onValueChange?.(next);
        schedule();
      }}
      comboboxProps={{ position: "bottom-start", offset: 4, width: "target" }}
    />
  );
}
