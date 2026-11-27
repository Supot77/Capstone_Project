# Layout recipes

Coordinates are approximate bounding areas in the 720 × 405 source-point canvas. They describe visual composition; some reference elements are rasterized and cannot be recovered as editable objects. Open `../assets/previews/page-NN.png` for the chosen recipe. Scale uniformly as described in the design guide.

| Recipe | Reference | Composition | Best use |
|---|---|---|---|
| Cover | Page 1 | Bold cyan category/title upper left; author block beneath; adviser near lower left; subject collage lower right | Project identity |
| Problem, need, solution | Page 2 | Three vertically stacked black headings and short explanations; optional lower-right subject cutout | Motivation and proposed approach |
| One chart | Page 3 | Cyan subtitle below title, large centered chart, optional lower-left crop | Distribution or one primary result |
| Two charts | Page 4 | Cyan subtitle; two similarly weighted, complementary charts side by side | Distribution and split, before/after, two views of one question |
| Architecture and transformation | Page 5 | One wide architecture figure; small before/after measurements beneath with connecting arrow | System design and a transformation's effect |
| Paired plots | Page 6 | One wide two-panel figure below title | Accuracy/loss or other related evidence |
| Figure and metrics | Page 7 | Large evidence figure on left; compact metrics upper right; optional cutout below metrics | Evaluation summary |
| Object and specifications | Page 8 | Cyan secondary heading; isolated object left; black label/value rows right | Hardware, platform, or component constraints |
| Vertical workflow | Page 9 | Optional subject image in left third; vertically linked cyan-outline nodes in center/right | Implementation or operational process |
| Benchmark table | Page 10 | Nearly full-width white table with cyan rules; three columns; measurements emphasized | Measured resource use, timing, capacity |
| Demo and limitation | Page 11 | Three screenshots in a horizontal strip; strong black finding beneath; compact supporting facts | Demonstration with an evidenced limitation |
| Comparison table | Page 12 | Centered three-column cyan-rule table; criterion and two alternatives | Fair comparison on common criteria |
| Conclusion and next steps | Page 13 | Two stacked cyan headings; short black assessment and improvement lists | Supported outcome and future work |
| Closing | Page 14 | Large bold cyan phrase near center, otherwise empty | Optional ending or Q&A |

## Composition details

### Cover

Use the standard left anchor. The source cover has a 40 pt bold category, 30 pt project title, 18 pt author lines, and a 16 pt bold adviser line. The lower-right collage occupies roughly the final third of the page. Leave the middle open. Adapt fields to the user's supplied identities; student IDs and adviser attribution are optional content.

### Explanation blocks

The source page 2 uses three blocks across most of the width with heading glyph tops around y131, y208, and y291. Supporting sentences follow at 14 pt. The optional cutout is about x471, y173, w225, h225; its upper area is transparent, which lets the text remain legible. For a new opaque image, reserve a genuine right-hand column so it cannot cover text.

### Chart layouts

Pages 3–4 place a brief cyan dataset/context line beneath the main heading. The chart occupies the remaining body, not a small boxed card. For paired charts use comparable visual weights, consistent series meanings, and readable labels. Rebuild from supplied data; a pie chart is appropriate only when the new comparison concerns meaningful parts of a whole. A different chart type can occupy the same layout.

Page 6 places its paired plot figure at roughly x60–655, y105–365. Show the training regime or experimental context with the figure when relevant. Do not fabricate learning curves for a project without training logs.

### Architecture and transformation

Page 5's architecture figure is approximately x60–660, y86–303. Input, processing, head, and output are source-specific contents. Use this wide area for the new system's real components. Beneath it, two compact measurement groups and a connecting arrow explain the transformation. Skip that lower comparison if there is no supported before/after evidence. Maintain readable diagram labels; simplify the overview or provide an appendix rather than shrinking a complex architecture.

### Figure and metrics

Page 7's main figure is around x32, y85, w373, h276. Metrics start around x436, y95 and use 14 pt text, with important values in cyan bold. The source has four metric lines. Keep denominators and labels adjacent to values. The lower-right cutout is optional and should give way to evidence when space is limited.

### Object and specifications

Page 8 has a 27 pt cyan secondary title beneath the 40 pt title. A portrait-oriented hardware image occupies the left; five specification rows use bold labels and regular values on the right. Use a simple aligned label/value list. For software, substitute a supplied platform image or relevant evidence without inventing a hardware requirement.

### Workflow

Page 9 has six nodes in the reference. Nodes occupy roughly x254–466, from y85 to y360. Thin arrows connect them vertically. The optional portrait fills approximately x10–243, y70–405. Choose the number of steps from the actual process. Use decisions, parallel branches, or administrator/resident review gates where the new workflow requires them, even when the source is linear.

### Tables

Page 10's benchmark table spans roughly x22–697, y86–372. Its source columns are approximately 40% / 24% / 36%, for metric, measurement, and unit/context. The reference has nine data rows, 11 pt body, and a 13 pt bold header. Treat the density as a limit to review carefully. Keep units separate and show how an aggregate was measured.

Page 12's comparison table spans roughly x67–628, y100–315 and uses six data rows. Its columns are approximately 38% / 31% / 31%. Use the same metric definition, conditions, and units for both alternatives, or explicitly label the mismatch. Use descriptive alternative names. A competing project or vendor must be supported by supplied evidence.

### Demo and limitation

Page 11 places three screenshots across nearly the full width around y109–281. A 20 pt bold finding appears below, followed by an 11 pt compact list in the source. For new work, crop each screenshot to its evidence, label cases when necessary, and keep the finding legible. The source's lower-right decoration and small type are optional; omit the image or trim copy when needed. Screenshots show observations, not every required form of validation.

### Closing pages

Page 13 combines two large headings on one canvas, with concise outcome/limitation text in the upper half and future work below. Use fewer items when the evidence supports fewer claims. Separate measured achievements, observed limitations, suspected causes, and proposed work in wording.

Page 14 uses 50 pt bold cyan text, near the visual center with a slight right/down offset in the actual reference. Center a closing phrase optically; do not reproduce the offset as a mandatory rule. Include this page only when it serves the requested deck length and context.
