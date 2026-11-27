"use client";

import { Checkbox } from "@mantine/core";
import { useRef } from "react";

export function HideResolved({ hidden }: { hidden: boolean }) {
  const value = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={value} type="hidden" name="hideResolved" defaultValue={hidden ? "1" : "0"} />
      <Checkbox
        key={hidden ? "hide" : "show"}
        label="Hide resolved"
        defaultChecked={hidden}
        onChange={(event) => {
          if (value.current) {
            value.current.value = event.currentTarget.checked ? "1" : "0";
          }
        }}
      />
    </>
  );
}
