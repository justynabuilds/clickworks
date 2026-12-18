# Rehired in Astro

A complete website for your CV. Your career is printed round a drum that turns as people scroll, and it always stops on the space for your next job. It also prints as a one page PDF. The person, the jobs and the work are made up, so put in your own.

[See it live](https://clickworks-rehired-astro.vercel.app) · Also made in [Next.js](https://clickworks-rehired-nextjs.vercel.app). They look and work the same.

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
| Name, headline, intro, email, the space for your next job | `src/data/site.ts` |
| Your jobs and studies | `src/data/jobs.ts` |
| Projects, talks and essays | `src/content/work/*.md`, one file each |
| Your photo | `public/images/hannah.webp` |
| Pictures of your work | `public/images/work/` |
| Colours | `theme` in `src/data/site.ts`, one of six. Their colours are in `src/styles/themes.css` |
| Text sizes | `src/styles/base.css` |
| The PDF | `src/styles/cv.css` |
| The small icon and the picture shown when the site is shared | `public/icon.png`, `public/apple-icon.png` and `public/images/og.png` |
| One section's layout | `src/components/<Section>.astro`, styled in `src/styles/home.css` |
| Movement | `src/scripts/`, one small file for each part |

The order of the sections is in `src/pages/index.astro`. Delete a line there to remove one.

## Good to know

- **The drum** is drawn from `jobs.ts` and the dates on your work. Add a job and it gets its own stretch of months. Leave out `end` for the job you have now.
- **A link for each company:** add `?for=Northwind` to your address and the name Northwind appears in the headline, on the drum, above your email and on the PDF.
- **Download PDF** opens the browser's print window, with your CV fitted to one page. Pick "Save as PDF" there.
- **A piece of work** with a `job` is listed under that job. Without one, it goes under Writing. Its `cover` is the picture that lights up beside the drum.
- **The page goes round:** keep scrolling and it comes back to the top. Set `loop` to `false` in `site.ts` for a normal end.
- **Without JavaScript** everything can still be read and the email address is an ordinary link. People who ask their device for less motion get a still page.

## Before you go live

1. **The letter** is a demo: it says sent and sends nothing. Make a form at Formspree, Web3Forms or Basin and paste its address into `endpoint` in `site.ts`. Leave it empty and the letter opens in the visitor's own email instead.
2. **The photo** is a stand-in. Use your own.
3. **The address:** set `url` in `site.ts` to your own domain. It is printed on the PDF too.
4. **Publish** on Vercel, Netlify or Cloudflare. Build command `npm run build`, output folder `dist`.

## Licence

The code is MIT. The typeface is [Instrument Sans](https://github.com/Instrument/instrument-sans), under the SIL Open Font License.

Made by [Clickworks](https://clickworks.dev).
