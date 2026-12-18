# Copier

For an email address, a discount code or anything short people copy from your page. Drag the slip to the glass, or click it. The lid lifts, the lamp runs across and a toner copy slides into the tray. Take the copy and the words are on your clipboard. No two copies are the same: one has a dark border, one a few specks, one sits a hair off square.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/copier)

## Add it to your project

```sh
npx clickworks add copier
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/copier.js" defer></script>
<photo-copier></photo-copier>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/copier).

## Use it

```tsx
import { Copier } from "@/components/clickworks/copier/react/Copier"

export function ContactEmail() {
  return <Copier value="hello@yourstudio.com" label="Email" theme="auto" style={{ width: 320 }} />
}
```

Free under the MIT licence.
