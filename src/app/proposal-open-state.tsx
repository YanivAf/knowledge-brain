"use client";

import { Checkbox } from "@mantine/core";
import { createContext, useContext, useState, type ReactNode } from "react";
import { ClosedFilter } from "./closed-filter";
import { useScheduleFilters } from "./live-filters";

const openLabel = "Open";

const OpenState = createContext<{
  state: string;
  setState: (value: string) => void;
  setOpenOnly: (open: boolean) => void;
} | null>(null);

export function ProposalOpenState({ initial, children }: { initial: string; children: ReactNode }) {
  const [state, setStateValue] = useState(initial);
  const schedule = useScheduleFilters();
  const setState = (value: string) => {
    setStateValue(value);
  };
  const setOpenOnly = (open: boolean) => {
    setStateValue(open ? openLabel : "");
    schedule();
  };
  return <OpenState.Provider value={{ state, setState, setOpenOnly }}>{children}</OpenState.Provider>;
}

export function ShowOnlyOpen() {
  const current = useContext(OpenState);
  if (!current) {
    return null;
  }
  return (
    <Checkbox
      label="Show only open"
      checked={current.state === openLabel}
      onChange={(event) => current.setOpenOnly(event.currentTarget.checked)}
    />
  );
}

export function StateFilter({ options }: { options: string[] }) {
  const current = useContext(OpenState);
  if (!current) {
    return null;
  }
  return (
    <ClosedFilter
      name="state"
      label="State"
      options={options}
      defaultValue={current.state}
      value={current.state}
      onValueChange={current.setState}
    />
  );
}
