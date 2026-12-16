---
name: clickworks
description: Add finished website parts from Clickworks (clickworks.dev) and set them up properly, with the site's real content, colours and links. Use when the user asks for a map to the door, a site search, a nav menu, a theme switch, a cookie banner, a newsletter signup, an event ticket, a copy button, an animated background, or any website part Clickworks makes; when they mention Clickworks or a Clickworks component by name; or when a Clickworks component in the project needs changing.
---

# Clickworks

Clickworks components are finished website parts, each one file of React source with its own light and dark look. A component arrives with sample content. Your job is to make it the site's own: its real words and numbers, its colours, its links, checked on screen.

## 1. Find the component

- If the `clickworks` MCP server is connected, call `find_works` with the job in plain words ("map to the door"), then `get_work` with the name. `get_work` returns the files, every prop, setup steps and when not to use the component.
- Without MCP, read https://clickworks.dev/llms.txt for the list, then the component's full page at `https://clickworks.dev/r/<name>.md`.

Read the component's **Use for**, **Avoid** and **Agent tips** before writing code. If the job is on its Avoid list, tell the user and suggest what fits instead. Don't force it.

## 2. Install it

Look at the project first, then pick one:

| Project | Command |
| --- | --- |
| React or Next.js | `npx clickworks add <name>` (files land in `src/components/clickworks/<name>/`, or `components/clickworks/<name>/` without `src`) |
| Set up for shadcn/ui | `npx shadcn@latest add https://clickworks.dev/r/<name>.json` |
| Vue, Svelte, Astro, plain HTML | `npx clickworks add <name> --html --dir public/clickworks`, then one script and one tag per component. Astro: `<script is:inline ...>`. Vue: list the tag in `compilerOptions.isCustomElement` |

Pro components need the user's key. The CLI reads it from the `CLICKWORKS_KEY` environment variable, so ask the user to set it there. Never write the key into code, config files, commits or pages, and never ask for it in chat.

Import from the component's `react/` folder, for example `import { FoldedMap } from "@/components/clickworks/folded-map/react/FoldedMap"`.

## 3. Fill it with the site's real content

- Search the codebase for what already exists: page names and links, the address and opening hours, the newsletter's form endpoint, event details, locale, copy on the page being replaced.
- Pass it through the component's props. Keep the component's sample content only as a stand-in the user can see.
- Never invent prices, features, numbers, testimonials, logos or legal text. If something is missing, ask the user, or leave the sample in place and list what still needs their input.
- Match the site's language and market: set `locale` where a component has it, and pass translated text through `labels`.

## 4. Make it look like the site

Components take their colours from a few CSS variables. Set them once in the site's global CSS, in the light theme and again in the dark theme.

- **shadcn/ui or Tailwind theme:** run `npx clickworks add --theme-bridge` and load `theme-bridge.css` after the theme's CSS. It maps `--card`, `--muted`, `--foreground`, `--primary`, `--primary-foreground` and `--radius` onto the component.
- **Any other site:** find the brand's main action colour, the card background, the text colour and the card radius, then set:

```css
:root {
  --cw-key: #1F4A3A;     /* the one thing you press: the site's main button colour */
  --cw-key-ink: #FFFFFF; /* text on it */
  --cw-surface: #FFFFFF; /* card background */
  --cw-ink: #111214;     /* text */
  --cw-radius: 20px;     /* outer card radius; inner corners follow */
}
```

Only set what differs from the component's look. Shadows, rims and inner radii are worked out from these, so don't override them one by one.

Change looks through props and variables first. Edit the component's source only for something they can't do, and say what you changed.

Leave `theme="auto"` unless the site pins one theme. Don't wrap a component in another card or section that repeats its own surface.

## 5. Wire up what it does

Follow the component's setup steps from `get_work` or its `.md` page. They are what makes it do its real job: the map's own streets file, the signup's endpoint, the scripts a cookie answer holds back, the theme attribute a switch flips. A component with its setup skipped only looks finished.

## 6. Check it on screen

Run the site and look at the page, not just the build:

- light and dark
- a phone width, and the column the component really sits in (components follow their own width)
- keyboard: Tab reaches every control, arrow keys move switches
- every link and button goes where it should

Then tell the user what you set, where, and anything they still need to fill in or decide.

## Licence

Free components are MIT. Pro components may be used in any number of the user's and their clients' projects, but their source must not be published on its own or passed on as a kit, template or library. In an open-source project, keep the Clickworks notice at the top of each Pro file. Full terms: https://clickworks.dev/licence
