"use client";

import { Checkbox } from "@mantine/core";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useScheduleFilters } from "./live-filters";
import { articleStatusLabels } from "../business/articles/article-status";
import { StatusMulti, type StatusOption } from "./status-select";

const liveLabel = articleStatusLabels.live;

const LiveState = createContext<{
  status: string[];
  setStatus: (value: string[]) => void;
  setLiveOnly: (live: boolean) => void;
} | null>(null);

function liveParamFor(status: string[]): string {
  return status.length === 1 && status[0] === liveLabel ? "1" : "0";
}

export function ArticleLiveState({ initial, children }: { initial: string[]; children: ReactNode }) {
  const [status, setStatusValue] = useState(initial);
  const setStatus = (value: string[]) => {
    setStatusValue(value);
  };
  const setLiveOnly = (live: boolean) => {
    setStatusValue(live ? [liveLabel] : []);
  };
  return (
    <LiveState.Provider value={{ status, setStatus, setLiveOnly }}>
      <input type="hidden" name="live" value={liveParamFor(status)} />
      {children}
    </LiveState.Provider>
  );
}

export function ShowOnlyLive() {
  const current = useContext(LiveState);
  const schedule = useScheduleFilters();
  if (!current) {
    return null;
  }
  const checked = current.status.length === 1 && current.status[0] === liveLabel;
  return (
    <Checkbox
      label="Show only live"
      checked={checked}
      onChange={(event) => {
        current.setLiveOnly(event.currentTarget.checked);
        schedule();
      }}
    />
  );
}

export function ArticleStatusFilter({ options }: { options: StatusOption[] }) {
  const current = useContext(LiveState);
  const schedule = useScheduleFilters();
  if (!current) {
    return null;
  }
  return (
    <StatusMulti
      name="status"
      label="Status"
      value={current.status}
      options={options}
      onChange={(next) => {
        current.setStatus(next);
        schedule();
      }}
    />
  );
}