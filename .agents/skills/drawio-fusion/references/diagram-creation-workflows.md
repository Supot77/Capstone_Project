# draw.io v33.0.1 Fusion Creation, Layout & Sequence Workflows

Practical recipes observed on `https://app.diagrams.net/` (`draw.io v33.0.1`, Fusion UI).

---

## 1. Code-to-Diagram (`Insert -> Mermaid, PlantUML or SQL`)

A single shared dialog adapts its editor and examples to the selected **Language** radio (`Mermaid`, `PlantUML`, `SQL`; remembers the last choice):

### Mermaid
- **Format**: `Diagram` (**default**, converts to native editable mxGraph shapes and connectors) vs `Image`.
- **Built-in Examples (12)**: `Flowchart`, `Sequence`, `Class`, `State`, `Entity relation`, `Gantt`, `Pie chart`, `Mindmap`, `Timeline`, `Kanban board`, `Architecture`, `User journey`.
- **Controls**: Code editor (`textbox "Mermaid"`), live `Preview` (`click to enlarge`), `Help (https://www.drawio.com/docs/manual/mermaid/)`, `Cancel`, `Insert`.
- **Best practice for ER / Class / Sequence**:
  1. Start from verified Mermaid code (e.g. from `docs/diagrams/2026-12-16-system-er-class-sequence-blueprint.md`), keeping each page focused so labels stay readable.
  2. Keep **`Format: Diagram`** checked so you can freely drag lifelines, adjust spacing, restyle colors, and export clean SVG/PNG/PDF afterward.
  3. Inspect `Preview` before clicking `Insert`.

### PlantUML
- **Format**: `Diagram` (default, native editable shapes) vs `Image`.
- **Built-in Examples (8)**: `Sequence`, `Use case`, `Class`, `Activity`, `Component`, `State`, `Mindmap`, `Gantt`.
- **Syntax**: Standard `@startuml ... @enduml` block (supports `skinparam`).

### SQL
- Always converts SQL `CREATE TABLE ...` DDL into **native ER table shapes** (no `Image` format toggle).
- **Built-in Examples (3)**: `Online shop`, `Blog`, `School`.
- Ideal when generating ER diagrams directly from PostgreSQL schema DDL.

---

## 2. AI Generation (`Insert -> Generate...`)

- Opens an inline right-sidebar AI chat panel (replaces `Format`; click `Back to Format` when finished).
- Prompt hint: *"Describe your diagram · Write what to draw, then insert the result. Attach the page or the selection to change it."*
- Controls:
  - Prompt textbox
  - **`Attach` (`+`)**: `File`, `Page`, `Selection` (attach the current page or selected shapes to refine an existing diagram)
  - **`Dictate`** microphone button
  - **`Send`** button
  - `New chat` in the header to reset context.

---

## 3. Text Outline & CSV Import

### `Insert -> Text or outline` ("From text" dialog)
- Paste indented lines/lists and select **Type**:
  `List`, `Table`, `Diagram`, `Circle`, `Horizontal flow`, `Vertical flow`, `Vertical tree`, `Horizontal tree`, `Radial tree`, `Balloon tree`, `Mindmap`.
- 11 built-in examples (`Kanban board`, `Project plan`, `Concept map`, `Release cycle`, `Build pipeline`, `Support process`, `Org chart`, `Sitemap`, `Cloud services`, `App screens`, `Brainstorm`).
- Keep **`Editable`** checked (default) so inserted nodes are normal shapes.

### `Insert -> Spreadsheet (CSV)` ("CSV" dialog)
- Paste tabular CSV plus `##` comments and `#` directives (`# label:`, `# style:`, `# parentstyle:`, `# namespace:`, `# connect:`, etc.).
- 2 built-in examples (`Org chart`, `Process`), live `Preview`, `Help (https://www.drawio.com/blog/insert-from-csv)`, `Import`.

---

## 4. Smart Arrange, Tidy Up & Diagram Styling

### `Arrange my diagram...` & `Tidy up...` (`More -> Arrange`)
Note: `Tidy up...` and `Style my diagram...` are disabled on an empty page and become enabled once shapes exist.

- Both open the right-hand **`Arrange my diagram`** panel (`Back to Format` returns):
  - **Live diagnostics**: Reports overlap/crossing status (e.g., `"In the selection · 6 shapes overlap"` or `"No crossings or overlaps"`).
  - **`Tidy up`** card (marked `Suggested`, previews move count e.g. `54 shapes moved` + `Details`).
  - **11 layout cards**: `Flow, top to bottom`, `Flow, left to right`, `Tree, top to bottom`, `Tree, left to right`, `Org chart`, `Radial tree`, `Mindmap`, `Balloon tree`, `Spread out`, `Circle`, `Connectors only`.
  - **Spacing**: `Compact`, `Normal` (default), `Airy`.

### `Layout settings...` & `Layout` (`More -> Arrange`)
- **`Layout settings...`**: `Arrange as` (9 modes), `Spacing` (`Compact | Normal | Airy`), `Direction` (`↓ | → | ↑ | ←`), `Between shapes` (`30 pt`), `Between levels` (`30 pt`), `Connectors` (`Right angles | Straight | Keep existing style`), `Corners` (`Keep existing style | Sharp | Rounded | Curved`), `Resize shapes to fit their labels`, `Keep position on the drawing canvas`, `Edit as JSON`.
- **`Layout` submenu**: `Run last layout (Ctrl+Alt+T)`, `Edit layout...`, `Edit outline...`, `Orthogonal routing...`, `Parallels...`.

### One-Click Diagram Styling (`Diagram` tab & `Style my diagram...`)
- **`Diagram` tab**:
  - *Style toggles*: `Rounded`, `Sketch`, `Shadow`
  - *Automatic*: `Style my diagram automatically`, `Keep my colors`
  - *Theme*: `Calm`, `Default`, `Tonal`, `Warm`, `Outline`, `Contrast`, `Night`, `Bold`, `Mono`
  - *Classic colors*: `Sand`, `Teal`, `Navy`, `Sage`, `Cream`, `Blush`, `Aqua`, `Coral`, `Apricot`, `Sky`
- **`Page` tab -> `Automatic default style`**: Gives newly added shapes soft colors by kind automatically.

---

## 5. Sequence, ER & Class Diagram Tips in Fusion

### Sequence Diagrams
- **Native UML Sequence shapes** (enabled `UML` library, 65 shapes):
  `Lifeline`, `Actor Lifeline`, `Boundary Lifeline`, `Entity Lifeline`, `Control Lifeline`, `Frame`, `Destruction`, `Found Message`, `Synchronous Invocation`, `Self Call`, `Callback`, `Activation Bar`, `Found Message 1`, `Found Message 2`, `Message`, `Return`.
- **Extended shapes**: Enable `UML 2.5` (155 shapes) under `Libraries -> Software`, or search `"lifeline"` in `Search shapes` (`Lifelines`, `Lifeline Continuation`, `Lifeline State Invariant`).
- **Fast Sequence workflow**: Draft in Mermaid `sequenceDiagram` (or PlantUML) -> `Insert -> Mermaid, PlantUML or SQL` (`Format: Diagram`) -> fine-tune lifeline spacing, `alt`/`opt`/`loop` frames, and `Diagram` Theme.
- **Mermaid Sequence `Lifeline` stroke quirk**: Under Fusion v33.0.1 + `Automatic default style`, Mermaid `sequenceDiagram` imports `Participant` lifeline shapes with `Line -> Pattern: Solid (2 pt)` (so vertical lifelines render solid, while `-->>` return arrows and `alt`/`loop` `UML frame` boxes render `Dashed`). Check whether strict UML dashed lifelines (`Pattern: Dashed`) are required before final export.

### Multi-Page Consistency (e.g., `ER` / `Class` / `Sequence` tabs)
- Match font family/size across tabs (e.g., `ER` tab uses `Monospace` `12 px` with `#1B1F24` light-mode font color, `Grid: 10 pt`, `Page view: ON`).
- Avoid running `Tidy up` on carefully hand-aligned Chen ER attribute clusters without reviewing `Details` or duplicating the page (`Page Options -> Duplicate page`) first.
- Check `Page -> More options -> Adaptive colors` and preview in `Light` appearance (`More -> Appearance -> Light`) before exporting final images/PDFs for reports or slides.
