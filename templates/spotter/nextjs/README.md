# Spotter in Next.js

A complete website for a personal trainer: prices, opening hours, reviews, common questions and a three step booking form. The business, the people and the reviews are made up, so put in your own.

[See it live](https://clickworks-spotter-nextjs.vercel.app) · Also made in [Astro](https://clickworks-spotter-astro.vercel.app). They look and work the same.

## Run it

You need Node 20.9 or newer.

```sh
npm install
npm run dev      # http://localhost:3000, updates as you save
npm run build    # builds the finished site
npm run start    # runs the build
```

## Make it yours

| To change | Edit |
| --- | --- |
| Name, phone, address, prices, reviews, hours, questions: nearly every word | `src/data/site.ts` |
| Colours, spacing, shadows | the `:root` block at the top of `src/app/globals.css` |
| Fonts | `src/app/layout.tsx` |
| Privacy, cookies, terms | `src/content/legal/*.md` |
| Photos | `src/images/` |
| The small icon and the picture shown when the site is shared | `src/app/icon.jpg`, `apple-icon.jpg` and `opengraph-image.jpg` |
| One section's layout | `src/components/<Section>.tsx` and its `.module.css` |

The order of the sections is in `src/app/page.tsx`. Delete a line there to remove one.

## Good to know

- **Open or closed** is worked out in the visitor's browser from `hours` and `timeZone` in `site.ts`.
- **The business card** turns over. Its back has a QR code that dials the phone number: make a new `src/assets/qr.svg` when you change the number.
- **The map** is a drawing of Sheffield, `src/assets/map.svg`. Swap it for your own town.
- **"Save to your phone"** downloads a contact card made from `site.ts`.
- **The booking form** still works as one long form without JavaScript.

## Before you go live

1. **The form** is a demo: it says thanks and sends nothing. Make a form at Formspree, Web3Forms or Basin and paste its address into `formEndpoint` in `site.ts`.
2. **The address:** set `url` in `site.ts` to your own domain.
3. **The legal pages** are samples. Read them, and make them true for your business.
4. **Publish** on Vercel, Netlify or Cloudflare. The site is all static pages.

## Licence

The code is MIT. The photos are from [Unsplash](https://unsplash.com/license): use your own before you go live. The icons are from [Phosphor](https://phosphoricons.com), MIT.

Made by [Clickworks](https://clickworks.dev).
