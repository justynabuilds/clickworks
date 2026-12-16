# Cookie Note

A white paper note in a corner of the page, with a calm heading, one line and two answers of the same size. Whichever is pressed, the sheet buckles, is squeezed twice into a ball with your answer still in ink on it, drops, bounces once and rolls off the nearest side. It is real paper: a mesh worked out in idle moments that folds, keeps its creases and can't pass through itself. Let me choose opens the categories as boxes printed on the note. Opened again from a footer link, the ball rolls back in and smooths itself out, creases and all. The choice is kept with a version, the note never blocks the page, and readConsent tells your scripts what they may run, so nothing optional loads before someone says yes.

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
