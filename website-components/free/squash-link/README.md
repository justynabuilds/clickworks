# Squash Link

For footer links, a menu in big type or an email address. Point at a link and, from the letter under the cursor, a ripple runs out both ways: each letter is pressed flat onto the line and springs back a moment after its neighbour. With the keyboard it plays from the first letter. It works in any font at any size, and screen readers hear the words, never the letters.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/squash-link)

## Add it to your project

```sh
npx clickworks add squash-link
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/squash-link.js" defer></script>
<squash-link></squash-link>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/squash-link).

## Use it

```tsx
import { SquashLink } from "@/components/clickworks/squash-link/react/SquashLink"

const shop = [
  { label: "Find the shop", href: "/visit" },
  { label: "Order a book", href: "/order" },
  { label: "Gift cards", href: "/gift-cards" },
]

export function FooterColumn() {
  return (
    <nav aria-label="The shop">
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
        {shop.map((l) => (
          <li key={l.href}>
            <SquashLink href={l.href}>{l.label}</SquashLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
```

Free under the MIT licence.
