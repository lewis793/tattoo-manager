# Design: Mica Grice Tattoos

## Idea
Her work is fine line, floral and illustrative, so the site is light and airy and lets the photos carry it. Warm paper, black ink, her 🌿 **sage** as the accent, and the **mint** from her "Bottomless tattoos" posts for anything Bottomless or waiting-list. A fine-line botanical sprig (`src/site/Sprig.tsx`) draws itself in like linework as you scroll.

**Stencil violet** keeps one job: things that are planned but not inked yet. Thermal stencils go on in purple before the ink, so dashed violet = planned and solid black = done. That covers the client progress line, the form step bar, scheduled sessions and the "How booking works" numbers, which ink in as they scroll into view.

## Colour
Tokens on `:root` in `src/styles.css`: `--ground #f8f5ef`, `--surface`, `--sunk`, `--ink #1c1b18`, `--muted`, `--line`, `--sage #4f6b53`, `--mint #d3ebe1` / `--mint-ink`, `--stencil #6a4fc9`, `--red` (alerts only), `--ok`. Light mode only, including her studio area (`data-area="studio"` just makes it denser).

## Type
- **Gloock** headings: high-contrast serif with a flash-sheet feel. Not one of the AI-default faces (Fraunces, Bricolage, etc.).
- **Hanken Grotesk** body and UI. 17px site, 15px studio, 16px inputs (stops iOS zoom).
- **Mrs Saint Delafield** script only for "a lot" in the hero and her signature on About, echoing the script lettering she tattoos.
- No all-caps eyebrows, no monospace labels.

## Signature pieces
- **Hero**: three of her starred pieces dealt like photo prints, with the sprig drawing in beside them.
- **Bottomless card**: mint, with a dot per tattoo for each tier (filled = minimum, outline = up to the maximum).
- **Reviews**: a swipeable row of quote cards from her Instagram Reviews highlight.
- **Try it on**: a photo of the client with the design placed on it by hand (no live camera). The design is drawn as healed ink, not a sticker: a cool slate grey (never pure black), 85% opaque so skin shows through, slightly uneven, softened at screen size with a faint spread, multiplied into the skin, and wrapped round the limb's real shape in the photo (Wrap slider to flatten). Tuned by placing it beside her real linework in work/01.jpg. Sample shapes are simple fine-line drawings in her style until her own flash is uploaded.
- **Week strip** in the studio: two weeks with each session drawn at its real length.

## Voice
First person, Mica's own words from her Instagram and form, lightly trimmed. Plain and friendly. No em dashes.

## Decisions Log
| Date | Decision | Why |
|---|---|---|
| 2026-11-30 | Flash-sheet palette, stencil violet for "planned", dark studio | First version. |
| 2026-11-30 | Became her full website; light mode everywhere; sage and mint from her Instagram; script accent | Lewis: light mode by default, and a full personal site showing her best work and reviews, with the form as part of it. |
| 2026-11-30 | Form mirrors her Google Form; Open / Waiting list / Closed modes | She's on maternity leave running a waiting list. |
| 2026-12-03 | Live camera try-on, placed by hand; studio Flash section; picture can be added to the form | Lewis: let clients see a design on their body live. Body tracking ("Follow my arm") deferred to a later optional mode. |
| 2026-12-03 | Try-on ink made to read as tattooed rather than pasted | Lewis: it looked like a picture on top of skin. |
| 2026-12-03 | "Hold in place": optical-flow skin tracking sticks the design to any patch of skin | Lewis wanted it on any body part. Replaced a hand-tracking version (forearm only, 12 MB download) before it shipped. |
| 2026-12-03 | Held designs bend with the skin (mesh warp) and are clipped to skin (MediaPipe skin segmentation) | Lewis: as the hand turned, the design didn't cling; parts turning out of view should disappear. ~31 MB one-off download, fetched when the camera opens. |
| 2026-12-03 | Live tracking dropped; try-on is a still photo with the design wrapped round the real limb shape | Lewis: live sticking wasn't Snapchat-quality (that needs a model per body part); a still photo with a convincing wrap is better. |
| 2026-12-25 | Live camera view removed; clients take or choose a photo and put the design on it | Lewis: just photos, and people place it themselves. The wrap round the limb stays. |
