# 3. Use Mantine for the interface

Date: 2026-11-26

## Status

Accepted

## Context

The screens are styled by hand. The library is a table with a filter on each column. Review is a wizard: one suggestion at a time, adopt or ignore, then a full-document edit, and a new article version only when that document is saved. Customer mode is a short chat. Those patterns already exist in a component library. Hand-built CSS does not keep the same keyboard, focus, and layout behavior.

Next.js, SQLite, and LangGraph stay as recorded in [decision 2](0002-local-typescript-process-sqlite-and-langgraph.md). This record does not replace that one. Mantine draws the screens. It does not store articles, call the model, or order a graph.

## Decision

Use [Mantine](https://mantine.dev/) for the interface. Screens use its AppShell, navigation, table, inputs, buttons, and stepper. A screen does not invent a second visual style for a control Mantine already provides. Customer chat is composed from those controls. The suggestion diff stays the text comparison it is now. It is not a Mantine widget.

## Consequences

Later screens start from a Mantine control. Replacing Mantine, or styling a control from scratch when Mantine already has it, replaces this record.

Reverting the commit that adds the dependency removes the package and the screen code. It does not change the SQLite file. Nothing is migrated.
