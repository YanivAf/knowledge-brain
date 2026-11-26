"use client";

import { Autocomplete } from "@mantine/core";
import { useScheduleFilters } from "./live-filters";

export function ClosedFilter({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue: string;
}) {
  const schedule = useScheduleFilters();
  return (
    <Autocomplete
      name={name}
      aria-label={label}
      data={options}
      defaultValue={defaultValue}
      autoComplete="off"
      autoSelectOnBlur
      onChange={schedule}
      comboboxProps={{ position: "bottom-start", offset: 4, width: "target" }}
    />
  );
}
