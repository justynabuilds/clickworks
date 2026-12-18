# Folded Map

The cover has your name, whether you're open right now and your address. Press it and it unfolds panel by panel over the page: the cover peels from its corner, the rest of the sheet follows, and the last fold flutters as it settles. Or take the cover by its edge and open it yourself. The map is printed from the real streets around your door, with a pen ring around your building. Tap where you are and a blue pen draws the walk along the streets, then writes the minutes next to it; drag, and the route follows your hand. Directions opens Google or Apple Maps with that walk already filled in. It folds back with the ink still on it. The streets come from one small file on your own site, so no map service is loaded and there's nothing to consent to.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/folded-map)

## Add it to your project

```sh
npx clickworks add folded-map
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/folded-map.js" defer></script>
<folded-map></folded-map>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/folded-map).

## Use it

```tsx
// once, with your door's latitude and longitude:
// node src/components/clickworks/folded-map/tools/streets.mjs 50.8205,-0.1372 public/folded-map.json

import { FoldedMap } from "@/components/clickworks/folded-map/react/FoldedMap"

export function Visit() {
  return (
    <FoldedMap
      name="Linden Physio"
      address={["2 Orchard Lane", "Brighton BN1 1AA"]}
      streets="/folded-map.json"
      timeZone="Europe/London"
      hours={{
        mon: [["8:00", "13:00"], ["14:00", "19:00"]],
        tue: [["8:00", "19:00"]],
        wed: [["8:00", "19:00"]],
        thu: [["8:00", "19:00"]],
        fri: [["8:00", "16:00"]],
        sat: [["9:00", "12:00"]],
        sun: null,
      }}
    />
  )
}
```

Free under the MIT licence.
