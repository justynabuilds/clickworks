# Cookie Note

A white paper note in a corner of the page, with a calm heading, one line and two answers of the same size. As the pointer comes near the answers, the corner of the sheet turns up. Whichever is pressed, the sheet is squeezed in two grips into a ball of flat facets with its own words and your answer on them, drops, settles and rolls off the nearest side. It stands on whichever corner is lowest, so it rolls unevenly, like paper does. Let me choose opens the categories on the note. Opened again from a link, the same ball rolls back in and unfolds with the choices on it, and it can be called back while it’s still on its way out. The choice is kept with a version, the note never blocks the page, and readConsent tells your scripts what they may run, so nothing optional loads before someone says yes.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/cookie-note)

## Add it to your project

```sh
npx clickworks add cookie-note
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/cookie-note.js" defer></script>
<cookie-note></cookie-note>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/cookie-note).

## Use it

```tsx
import { CookieNote, openConsent, readConsent } from "@/components/clickworks/cookie-note/react/CookieNote"

export function Consent() {
  return (
    <CookieNote
      policyUrl="/cookies"
      position="bottom-right"
      onChange={(consent) => {
        if (consent.analytics) loadAnalytics()
      }}
    />
  )
}

// on later visits
if (readConsent()?.analytics) loadAnalytics()

// in the footer
<button onClick={() => openConsent()}>Cookie settings</button>
```

Free under the MIT licence.
