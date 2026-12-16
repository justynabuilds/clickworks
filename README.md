# Clickworks

Components and complete websites, finished to the last detail. For Claude or any other tool. Everything is live at **[clickworks.dev](https://clickworks.dev)**.

Each item has a folder here with a picture and what to do with it. Free ones have all their code. Pro ones have a page with the live demo, and their code comes with [Clickworks Pro](https://clickworks.dev/pricing).

## Website components

Free, with the code:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Folded Map](parts/folded-map) | Map and directions | [Live](https://clickworks.dev/works/folded-map) |
| [Mail Slot](parts/mail-slot) | Newsletter signup | [Live](https://clickworks.dev/works/mail-slot) |
| [Tear Ticket](parts/tear-ticket) | Event ticket | [Live](https://clickworks.dev/works/tear-ticket) |
| [Telescope Search](parts/telescope-search) | Site search | [Live](https://clickworks.dev/works/telescope-search) · [Claude](https://claude.ai/artifact/4PGGMv7T1NTfA6D3C9pPfV) |
| [Multitool Menu](parts/multitool-menu) | Navigation menu | [Live](https://clickworks.dev/works/multitool-menu) |
| [Copier](parts/copier) | Copy button | [Live](https://clickworks.dev/works/copier) |
| [Burn Switch](parts/burn-switch) | Theme switch | [Live](https://clickworks.dev/works/burn-switch) |
| [Cookie Note](parts/cookie-note) | Cookie banner | [Live](https://clickworks.dev/works/cookie-note) |
| [Squash Link](parts/squash-link) | Text link | [Live](https://clickworks.dev/works/squash-link) |
| [Glyph Trail](parts/glyph-trail) | Animated background | [Live](https://clickworks.dev/works/glyph-trail) · [Claude](https://claude.ai/artifact/9Y8gnWMc4LCWk7WLmRARoQ) |

With Pro:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Contact Form](pro/contact-form) | Contact form | [Live](https://clickworks.dev/works/contact-form) |
| [Verification Code](pro/verification-code) | Code input | [Live](https://clickworks.dev/works/verification-code) |
| [New Password](pro/new-password) | Password field | [Live](https://clickworks.dev/works/new-password) |
| [Phone Input](pro/phone-input) | Phone field | [Live](https://clickworks.dev/works/phone-input) |
| [File Drop](pro/file-drop) | File upload | [Live](https://clickworks.dev/works/file-drop) |
| [Profile Photo](pro/avatar-upload) | Profile photo | [Live](https://clickworks.dev/works/avatar-upload) |
| [Dropdown](pro/dropdown) | Dropdown menu | [Live](https://clickworks.dev/works/dropdown) |
| [Hold to Confirm](pro/hold-confirm) | Hold to confirm button | [Live](https://clickworks.dev/works/hold-confirm) |
| [Add to Basket](pro/add-to-basket) | Add to cart | [Live](https://clickworks.dev/works/add-to-basket) |
| [Team Pricing](pro/team-pricing) | Pricing calculator | [Live](https://clickworks.dev/works/team-pricing) |
| [Reviews](pro/reviews) | Testimonials | [Live](https://clickworks.dev/works/reviews) |
| [Star Rating](pro/star-rating) | Star rating | [Live](https://clickworks.dev/works/star-rating) |
| [Price Range](pro/price-range) | Price filter | [Live](https://clickworks.dev/works/price-range) |
| [Save Ribbon](pro/save-ribbon) | Save button | [Live](https://clickworks.dev/works/save-ribbon) |
| [Score Dial](pro/nps-survey) | Feedback survey | [Live](https://clickworks.dev/works/nps-survey) |
| [Opening Hours](pro/opening-hours) | Opening hours | [Live](https://clickworks.dev/works/opening-hours) |

## App components

With Pro:

| Name | What it's for | Try it |
| --- | --- | --- |
| [Focus Timer](pro/focus-timer) | Timer | [Live](https://clickworks.dev/works/focus-timer) |
| [Habit Sheet](pro/habit-sheet) | Habit tracker | [Live](https://clickworks.dev/works/habit-sheet) |
| [Checklist](pro/checklist) | To-do list | [Live](https://clickworks.dev/works/checklist) |
| [Budget Split](pro/budget-split) | Budget planner | [Live](https://clickworks.dev/works/budget-split) |
| [Savings Goal](pro/savings-goal) | Savings tracker | [Live](https://clickworks.dev/works/savings-goal) |
| [Quick Note](pro/quick-note) | Quick notes | [Live](https://clickworks.dev/works/quick-note) |
| [Daily Log](pro/daily-log) | Daily tracker | [Live](https://clickworks.dev/works/daily-log) |
| [Day Planner](pro/day-planner) | Day planner | [Live](https://clickworks.dev/works/day-planner) |
| [Counter](pro/counter) | Tally counter | [Live](https://clickworks.dev/works/counter) |
| [Shortcut Keys](pro/shortcut-keys) | Shortcut picker | [Live](https://clickworks.dev/works/shortcut-keys) |

## Website templates

| Name | What it's for | Try it |
| --- | --- | --- |
| [Spotter](templates/spotter) | Personal trainer | [Live](https://clickworks.dev/templates/spotter) |
| [Headroom, with Pro](pro/headroom) | Startup | [Live](https://clickworks.dev/templates/headroom) |

## Claude skills

| Name | What it's for | Try it |
| --- | --- | --- |
| [Clickworks skill](skills/clickworks) | Adds components to your site | [Live](https://clickworks.dev/skills/clickworks/SKILL.md) |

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

The code here is MIT, see [LICENSE](LICENSE). Two things aren't covered by it: the Pro components and the photos in `templates/spotter`.
