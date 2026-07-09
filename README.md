# SheetKit

A fully client-side spreadsheet utility. All file parsing and processing happens in the browser — files never leave your machine.

## Tools

| Tool | Status | Description |
|------|--------|-------------|
| Column Remapper | ✅ | Map source columns to a custom output schema with per-column transforms |
| Column Picker | ✅ | Select, reorder, and rename columns |
| Header Normaliser | ✅ | Standardise header casing (snake_case, camelCase, UPPER_SNAKE, etc.) |
| Trimmer / Normaliser | ✅ | Strip whitespace and apply case transforms to cell values |
| File Merger | ✅ | Combine multiple CSV/XLSX files into one |
| CSV / XLSX Converter | ✅ | Convert between formats instantly |
| File Comparator | ✅ | Diff two files using configurable column mappings and primary keys |
| Deduplicator | ✅ | Remove or flag duplicate rows by key columns |
| Empty Row / Column Remover | ✅ | Strip entirely blank rows or columns |
| File Splitter | ✅ | Split a file by row count or target number of files |
| Column Populator | ✅ | Populate columns using composable, reusable lookup rules |
| Column Stats | 📋 | Count, unique values, min/max, frequency distribution |
| Pivot Summary | 📋 | Group and aggregate rows |
| Row Filter | 📋 | Keep or exclude rows by condition |
| Find & Replace | 📋 | Bulk find and replace cell values |
| Type Enforcer | 📋 | Force columns to a specific data type |

✅ Implemented · 🚧 In development · 📋 Planned

## Tech stack

- React 19 · TypeScript · Vite
- Tailwind CSS 3
- SheetJS (xlsx) for CSV/XLSX parsing

## Getting started

```bash
npm install
npm run dev
```

## Commands

```bash
npm run dev       # Start dev server with HMR
npm run build     # Type-check then bundle for production
npm run lint      # ESLint across all files
npm run preview   # Serve the production build locally
```

There is no test suite. Sample input files and expected outputs for all implemented tools are in [`test-data/`](test-data/).

## Docker

A pre-built image is published to the GitHub Container Registry on every push to `main` and on every tagged release.

### Quick start

```bash
docker run -d -p 5370:80 --name sheetkit --restart unless-stopped ghcr.io/bulaya-ute/sheetkit:latest
```

Then open [http://localhost:5370](http://localhost:5370). Swap `5370` for any port you prefer.

### Specific version

```bash
docker run -d -p 5370:80 --name sheetkit --restart unless-stopped ghcr.io/bulaya-ute/sheetkit:0.1.0
```

### Build from source

```bash
docker build -t sheetkit .
docker run -d -p 5370:80 --name sheetkit sheetkit
```

### Portainer

**Using a Stack (recommended):**

1. In Portainer, go to **Stacks → Add stack**.
2. Name it `sheetkit`.
3. Paste the contents of [`docker-compose.yml`](docker-compose.yml) into the web editor (or point it at this repository's URL).
4. Click **Deploy the stack**.
5. SheetKit will be available on port `5370`. Edit the host port in the compose file before deploying if needed.

**Using a Container manually:**

1. Go to **Containers → Add container**.
2. Set **Image** to `ghcr.io/bulaya-ute/sheetkit:latest`.
3. Under **Network ports**, publish container port `80` to host port `5370`.
4. Under **Restart policy**, select **Unless stopped**.
5. Click **Deploy the container**.

## Documentation

- [`docs/tools.md`](docs/tools.md) — detailed description of each tool
- [`docs/roadmap.md`](docs/roadmap.md) — locked-in planned changes and upcoming features
- [`docs/column-populator-design.md`](docs/column-populator-design.md) — full design spec for the Column Populator tool
- [`CLAUDE.md`](CLAUDE.md) — developer guidance and codebase architecture (for Claude Code)
