"use client";

import { Checkbox } from "@mantine/core";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useScheduleFilters } from "./live-filters";
import { StatusMulti, type StatusOption } from "./status-select";

const openLabel = "Open";

const OpenState = createContext<{
  state: string[];
  setState: (value: string[]) => void;
  setOpenOnly: (open: boolean) => void;
} | null>(null);

export function ProposalOpenState({ initial, children }: { initial: string[]; children: ReactNode }) {
  const [state, setStateValue] = useState(initial);
  const schedule = useScheduleFilters();
  const setState = (value: string[]) => {
    setStateValue(value);
  };
  const setOpenOnly = (open: boolean) => {
    setStateValue(open ? [openLabel] : []);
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
      checked={current.state.length === 1 && current.state[0] === openLabel}
      onChange={(event) => current.setOpenOnly(event.currentTarget.checked)}
    />
  );
}

export function StateFilter({ options }: { options: StatusOption[] }) {
  const current = useContext(OpenState);
  const schedule = useScheduleFilters();
  if (!current) {
    return null;
  }
  return (
    <StatusMulti
      name="state"
      label="State"
      value={current.state}
      options={options}
      onChange={(next) => {
        current.setState(next);
        schedule();
      }}
    />
  );
}
