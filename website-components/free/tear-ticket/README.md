# Tear Ticket

For an event page, a booking confirmation or an invite. The ticket is one light sheet with a foil title and one dark stub, joined by a perforated line. Pull the stub and the paper stretches first, then the tear runs down the perforation with the fibres showing and light taps you can hear, the stub curls away, and a stamp presses into what’s left. Let go early and it stays half torn. Tilt it with the mouse and the foil and the holographic strip catch the light.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/tear-ticket)

## Add it to your project

```sh
npx clickworks add tear-ticket
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/tear-ticket.js" defer></script>
<tear-ticket></tear-ticket>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/tear-ticket).

## Use it

```tsx
import { TearTicket } from "@/components/clickworks/tear-ticket/react/TearTicket"

export function Ticket() {
  return (
    <TearTicket
      title="Low Light"
      kicker="Evenings at the Boathouse"
      details={[
        { label: "When", value: "Fri 12 Nov" },
        { label: "Doors", value: "19:30" },
        { label: "Where", value: "Pier 4" },
      ]}
      entry="14"
      seat="Row B · Seat 4"
      onChange={(torn) => torn && checkIn()}
    />
  )
}
```

Free under the MIT licence.
