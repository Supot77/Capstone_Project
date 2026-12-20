---
name: drawio-fusion
description: >-
  Work effectively with the new draw.io v33.0.1+ Fusion web UI (app.diagrams.net)
  for creating, importing, arranging, styling, and automating diagrams. Use this
  skill whenever the user asks to work on a live draw.io / diagrams.net tab,
  generate or import Mermaid, PlantUML, SQL, CSV, or outline diagrams into
  draw.io, build ER / Class / Sequence diagrams in draw.io Fusion, apply Fusion
  smart layout or themes, or automate draw.io Fusion via the browser subagent.
---

# draw.io Fusion (v33.0.1+) Skill

Operational knowledge base learned directly from `https://app.diagrams.net/` (**draw.io Version 33.0.1**, **Fusion** UI). Use this skill both when guiding a user through the new draw.io UI and when delegating live draw.io browser tasks to the `browser` subagent.

## When to Use Which Creation Path

Choose the fastest lossless entry point for the task:

1. **Mermaid / PlantUML / SQL -> Native Editable Diagram (Recommended for ER, Class, Sequence, Flow):**
   - Path: Center pill **`Insert` (`+`)** -> **`Mermaid, PlantUML or SQL`**
   - Keep **Format** = **`Diagram`** (default) so draw.io converts code into **native editable mxGraph shapes and connectors** (NOT static `Image`).
   - SQL DDL (`CREATE TABLE ...`) always converts directly to native ER table shapes.
   - Best when an architecture blueprint already has Mermaid/PlantUML/SQL (e.g., [2026-12-16-system-er-class-sequence-blueprint.md](../../../docs/diagrams/2026-12-16-system-er-class-sequence-blueprint.md)).
2. **Natural-Language Prompt -> AI Diagram:**
   - Path: **`Insert` (`+`)** -> **`Generate...`** (or Format header switcher `Page v` -> `Generate`).
   - Opens an inline right-sidebar AI chat panel; supports attaching `File`, current `Page`, or `Selection` via `Attach (+)` to create or modify diagrams iteratively.
3. **Structured List / Outline / CSV:**
   - **`Insert` -> `Text or outline`** ("From text"): 11 layouts (`List`, `Table`, `Diagram`, `Circle`, `Horizontal/Vertical flow`, `Vertical/Horizontal/Radial/Balloon tree`, `Mindmap`), `Editable` checked by default.
   - **`Insert` -> `Spreadsheet (CSV)`**: Supports `##` comments and `# label:`, `# style:`, `# parentstyle:`, `# namespace:`, `# connect:` directives.
4. **Manual Precision Diagramming (especially UML Sequence):**
   - Ensure `UML` library (65 shapes) is expanded in the left `Shapes` panel (or enable `UML 2.5`, 155 shapes, via `Libraries` -> `Software`), or search `"lifeline"` in `Search shapes`.
   - Use **`Diagram`** tab -> `Automatic` / `Theme` or **`Page`** tab -> `Automatic default style` to keep new shapes visually coherent.
5. **Direct XML Editing / External `.drawio` Import:**
   - **`More` (`...`) -> `Edit` -> `Edit diagram...`** for page-level `<mxGraphModel>` XML, or **`File` -> `Import from`** for full multi-page `.drawio` files.

## Core Fusion UI & Browser Automation Rules

When operating or instructing the `browser` subagent on `app.diagrams.net` Fusion UI:

- **Menu structure changed from Classic UI:** Top menu bar is collapsed into **`File`** (top-left), the center **Tools pill** (`Select V`, `Interact H`, `Shape D`, `Connector C`, `Text A`, `Insert +`), and **`More` (`...`)** (top-right, containing `Appearance`, `Edit`, `View`, `Arrange`, `Pages`, `Help`, and `Switch to Classic UI`).
- **Use ARIA selectors, not legacy classes:** Fusion menus use `role="menu"`, `role="menuitem"`, `role="menuitemcheckbox"`, and `role="menuitemradio"` (not legacy `.mxPopupMenuItem`).
- **Contextual Format panel:** With nothing selected, the right panel shows **`Page`** and **`Diagram`** tabs (`Nothing selected`). Selecting ≥1 shape/connector changes the region name to `"Format, <N>"` (`"Shapes <N>"`) and reveals **`Style`**, **`Text`**, and **`Arrange`** tabs plus a floating mini-toolbar (`Line`, `Fill`, `Shape`, `Text`, `Arrange`, `More`).
- **Inline sub-panels instead of modals:** `Libraries`, Format `More options`, `Generate`, and `Arrange my diagram` render inline inside the sidebars; exit right-sidebar tools with **`Back to Format`**.
- **CodeMirror 6 XML caveat:** `Edit diagram...` uses a virtualized CodeMirror 6 editor (`textbox "Edit diagram"`), so `innerText()`/`inputValue()` omit off-screen XML lines. Use the dialog's **`Copy`** button to read full XML, or replace/import via clipboard or `File -> Import from`.
- **Dark Mode & Adaptive Colors:** Fusion Dark Mode (`Appearance: Automatic` / `Dark`) auto-adapts colors (`Fill color (light)` / `Font color (light)` store light-mode hex while rendering dark-mode contrast on screen). Verify `Page -> More options -> Adaptive colors` and export appearance before sharing PNG/PDF.
- **Undo/Autosave awareness:** Even switching page tabs (`ER` / `Class` / `Sequence`) records `mxChangePage` in `mxUndoManager` (enabling `Undo`) and updates Google Drive `Autosave`. Avoid accidental page switches during read-only checks unless needed, and always verify canvas shape/connector counts afterward.

## Detailed References

Read these bundled references when needed:
- [references/fusion-ui-map.md](./references/fusion-ui-map.md) — Complete Fusion v33.0.1 UI layout, menus, keyboard shortcuts, Format tabs, and DOM/automation notes.
- [references/diagram-creation-workflows.md](./references/diagram-creation-workflows.md) — Step-by-step workflows for Mermaid/PlantUML/SQL, `Generate...`, `Text or outline`, `CSV`, `Arrange my diagram` / `Tidy up`, and Sequence/ER/Class best practices.
