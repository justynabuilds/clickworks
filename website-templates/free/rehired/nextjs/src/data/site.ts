// Nearly every word on the site lives here and in jobs.ts. Change them and the whole site updates.

export const site = {
  name: "Hannah Whitlock",
  role: "Design engineer",
  city: "Manchester",
  photo: "/images/hannah.webp",
  email: "hello@hannahwhitlock.com",
  url: "https://rehired.example.com",
  description: "Design engineer in Manchester. I design interfaces and then build them properly. Free from January 2027.",

  // porcelain, stone, sage, slate, night or midnight. The colours are in src/styles/themes.css.
  theme: "porcelain",

  // The words in [square brackets] become the company's name when you add ?for=Company to your link.
  headline: "Scroll my career all the way round. It always lands on [your company].",
  intro:
    "I design interfaces and then build them properly, which saves everyone a meeting. Seven years in, most recently at Ledgerline, where I rebuilt an invoice editor that jumped every time you typed. It doesn’t any more.",

  // The space on the drum after your last job.
  next: {
    from: "2027-01",
    title: "Your company",
    months: 24, // how much of the drum it takes up
  },

  contact:
    "The next spot on the drum is [yours] from January 2027. Senior design engineer or design systems work, in Manchester or remote on UK hours. I reply faster than the old invoice editor loaded.",
  // The same line for the PDF, where there is no drum.
  availability: "Ready to join [your] team from January 2027: senior design engineer or design systems roles, in Manchester or remote on UK hours.",

  // Keep scrolling and the page comes round to the top again. false gives it a normal end.
  loop: true,

  footer: {
    note: "© 2026 All rights reserved",
    link: { label: "Made with Clickworks", href: "https://clickworks.dev/templates/rehired" },
  },
}

// The letter that opens when someone presses your email address.
export const letter = {
  // Where letters go. "demo" plays the whole thing and sends nothing. Put the address of a form from
  // Formspree, Web3Forms or Basin here, or leave it empty to open the letter in the visitor's own email.
  endpoint: "demo",
  // Other ways to send, shown beside the button: "gmail", "outlook", "mail".
  apps: ["gmail"] as ("gmail" | "outlook" | "mail")[],

  firstName: "Hannah",
  timeZone: "Europe/London",
  replies: "Usually replies within a day",
  greeting: "Hi Hannah,",
  topics: [
    { label: "The January role", subject: "Senior role, January 2027", start: "We’re hiring a senior design engineer for January and" },
    { label: "Design systems", subject: "Design systems work", start: "We’re building a design system and" },
    { label: "Just saying hi", subject: "Hello", start: "I scrolled round your career and" },
  ],
}
