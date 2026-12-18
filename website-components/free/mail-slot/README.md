# Mail Slot

For a newsletter, a waitlist or updates from a shop or a studio. The address goes on a small paper card above a long, narrow letterbox. Press Send, or drag the card down yourself: its edge pushes the flap open, the card slides in under it and the flap clacks shut. If the address is missing or broken, the card comes back, a mark takes the lamp's place under the slot and the line beside it says why. Once it's in, the lamp lights up and a thank-you takes the card's place.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/mail-slot)

## Add it to your project

```sh
npx clickworks add mail-slot
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/mail-slot.js" defer></script>
<mail-slot></mail-slot>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/mail-slot).

## Use it

```tsx
import { MailSlot } from "@/components/clickworks/mail-slot/react/MailSlot"

export function Signup() {
  return (
    <MailSlot
      kicker="Letters from the shop"
      heading="One letter a month, with the best book we read."
      onSubmit={async (email) => {
        const res = await fetch("/api/subscribe", { method: "POST", body: JSON.stringify({ email }) })
        if (!res.ok) throw new Error("The list didn't answer. Try again.")
      }}
    />
  )
}
```

Free under the MIT licence.
