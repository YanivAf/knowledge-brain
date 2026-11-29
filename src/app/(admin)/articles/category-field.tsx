"use client";

import { Combobox, InputBase, useCombobox } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { readableDisabledField } from "./locked-field";

export function CategoryField({
  id,
  category,
  suggestions,
  disabled = false,
}: {
  id: string;
  category: string;
  suggestions: string[];
  disabled?: boolean;
}) {
  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
  });
  const [options, setOptions] = useState(suggestions);
  const [value, setValue] = useState(category);
  const [search, setSearch] = useState(category);
  const hidden = useRef<HTMLInputElement>(null);
  const ready = useRef(false);
  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    hidden.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);
  const trimmed = search.trim();
  const exactOptionMatch = options.some((item) => item === search);
  const visible = exactOptionMatch ? options : options.filter((item) => item.toLowerCase().includes(trimmed.toLowerCase()));
  const canCreate = trimmed.length > 0 && !options.some((item) => item.toLowerCase() === trimmed.toLowerCase());

  return (
    <>
      <Combobox
        store={combobox}
        readOnly={disabled}
        onOptionSubmit={(chosen) => {
          const typed = chosen === "$create" ? trimmed : chosen;
          const existing = options.find((item) => item.toLowerCase() === typed.toLowerCase());
          const next = existing ?? typed;
          if (!existing) {
            setOptions((current) => [...current, next]);
          }
          setValue(next);
          setSearch(next);
          combobox.closeDropdown();
        }}
      >
        <Combobox.Target>
          <InputBase
            id={id}
            label="Category"
            description="One category. Choose an existing one, or type a new one."
            placeholder="Choose a category"
            rightSection={disabled ? null : <Combobox.Chevron />}
            rightSectionPointerEvents="none"
            value={search}
            disabled={disabled}
            styles={disabled ? readableDisabledField : undefined}
            onChange={(event) => {
              if (disabled) return;
              combobox.openDropdown();
              combobox.updateSelectedOptionIndex();
              setSearch(event.currentTarget.value);
            }}
            onClick={() => {
              if (!disabled) combobox.openDropdown();
            }}
            onFocus={() => {
              if (!disabled) combobox.openDropdown();
            }}
            onBlur={() => {
              combobox.closeDropdown();
              setSearch(value);
            }}
          />
        </Combobox.Target>
        <Combobox.Dropdown>
          <Combobox.Options>
            {visible.map((item) => (
              <Combobox.Option value={item} key={item}>
                {item}
              </Combobox.Option>
            ))}
            {canCreate ? <Combobox.Option value="$create">+ Create {trimmed}</Combobox.Option> : null}
            {visible.length === 0 && !canCreate ? <Combobox.Empty>No categories yet</Combobox.Empty> : null}
          </Combobox.Options>
        </Combobox.Dropdown>
      </Combobox>
      <input ref={hidden} type="hidden" name="category" value={value} />
    </>
  );
}
