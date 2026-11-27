# Design system

Measurements below come from the retained PDF, not an original PowerPoint or Google Slides theme. Page numbers are one-based PDF page numbers. Visual inspection takes precedence over invisible PDF bounding rectangles.

## Canvas, color, and anchors

| Token | Observed source value | Use |
|---|---|---|
| Canvas | 720 × 405 pt, 16:9 | Native 10 × 5.625 in slide, or scale uniformly |
| Background | `#FFFFFF` | All 14 pages |
| Primary accent | `#4FCCFF` | Titles, numeric emphasis, table rules, workflow outlines |
| Body | `#000000` | Descriptions and labels |
| Footer | `#595959` | Small page number at bottom right |
| Secondary accents | Chart-specific | Preserve class/series meaning; these are not global brand colors |

Most title text boxes start around `(31.7, 22.4)` source points with height 63. Their visible left text edge is about x38.5 after inset. The box origin is about 4.4% from the left and 5.5% from the top; the visible text edge is about 5.3% from the left. Text glyph bounds differ from text-box placement, especially with Noto Sans Thai. Use these as anchors and compare a render rather than treating glyph bounds as slide-object geometry.

The content usually starts at y85–110 and extends to about y360. The footer's visible glyphs are around x692–698, y378–381. Full-width tables and screenshots sometimes use narrower margins. Keep a single unobstructed page number and a safe gutter above it. The source occasionally breaks that rule; see the evidence guide.

## Typography measured in the PDF

Noto Sans Thai regular/bold provides most titles and Thai-capable text. Arial appears in subtitles, workflow labels, tables, and footers. Embedded names such as `MUFUZY+NotoSansThai-Regular` contain a PDF subset prefix; the family is **Noto Sans Thai**. Do not use the subset string as a font family.

| Role | Source size, weight | Source pages |
|---|---|---|
| Cover category | 40 pt bold | 1 |
| Cover project title | 30 pt bold | 1 |
| Cover authors | 18 pt regular | 1 |
| Cover adviser | 16 pt bold | 1 |
| Standard slide title | 40 pt regular | 2–13 |
| Secondary heading | 27 pt regular | 8 |
| Explanation heading / failure statement | 20 pt bold | 2, 11 |
| Dataset subtitle | 18 pt Arial | 3–4 |
| General body and metrics | 14–15 pt regular, selective bold | 2, 7, 9, 12–13 |
| Specifications | 12 pt | 8 |
| Dense table body / header | 11 pt / 13 pt bold | 10 |
| Architecture callouts | 11–13 pt | 5 |
| Page number | 10 pt | 1–14 |
| Closing | 50 pt bold | 14 |

These sizes describe editable text embedded in the PDF. They do not establish the sizes of text baked into chart images, architecture images, or screenshots.

### Scaling to another physical slide size

Let `s = output_width_in_points / 720`; use the same `s` for positions, dimensions, and font sizes. A 13⅓ × 7.5 in widescreen slide has 960 × 540 points and `s = 4/3`. A source 40 pt title becomes about 53.3 pt, and a 14 pt body becomes about 18.7 pt. Tools using pixels need the equivalent uniform coordinate transform; keep the same relative visual sizes.

Use Noto Sans Thai when installed or supplied. Do not extract and redistribute font files from the PDF. If unavailable, choose an available Thai-capable sans serif with comparable proportions, state the substitution, and recheck wrapping and Thai combining marks. Sarabun is one possible available fallback; its metrics differ and require visual review.

## Visual character

- Flat white canvas and open composition. No colored title band, ornamental border, gradients, drop shadows, navigation bar, or repeated card grid appears as a deck-wide system.
- Large cyan topic headings are consistently left aligned. The cover uses bold cyan metadata; most content slides use regular-weight headings.
- One dominant chart, diagram, table, or evidence group occupies the body. Paired plots and screenshot triptychs have a clear shared purpose.
- Photographic cutouts anchor a lower corner or one side. Fruit is cropped partly off the canvas on pages 3–4. These are subject-specific accents, not a repeated fixed logo.
- Table headers are bold and centered on white. Fine cyan horizontal and vertical rules define rows and columns. Body text is left aligned, with bold measurements where useful.
- The workflow uses white rounded nodes with cyan outlines and thin dark arrows. Rounded nodes belong to this flow recipe, not to every slide.
- Chart colors can use purple/green class distinctions or blue/orange series distinctions as appropriate to the new data. Preserve semantic consistency within the new deck.

## Practical adaptations

The following are authoring choices for new content, not measured universal rules from the PDF:

- Aim for one short topic title and one principal visual argument per page.
- Use the source's approximate three explanatory blocks or four metric lines when that content fits; never invent items to fill a pattern.
- Prefer fewer table rows for projection. The nine-row benchmark is a dense reference example, not a minimum.
- Improve small plot labels, tightly packed captions, and low-resolution screenshots as needed. Preserve the restrained composition while increasing legibility.
- Shorten or split content before reducing type below the source proportions. Respect a fixed slide count by consolidating evidence deliberately.
- Keep pale cyan for headings and emphasis. For long explanatory text or contrast-sensitive viewing, use black and explain any requested accessibility-driven color change.
