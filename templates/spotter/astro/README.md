# Spotter in Astro

A complete website for a personal trainer: prices, opening hours, reviews, common questions and a three step booking form. The business, the people and the reviews are made up, so put in your own.

[See it live](https://clickworks-spotter-astro.vercel.app) · Also made in [Next.js](https://clickworks-spotter-nextjs.vercel.app). They look and work the same.

## Run it

You need Node 22.12 or newer.

```sh
npm install
npm run dev      # http://localhost:4321, updates as you save
npm run build    # makes the finished site in dist/
npm run preview  # shows the build
```

## Make it yours

| To change | Edit |
| --- | --- |
| Name, phone, address, prices, reviews, hours, questions: nearly every word | `src/data/site.ts` |
| Colours, corners, shadows | the `:root` block at the top of `src/styles/base.css` |
| Text sizes and buttons | the rest of `src/styles/base.css` |
| Fonts | `src/layouts/Base.astro` |
| Privacy, cookies, terms | `src/content/legal/*.md` |
| Photos | `public/images/` |
| The small icon and the picture shown when the site is shared | `public/images/icon.jpg` and `og.jpg` |
| One section's layout | `src/components/<Section>.astro`, styled in `src/styles/<section>.css` |
| Your symbol, in the logo and on the card | `trade` in `src/lib/icons.ts` |
| Movement | `src/scripts/`, one small file for each part |

The order of the sections is in `src/pages/index.astro`. Delete a line there to remove one.

## Good to know

- **Open or closed** is worked out in the visitor's browser from `hours` and `timeZone` in `site.ts`. Add holidays to `closedDates` and they show from four weeks before.
- **The business card** turns over. Your name is sized to fit, and the two codes on the back are made from `site.ts`: one dials your number, the other saves your details to a phone.
- **The map** is a drawing of Sheffield, `src/assets/map.svg`. Swap it for your own town.
- **The booking form** offers the next four days you're open. Pressing a price opens it with that answer picked.
- **Without JavaScript** everything can still be read and the form still sends. People who ask their device for less motion get a still page.

## Before you go live

1. **The form** is a demo: it says thanks and sends nothing. Make a form at Formspree, Web3Forms or Basin and paste its address into `formEndpoint` in `site.ts`.
2. **The address:** set `url` in `site.ts` to your own domain.
3. **The legal pages** are samples. Read them, and make them true for your business.
4. **Publish** on Vercel, Netlify or Cloudflare. Build command `npm run build`, output folder `dist`.

## Licence

The code is MIT. The photos are from [Unsplash](https://unsplash.com/license): use your own before you go live. The icons are from [Phosphor](https://phosphoricons.com), MIT.

Made by [Clickworks](https://clickworks.dev).
