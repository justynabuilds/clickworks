# Burn Switch

The switch is a small firebox with a live flame in it. Flip it and the fire catches at the switch and runs across the page, leaving your dark theme behind it. Flip it back and the light opens out again from the same spot. It works with any site that sets its theme with a data attribute or a dark class.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/burn-switch)

## Add it to your project

```sh
npx clickworks add burn-switch
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/burn-switch.js" defer></script>
<burn-switch></burn-switch>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/burn-switch).

## Use it

```tsx
import { BurnSwitch } from "@/components/clickworks/burn-switch/react/BurnSwitch"

export function ThemeToggle() {
  return <BurnSwitch storageKey="theme" />
}
```

Free under the MIT licence.
