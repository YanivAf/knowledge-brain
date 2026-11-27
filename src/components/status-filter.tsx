"use client";

import { useState } from "react";
import { useScheduleFilters } from "./live-filters";
import { StatusMulti, type StatusOption } from "./status-select";

export function StatusFilter({
  name,
  label,
  options,
  defaultValue,
}: {
  name: string;
  label: string;
  options: StatusOption[];
  defaultValue: string[];
}) {
  const schedule = useScheduleFilters();
  const [value, setValue] = useState(defaultValue);
  return (
    <StatusMulti
      name={name}
      label={label}
      value={value}
      options={options}
      onChange={(next) => {
        setValue(next);
        schedule();
      }}
    />
  );
}
