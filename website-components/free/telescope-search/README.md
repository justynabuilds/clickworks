# Telescope Search

At rest it's a short polished tube: Search and a / keycap sit on a white tube that peeks out of two satin-ringed collars and a round eyepiece. Click it, or press / or ⌘K, and the long tube slides out first, then the collars follow and settle on their stop. Type, and one sheet of results grows down from under the field, each row fading in as the edge reaches it, with a sunk highlight that glides to the row Enter will open. Matching ignores case and accents and puts titles that start with the query first.

![What it looks like](preview.webp)

[Try it live](https://clickworks.dev/works/telescope-search) · [Open in Claude](https://claude.ai/artifact/4PGGMv7T1NTfA6D3C9pPfV)

## Add it to your project

```sh
npx clickworks add telescope-search
```

Without React, use the ready-made element:

```html
<script src="https://clickworks.dev/el/telescope-search.js" defer></script>
<telescope-search></telescope-search>
```

Or copy this folder into your project: the files only import each other. Every setting is on [its page](https://clickworks.dev/works/telescope-search).

## Use it

```tsx
import { TelescopeSearch } from "@/components/clickworks/telescope-search/react/TelescopeSearch"
import { useRouter } from "next/navigation"

export function HeaderSearch() {
  const router = useRouter()
  return (
    <TelescopeSearch
      placeholder="Search books and pages"
      length={400}
      items={[
        { label: "Winter on the Quay", href: "/books/winter-on-the-quay", description: "Novel by Ines Halden, €14", group: "Books" },
        { label: "The Bread Year", href: "/books/the-bread-year", description: "Fifty-two loaves, €24", keywords: "cooking baking", group: "Books" },
        { label: "Opening hours", href: "/visit", description: "10:00 to 18:00, Thursdays to 21:00", keywords: "times open", group: "The shop" },
        { label: "Gift cards", href: "/gift-cards", description: "From €10, by email or in the post", keywords: "voucher", group: "The shop" },
      ]}
      onSelect={(item) => {
        router.push(item.href!)
        return false
      }}
    />
  )
}
```

Free under the MIT licence.
