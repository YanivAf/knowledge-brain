"use client";

import { Select } from "@mantine/core";
import { ChangeType, changeTypeLabels } from "../../../business/terms";

const options = Object.values(ChangeType).map((type) => ({ value: type, label: changeTypeLabels[type] }));

export function ChangeTypeField() {
  return (
    <Select
      id="changeType"
      name="changeType"
      label="Change type"
      placeholder="Choose a change type"
      data={options}
      allowDeselect={false}
      withAsterisk
    />
  );
}
