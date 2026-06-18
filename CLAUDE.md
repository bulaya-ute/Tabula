# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server with HMR
npm run build     # Type-check (tsc -b) then bundle for production
npm run lint      # ESLint across all files
npm run preview   # Serve the production build locally
```

There is no test suite.

## Architecture

SheetKit is a **fully client-side** spreadsheet utility app — all file parsing and processing happens in the browser with no backend. Files never leave the user's machine.

### Navigation model

`App.tsx` drives navigation with a single `view` string state (no router). The home screen renders `ToolGrid`; selecting a tool sets `view` to the tool's `id` and renders that tool's component. Tools with `stub: true` show an `UnderConstructionModal` instead of a real component.

### Adding a new tool

1. Create `src/tools/YourTool.tsx` as a self-contained React component.
2. Register it in `src/tools/index.tsx` by adding an entry to the `TOOLS` array with a unique `id`, `name`, `description`, `category`, `keywords`, `icon`, and `component`. Omit `component` and add `stub: true` to placeholder tools not yet built.

### Core data flow

All file I/O is centralised in `src/lib/utils.ts`:

- **`readFile(file)`** — parses CSV or XLSX via SheetJS and returns a `FileData` object: `{ file, headers: string[], rows: CellValue[][], rowCount }`. Only the first sheet is read.
- **`download(aoa, filename, format)`** — converts a `CellValue[][]` (array-of-arrays, always with headers as row 0) back to XLSX or CSV and triggers a browser download.

The `CellValue[][]` / `aoa` format is the internal representation passed between processing functions and the download helper. The `FileData` type (defined in `src/types/index.ts`) is the standard shape for parsed file state held in tool components.

### UI patterns

Tools are built as step-by-step flows using `StepCard` (collapsible/hidden until previous step is complete). File upload uses `DropZone` (single file) or `MultiDropZone` (multiple files). Output format is chosen with `FormatSelector` (`xlsx` | `csv`). Toast notifications come from `useToast()` (provided by `ToastContext`).

### Styling

Tailwind CSS 3 with dark mode via the `dark:` variant. Dark mode is toggled by adding/removing the `dark` class on `<html>`, persisted to `localStorage` as `tb-theme`.

### Rules Library / Column Populator

The Column Populator tool (`src/tools/ColumnPopulator.tsx`) is built on a global, persisted rules engine rather than being self-contained like other tools:

- **Storage & state**: `RulesProvider` (`src/context/RulesContext.tsx`) holds the `UserRule[]` library in state and persists it to `localStorage` under `sk-rules-library`, versioned by `RULES_SCHEMA_VERSION` (`src/types/rules.ts`) — a mismatch wipes the library rather than migrating it.
- **Rule shape**: a `UserRule` is an ordered list of `RuleStep`s (trim/case transforms, round, read a column, row/col index, fuzzy/levenshtein lookup match against another uploaded file, fetch-by-index, or a nested reference to another rule via `rule_ref`). Steps can leave fields `null` to become "promoted args" — unbound parameters that must be supplied (or further promoted) at the point the rule is used.
- **Execution**: `src/lib/rulesEngine.ts` is the engine — `execRule`/`execStep` run a rule's steps against a per-row `ExecCtx` (current file headers/row, lookup files keyed by alias, all rules for resolving `rule_ref`), and `applyAssignments` maps each output column to a rule + seed value across all rows. `getPromotedArgs` recurses through `rule_ref` chains to collect every still-unbound arg; `wouldCreateCycle` guards against rules referencing each other recursively.
- **Cross-tool reuse**: because the library lives in `RulesContext` at the app level (not inside the tool component), rules built in one Column Populator session persist across tools/reloads and are edited via `RulesLibrary.tsx`.
- Fuzzy/levenshtein scoring used by `lookup_match` lives in `src/lib/matching.ts`.

### Docs

- `docs/tools.md` — per-tool functional descriptions
- `docs/roadmap.md` — locked-in planned features
- `docs/column-populator-design.md` — full design spec for the rules engine above
- `test-data/` — sample inputs/expected outputs per tool, used for manual verification (no automated test suite)
