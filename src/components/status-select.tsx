"use client";

import { MultiSelect, SegmentedControl, Text } from "@mantine/core";
import { useId } from "react";
import { StatusTone } from "../business/terms";
import { toneColor } from "./status-pill";

export type StatusOption = {
  value: string;
  label: string;
  tone: StatusTone;
};

export function StatusChoice({
  id,
  name,
  label,
  value,
  options,
  onChange,
}: {
  id?: string;
  name?: string;
  label: string;
  value: string;
  options: StatusOption[];
  onChange?: (value: string) => void;
}) {
  const current = options.find((option) => option.value === value);
  const scope = `status-choice-${useId().replaceAll(":", "")}`;
  const labelColor = options.map((option) => {
    const color = toneColor(option.tone);
    const selector = option.value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `.${scope} .mantine-SegmentedControl-control:has(input[value="${selector}"]):not([data-active]) .mantine-SegmentedControl-label { color: var(--mantine-color-${color}-light-color); }`;
  }).join("");
  return (
    <>
      <style>{labelColor}</style>
      <SegmentedControl
        id={id}
        className={scope}
        name={name}
        aria-label={label}
        value={value}
        color={current ? toneColor(current.tone) : undefined}
        data={options.map((option) => ({ value: option.value, label: option.label }))}
        onChange={(next) => onChange?.(next)}
      />
    </>
  );
}

export function StatusMulti({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  value: string[];
  options: StatusOption[];
  onChange: (value: string[]) => void;
}) {
  const scope = `status-multi-${useId().replaceAll(":", "")}`;
  const pillColor = value.map((item, index) => {
    const option = options.find((choice) => choice.value === item);
    const color = toneColor(option?.tone ?? StatusTone.Neutral);
    return `.${scope} .mantine-MultiSelect-pill:nth-child(${index + 1}) { background: var(--mantine-color-${color}-light); color: var(--mantine-color-${color}-light-color); }`;
  }).join("");
  return (
    <>
      {pillColor.length > 0 ? <style>{pillColor}</style> : null}
      {value.map((item) => <input key={item} type="hidden" name={name} value={item} />)}
      <MultiSelect
        className={scope}
        aria-label={label}
        data={options.map((option) => ({ value: option.value, label: option.label }))}
        value={value}
        clearable
        withAlignedLabels
        renderOption={({ option }) => {
          const match = options.find((item) => item.value === option.value);
          return <Text span c={match ? toneColor(match.tone) : undefined} size="sm">{option.label}</Text>;
        }}
        onChange={onChange}
        miw={200}
      />
    </>
  );
}
