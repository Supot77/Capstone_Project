# draw.io v33.0.1 Fusion UI Map & Automation Reference

Verified on `https://app.diagrams.net/` (`draw.io Version 33.0.1`, Fusion UI: `geSimple geSimpleModern geSmShell geSmCompactTop geDarkMode geSmPanelDocked geSmShapesOpen`).

---

## 1. Layout Zones & Keyboard Shortcuts

| Zone | Controls & Shortcuts | Notes |
| :--- | :--- | :--- |
| **Top-left bar** | `File`, Document Title (click to `Rename`) + Save status (`Last change ... ago`), `Shapes` toggle (`Ctrl+Shift+K`), `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`) | Switching pages records `mxChangePage` in `mxUndoManager` (enables `Undo`). |
| **Center Tools pill** | `Select (V)`, `Interact (H)`, `Shape (D)`, `Connector (C)`, `Text (A)`, `Insert (+)` | Core drawing & creation entry point. |
| **Top-right bar** | `Search` (`/`), `Comments`, `Format` toggle (`Ctrl+Shift+P`), `More` (`...`), `Share` | `Share` menu: `Share...`, `Publish...`, `Export...`, `Presentation mode...`, `Explore...`, `Follow me`, `Bring everyone to me`, `Accounts...`. |
| **Left Shapes sidebar** | `Search shapes`, `Scratchpad`, `General` (45 shapes), collapsed libraries (`Misc`, `Advanced`, `Basic`, `Arrows`, `Flowchart`, `Entity relation`, `UML`), `Libraries` button | `Libraries` opens an inline sidebar browser (`Enabled`, `Standard`, `In this diagram`, `Software`, `Networking`, `Business`, `Other`, `Open library`). |
| **Right Format sidebar** | Header switcher (`Page v` / `Shapes <N>`), `Nothing selected` badge, `Close`; tabs depend on selection | Swaps in place for `Generate`, `Arrange my diagram`, `More options`, etc. (`Back to Format` returns). |
| **Bottom-left page bar** | `All pages`, page tabs (active tab has `Options` dropdown: `Open in new window`, `Duplicate page`, `Move`, `Rename page...`, `Remove page`), `+` (`Insert page`) | Multi-page `.drawio` files store one `<diagram>` per tab. |
| **Bottom-right zoom bar** | `Zoom out`, `Zoom (%)` combobox (`Reset view`, `Fit window`, `25%`–`400%`, `Fit page width`, `Fit page`, `Two pages`, `Custom...`), `Zoom in`, `Fit window (Ctrl+Shift+H)` | — |

---

## 2. `File` and `More (...)` Menus

### `File` Menu
`New...`, `My diagrams...`, `Open from`, `Open recent`, `Save (Ctrl+S)`, `Synchronize (Alt+Shift+Y)`, `Rename...`, `Make a copy...`, `Move to folder...`, `Open Folder...`, `Open file...`, `Versions`, `Properties...`, `Export...`, `Embed`, `Import from`, `Libraries`, `Print... (Ctrl+P)`, `Close`.

### `More (...)` Menu
- **Top-level quick controls**:
  - `Appearance`: `Light`, `Dark`, `Automatic`
  - Show toggles: `Shapes`, `Format`, `Tool rail`, `Ruler`
  - `Zoom (100%)`, `Settings...`, `Switch to Classic UI`
- **`Edit` submenu**:
  `Undo`, `Redo`, `Cut`, `Copy`, `Copy as image`, `Copy as SVG`, `Paste`, `Duplicate`, `Delete`, `Select all/shapes/connectors/none`, `Find/replace`, `Edit diagram...`, `Edit style...`, `Edit data...`, `Edit link...`, `Open link`, `Edit tooltip/note/geometry/polygon/connection points`, `Copy/Paste style`, `Copy/Paste text style`, `Set/Clear default style`, `Automatic default style`, `Lock/unlock`.
- **`View` submenu**:
  `Find/replace`, `Layers (Ctrl+Shift+L)`, `Tags (Ctrl+K)`, `Data`, `Comments`, `Text outline (Alt+Shift+U)`, `Animation`, `Action`, `Outline (Ctrl+Shift+O)`, `Search shapes`, `Scratchpad`, `Show remote mouse cursors`, `Share mouse cursor`, `Read-only`, `Fullscreen`.
- **`Arrange` submenu**:
  `To front/back`, `Bring forward/backward`, `Align`, `Distribute`, `Rotate`, `Group/Ungroup/Remove from group`, `Arrange my diagram...`, `Tidy up...`, `Style my diagram...`, `Layout settings...`, `Layout`, `Clear waypoints`, `Autosize`.
- **`Pages` submenu**:
  `All pages...`, `Sort pages`, `Page groups`, `Delete all`.
- **`Help` submenu**:
  `Search help...`, `Keyboard shortcuts...`, `Quick start video...`, `Get desktop...`, `Support...`, `About draw.io`.

---

## 3. Right Format Panel (Unselected vs Contextual Selection)

### Header Switcher Menu
Clicking `Page v` (or current tool header) switches between:
`Format`, `Arrange my diagram`, `Find/replace`, `Layers`, `Tags`, `Data`, `Comments`, `Animation`, `Action`, `Generate`, `Show tool rail`.

### When Nothing Is Selected (`Page` and `Diagram` tabs)
- **`Page` tab**:
  - *Style*: `Automatic default style` ("New shapes get soft colors by kind"), `Background`, `Image` (`Choose...`, `Remove`).
  - *View*: `Grid`, `Page view`.
  - *Options*: `Connection arrows`, `Connection points`, `Guides`, `Autosave`, `Mathematical typesetting`.
  - *More options* (inline sub-panel): `Paper size` (`US-Letter`/`Legal`/`Tabloid`/`Executive`, `A0`–`A7`, `B4`/`B5`, `16:9`, `16:10`, `4:3`, `Custom`), `Orientation` (`Portrait`/`Landscape`), `Page scale %`, `Adaptive colors`, `Drawing scale`, `Initial view`, `Alt text`, `Data and rules` (`Style rules`, `Data sources`, `Animation`).
- **`Diagram` tab**:
  - *Style*: `Rounded`, `Sketch`, `Shadow` toggles.
  - *Automatic*: `Style my diagram automatically`, `Keep my colors`.
  - *Theme*: `Calm`, `Default`, `Tonal`, `Warm`, `Outline`, `Contrast`, `Night`, `Bold`, `Mono`.
  - *Classic colors*: `Sand`, `Teal`, `Navy`, `Sage`, `Cream`, `Blush`, `Aqua`, `Coral`, `Apricot`, `Sky`.

### When Shapes/Connectors Are Selected (`Style`, `Text`, `Arrange` tabs)
- **Floating canvas mini-toolbar**: `Line`, `Fill`, `Shape`, `Text`, `Arrange`, `More`.
- **Format region name**: `"Format, <count>"` (header `"Shapes <count>"`).
- **`Style` tab**: `Quick styles` (6 pages × 8 presets), `Fill` (swatch, `"Fill color (light)"` hex, screen picker), `Line` (switch, color, width `pt`, `Pattern`: `Solid | Dashed | Dotted`), `Effects` (`Sketch`, `Shadow`, `Glass`, `Multiple`), `More options` (`Opacity, all properties`).
- **`Text` tab**: `Font` selector, `Bold/Italic/Underline/Vertical`, `Font size` (`px`), horizontal/vertical alignment, `Font color` switch + swatch + `"Font color (light)"` hex + picker, `More options` (`Spacing, position, background`).
- **`Arrange` tab**: `Order` (`To front`, `Bring forward`, `Send backward`, `To back`), `Size and position` (`Autosize`, `Width`, `Height`, `Constrain proportions`, `Snap to grid`, `Left`, `Top`), `Align` (6 alignments), `Distribute` (`Horizontal`, `Vertical`, `Spacing` switch), `More options` (`Rotation, flip, actions`).

---

## 4. Browser Automation & DOM Caveats (Fusion v33.0.1)

1. **ARIA-driven menus**: Use `role="menu"`, `role="menuitem"`, `role="menuitemcheckbox"`, `role="menuitemradio"` instead of legacy `.mxPopupMenuItem` selectors.
2. **Inline sub-panels vs dialogs**: `Libraries` (left sidebar) and `More options` / `Generate` / `Arrange my diagram` (right sidebar) swap inline inside their sidebar container instead of opening `.geDialog` modals.
3. **Virtualized XML editor**: `More -> Edit -> Edit diagram...` renders via CodeMirror 6 (`textbox "Edit diagram"`). Off-screen lines are virtualized out of the DOM, so `innerText()` or `inputValue()` returns partial XML. Use the **`Copy`** button (or paste/import full `.drawio` files via `File -> Import from`).
4. **Adaptive dark-mode color semantics**: Hex fields labeled `"Fill color (light)"` and `"Font color (light)"` hold the canonical light-mode colors while Fusion Dark Mode adapts display contrast dynamically on screen.
5. **Non-destructive verification**: Check `Undo (Ctrl+Z)` / `Redo (Ctrl+Y)` and shape/connector counts before and after inspection; remember that switching page tabs pushes `mxChangePage` onto `mxUndoManager`.
