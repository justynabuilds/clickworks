# Glyph Trail

For a hero or section background. A field of small dots, pluses, crosses, rings and squares draws a slow drifting tone, or any image you give it, as an ordered dither: darker areas get bolder glyphs. Move the cursor across it and it leaves a trail of beads, stars or frames that blooms out and fades. Every glyph has smooth, sharp edges at the pixels it really covers, zoomed or not, and it only runs while it's on screen and something moves.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/glyph-trail) · [Open in Claude](https://claude.ai/artifact/9Y8gnWMc4LCWk7WLmRARoQ)

## Add it to your project

```sh
npx clickworks add glyph-trail
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/glyph-trail.js" defer></script>
<glyph-trail></glyph-trail>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/glyph-trail).

## Use it

```tsx
import { GlyphTrail } from "@/components/clickworks/glyph-trail/react/GlyphTrail"

export function Hero() {
  return (
    <section style={{ position: "relative", minHeight: 560 }}>
      <GlyphTrail style={{ position: "absolute", inset: 0 }} />
      <div style={{ position: "relative" }}>{/* your hero */}</div>
    </section>
  )
}
```

Free under the MIT licence.
