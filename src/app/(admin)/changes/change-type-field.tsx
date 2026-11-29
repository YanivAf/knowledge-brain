"use client";

import { Select } from "@mantine/core";
import { useState } from "react";
import { ChangeType, changeTypeLabels } from "../../../business/terms";

const options = Object.values(ChangeType).map((type) => ({ value: type, label: changeTypeLabels[type] }));

export function ChangeTypeField() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <>
      <Select
        id="changeType"
        label="Change type"
        placeholder="Choose a change type"
        data={options}
        value={value}
        allowDeselect={false}
        required
        onChange={setValue}
      />
      <input
        name="changeType"
        value={value ?? ""}
        required
        tabIndex={-1}
        aria-hidden="true"
        onChange={() => {}}
        style={{ position: "absolute", width: 1, height: 1, padding: 0, margin: "-1px", overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0 }}
      />
    </>
  );
}
