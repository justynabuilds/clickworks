# Clickworks

Components and complete websites, finished to the last detail. Everything is live at **[clickworks.dev](https://clickworks.dev)**.

It's sorted into the three kinds, [website-components](website-components), [app-components](app-components) and [website-templates](website-templates), and inside each into `free` and `pro`. Each item has a folder with a picture and what to do with it. Free ones have all their code. Pro ones have a page with the live demo, and their code comes with [Clickworks Pro](https://clickworks.dev/pricing).

## Website components

Free, with the code:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Folded Map](website-components/free/folded-map) | Map and directions | [Live](https://clickworks.dev/works/folded-map) |
| [Mail Slot](website-components/free/mail-slot) | Newsletter signup | [Live](https://clickworks.dev/works/mail-slot) |
| [Tear Ticket](website-components/free/tear-ticket) | Event ticket | [Live](https://clickworks.dev/works/tear-ticket) |
| [Telescope Search](website-components/free/telescope-search) | Site search | [Live](https://clickworks.dev/works/telescope-search) · [Claude](https://claude.ai/artifact/4PGGMv7T1NTfA6D3C9pPfV) |
| [Multitool Menu](website-components/free/multitool-menu) | Navigation menu | [Live](https://clickworks.dev/works/multitool-menu) |
| [Copier](website-components/free/copier) | Copy button | [Live](https://clickworks.dev/works/copier) |
| [Burn Switch](website-components/free/burn-switch) | Theme switch | [Live](https://clickworks.dev/works/burn-switch) |
| [Cookie Note](website-components/free/cookie-note) | Cookie banner | [Live](https://clickworks.dev/works/cookie-note) |
| [Squash Link](website-components/free/squash-link) | Text link | [Live](https://clickworks.dev/works/squash-link) |
| [Glyph Trail](website-components/free/glyph-trail) | Animated background | [Live](https://clickworks.dev/works/glyph-trail) · [Claude](https://claude.ai/artifact/9Y8gnWMc4LCWk7WLmRARoQ) |

With Pro:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Contact Form](website-components/pro/contact-form) | Contact form | [Live](https://clickworks.dev/works/contact-form) |
| [Verification Code](website-components/pro/verification-code) | Code input | [Live](https://clickworks.dev/works/verification-code) |
| [New Password](website-components/pro/new-password) | Password field | [Live](https://clickworks.dev/works/new-password) |
| [Phone Input](website-components/pro/phone-input) | Phone field | [Live](https://clickworks.dev/works/phone-input) |
| [File Drop](website-components/pro/file-drop) | File upload | [Live](https://clickworks.dev/works/file-drop) |
| [Profile Photo](website-components/pro/avatar-upload) | Profile photo | [Live](https://clickworks.dev/works/avatar-upload) |
| [Dropdown](website-components/pro/dropdown) | Dropdown menu | [Live](https://clickworks.dev/works/dropdown) |
| [Hold to Confirm](website-components/pro/hold-confirm) | Hold to confirm button | [Live](https://clickworks.dev/works/hold-confirm) |
| [Shortcut](website-components/pro/shortcut) | Keyboard shortcuts list | [Live](https://clickworks.dev/works/shortcut) |
| [Add to Basket](website-components/pro/add-to-basket) | Add to cart | [Live](https://clickworks.dev/works/add-to-basket) |
| [Team Pricing](website-components/pro/team-pricing) | Pricing calculator | [Live](https://clickworks.dev/works/team-pricing) |
| [Reviews](website-components/pro/reviews) | Testimonials | [Live](https://clickworks.dev/works/reviews) |
| [Star Rating](website-components/pro/star-rating) | Star rating | [Live](https://clickworks.dev/works/star-rating) |
| [Price Range](website-components/pro/price-range) | Price filter | [Live](https://clickworks.dev/works/price-range) |
| [Save Ribbon](website-components/pro/save-ribbon) | Save button | [Live](https://clickworks.dev/works/save-ribbon) |
| [Score Dial](website-components/pro/nps-survey) | Feedback survey | [Live](https://clickworks.dev/works/nps-survey) |
| [Opening Hours](website-components/pro/opening-hours) | Opening hours | [Live](https://clickworks.dev/works/opening-hours) |

## App components

With Pro:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Focus Timer](app-components/pro/focus-timer) | Timer | [Live](https://clickworks.dev/works/focus-timer) |
| [Habit Sheet](app-components/pro/habit-sheet) | Habit tracker | [Live](https://clickworks.dev/works/habit-sheet) |
| [Checklist](app-components/pro/checklist) | To-do list | [Live](https://clickworks.dev/works/checklist) |
| [Budget Split](app-components/pro/budget-split) | Budget planner | [Live](https://clickworks.dev/works/budget-split) |
| [Savings Goal](app-components/pro/savings-goal) | Savings tracker | [Live](https://clickworks.dev/works/savings-goal) |
| [Quick Note](app-components/pro/quick-note) | Quick notes | [Live](https://clickworks.dev/works/quick-note) |
| [Daily Log](app-components/pro/daily-log) | Daily tracker | [Live](https://clickworks.dev/works/daily-log) |
| [Day Planner](app-components/pro/day-planner) | Day planner | [Live](https://clickworks.dev/works/day-planner) |
| [Counter](app-components/pro/counter) | Tally counter | [Live](https://clickworks.dev/works/counter) |
| [Unit Converter](app-components/pro/unit-converter) | Unit converter | [Live](https://clickworks.dev/works/unit-converter) |

## Website templates

| Name | What it's for | Try it |
| --- | --- | --- |
| [Spotter](website-templates/free/spotter) | Personal trainer | [Live](https://clickworks.dev/templates/spotter) |
| [Rehired](website-templates/free/rehired) | CV | [Live](https://clickworks.dev/templates/rehired) |
| [Roastline, with Pro](website-templates/pro/roastline) | Phone agent | [Live](https://clickworks.dev/templates/roastline) |
| [Headroom, with Pro](website-templates/pro/headroom) | Startup | [Live](https://clickworks.dev/templates/headroom) |

## Add a component

Tell Claude, or any agent that takes an MCP server:

```sh
claude mcp add --transport http clickworks https://clickworks.dev/mcp
```

Or run one command in a React project. Add `--html` for any other site:

```sh
npx clickworks add folded-map
```

With shadcn, straight from this repo, which works even if the site is down:

```sh
npx shadcn@latest add https://raw.githubusercontent.com/justynabuilds/clickworks/main/r/folded-map.json
```

## Licence

The code here is MIT, see [LICENSE](LICENSE). Two things aren't covered by it: the Pro components and the photos in `website-templates`.
