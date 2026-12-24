# Multitool Menu

For the header of a portfolio, a studio or a small shop. At rest it’s one dark key with a small domed rivet. Press it and the links slide out from under the key, swing down around the rivet as slim blades with round ends, and settle with a small click. The one you point at slides out a little further and the other names go quiet. Pick it and the fan folds back into the key. On a phone, or where there’s no room for a fan, the same links drop down as a plain list.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/multitool-menu)

## Add it to your project

```sh
npx clickworks add multitool-menu
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/multitool-menu.js" defer></script>
<multitool-menu></multitool-menu>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/multitool-menu).

## Use it

```tsx
import { MultitoolMenu } from "@/components/clickworks/multitool-menu/react/MultitoolMenu"
import { usePathname, useRouter } from "next/navigation"

export function Header() {
  const router = useRouter()
  const path = usePathname()
  return (
    <header style={{ display: "flex", alignItems: "center", gap: 24, padding: 24 }}>
      <a href="/">Your name</a>
      {/* the menu takes the rest of the row: the fan has room to swing left of the key */}
      <MultitoolMenu
        style={{ flex: 1 }}
        current={path}
        onSelect={(item) => {
          router.push(item.href!)
          return false
        }}
        items={[
          { label: "Books", href: "/books" },
          { label: "Evenings", href: "/evenings" },
          { label: "Gift cards", href: "/gift-cards" },
          { label: "Journal", href: "/journal" },
          { label: "Visit", href: "/visit" },
        ]}
      />
    </header>
  )
}
```

Free under the MIT licence.
