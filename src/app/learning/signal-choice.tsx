"use client";

import { Group, Select, Text, ThemeIcon } from "@mantine/core";
import { useState } from "react";
import { StatusPill } from "../status-pill";
import { LearningSignal, learningSignalLabels, learningSignalTone } from "../../terms";

const options = Object.values(LearningSignal).map((signal) => ({
  value: signal,
  label: learningSignalLabels[signal],
}));

function signalPill(signal: LearningSignal) {
  return <StatusPill tone={learningSignalTone(signal)} size="sm">{learningSignalLabels[signal]}</StatusPill>;
}

export function SignalChoice({
  name,
  label,
  calculated,
  enforced,
}: {
  name: string;
  label: string;
  calculated: LearningSignal;
  enforced: LearningSignal;
}) {
  const [value, setValue] = useState(enforced);
  const recommendation = value === calculated ? "system recommendation" : `recommended: ${learningSignalLabels[calculated]}`;
  return (
    <Group gap="xs" wrap="nowrap">
      <Select
        id={`signal-${name.replaceAll(":", "-")}`}
        name={name}
        aria-label={label}
        data={options}
        value={value}
        allowDeselect={false}
        withAlignedLabels
        w={210}
        leftSection={signalPill(value)}
        leftSectionWidth={148}
        leftSectionPointerEvents="none"
        styles={{ input: { color: "transparent" } }}
        renderOption={({ option }) => signalPill(option.value as LearningSignal)}
        onChange={(next) => {
          if (next) {
            setValue(next as LearningSignal);
          }
        }}
      />
      <Group gap={4} wrap="nowrap">
        {value === calculated ? (
          <ThemeIcon size={14} color="green" variant="transparent" aria-hidden>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l5 5L20 7" />
            </svg>
          </ThemeIcon>
        ) : (
          <ThemeIcon size={14} color="yellow" variant="transparent" aria-hidden>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3.5 2.5 20.5h19L12 3.5z" />
              <path d="M12 9v5" />
              <path d="M12 17h.01" />
            </svg>
          </ThemeIcon>
        )}
        <Text size="sm">{recommendation}</Text>
      </Group>
    </Group>
  );
}
