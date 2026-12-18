// Everything about the business lives here. Change this file and the whole site updates.

import heroPhoto from "../images/hero.jpg"
import ownerPhoto from "../images/owner.jpg"

export const site = {
  business: "Callum Reid Coaching",
  owner: "Callum Reid",
  firstName: "Callum",
  role: "Personal trainer",
  tagline: "Personal trainer in Sheffield",
  url: "https://spotter.example.com",

  phone: "07700 900382",
  phoneIntl: "+447700900382",
  email: "hello@callumreid.co.uk",
  street: "18 Burton Road",
  area: "Kelham Island",
  city: "Sheffield",
  postcode: "S3 8BX",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=18+Burton+Road+Sheffield+S3+8BX",
  instagram: "https://www.instagram.com/",
  googleReviews: "https://www.google.com/maps",
  credentials: "Level 3 personal trainer, CIMSPA member no. 0042817. Fully insured.",

  // Where the booking form sends enquiries. Leave empty to run the form in demo mode
  // (it shows the thank-you screen without sending). Formspree, Web3Forms, Basin and
  // Netlify Forms all accept a plain POST to a URL like this.
  formEndpoint: "",

  hero: {
    title: "Training before work in Sheffield",
    photo: heroPhoto,
    photoAlt: "A man training on a rowing machine in a dark gym",
  },

  rating: { score: "4.9", count: 58 },
  heroReview: { quote: "Trained round a dodgy knee without ever making it worse.", name: "Tom R.", when: "Sept 2026" },
  reviews: [
    { quote: "Six o’clock sessions before work. The only time I could do it, and he never once cancelled.", name: "Aisha K.", when: "Ten sessions, Oct 2026" },
    { quote: "My partner and I train together now. Cheaper, and we actually turn up.", name: "Sam and Jo W.", when: "For two, Aug 2026" },
    { quote: "Online coaching that doesn’t feel like an app. Real check-ins every week.", name: "Ben A.", when: "Online, Oct 2026" },
  ],

  pricesIntro:
    "Pay per session, or save with ten sessions paid upfront and used within four months. Cancelling is free with 24 hours’ notice; later than that, the session counts.",
  // `pick` is the answer the booking form opens with when someone presses this price (see `booking` below).
  services: [
    { name: "Free consultation", detail: "Your goals, any injuries, and how I’d help", price: "Free", pick: "A free consultation" },
    { name: "One-to-one session", detail: "A session planned for you", price: "£45", pick: "One-to-one sessions" },
    { name: "Ten sessions", detail: "Paid upfront, used within four months", price: "£400", pick: "A block of ten" },
    { name: "Sessions for two", detail: "For both: train with a friend or partner", price: "£60", pick: "Sessions for two" },
    { name: "Online coaching", detail: "Per month: a plan, weekly check-ins and a video call", price: "£90", pick: "Online coaching" },
  ],

  about: {
    text: "I work on my own, so the trainer you meet at your free consultation is the one at every session. We start where you are and build from there, at a pace you can keep.",
    photo: ownerPhoto,
    photoAlt: "Callum coaching a client through a dumbbell row",
  },

  process: {
    title: "What happens when you get in touch",
    note: "Four points, and the first meeting is free.",
    // `share` is how much of the row a step takes. `sound` is ring, talk or quiet.
    steps: [
      { title: "You get in touch", share: 16, sound: "ring", meta: "Weekdays 6.00 to 20.00", lines: [{ who: "You", text: "Call, text, WhatsApp or send the form. I’ll get back to you myself." }] },
      {
        title: "We meet", share: 34, sound: "talk", meta: "Free, 30 minutes",
        lines: [
          { who: "Callum", text: "“Hi, I’m Callum. What would you like to work on?”" },
          { who: "You", text: "“I want to get stronger, but my knee plays up.”" },
          { who: "Callum", text: "“Then we plan round it. First, a short health questionnaire.”" },
        ],
      },
      { title: "Your first session", share: 24, sound: "talk", meta: "60 minutes, £45", lines: [{ who: "Callum", text: "“We start where you are. Tell me if anything doesn’t feel right.”" }] },
      { title: "Your plan", share: 26, sound: "quiet", meta: "What we’ll work on, week by week", lines: [{ who: "Callum", text: "Written for you, with what to do on your own between sessions." }] },
    ],
  },

  qualified: {
    body: "I have a Level 3 Diploma in Personal Training, I’m a CIMSPA registered member, no. 0042817, and I’m fully insured.",
    org: "CIMSPA",
    number: "0042817",
    registerUrl: "https://www.cimspa.co.uk/",
  },
  where: {
    body: "At my studio on Burton Road in Kelham Island, at your home within about five miles, or in Weston Park in summer.",
    // x is the middle of the name in percent across the map, y is pixels from its top.
    areas: [
      { name: "Pitsmoor", x: 62, y: 18 },
      { name: "Hillsborough", x: 16, y: 52 },
      { name: "Burngreave", x: 83, y: 92 },
      { name: "Weston Park", x: 41, y: 170 },
    ],
  },
  visit: {
    body: "My studio is in Kelham Island. I also train people at home within about five miles, and in Weston Park in summer.",
    hint: "Before or after work?",
    hintBody: "Early mornings and evenings go first: ask about daytime sessions.",
  },

  // 24h "H.MM" strings. Leave open and close empty for a closed day. Keep Sunday first.
  hours: [
    { day: "Sun", long: "Sunday", open: "", close: "" },
    { day: "Mon", long: "Monday", open: "6.00", close: "20.00" },
    { day: "Tue", long: "Tuesday", open: "6.00", close: "20.00" },
    { day: "Wed", long: "Wednesday", open: "6.00", close: "20.00" },
    { day: "Thu", long: "Thursday", open: "6.00", close: "20.00" },
    { day: "Fri", long: "Friday", open: "6.00", close: "20.00" },
    { day: "Sat", long: "Saturday", open: "7.00", close: "12.00" },
  ],
  // Holidays, as { from: "2026-12-24", to: "2026-12-28", note: "Merry Christmas" }. They show from four weeks before.
  closedDates: [] as { from: string; to?: string; note?: string }[],
  timeZone: "Europe/London",

  booking: {
    title: "Book a free consultation",
    body: "Tell me what you’d like to work on and when suits you. I’ll get back to you myself.",
    question: "What would you like to start with?",
    choices: [
      { label: "A free consultation", detail: "Free, 30 minutes" },
      { label: "One-to-one sessions", detail: "£45 a session" },
      { label: "Sessions for two", detail: "£60 for both" },
      { label: "Online coaching", detail: "£90 a month" },
      { label: "A block of ten", detail: "£400" },
      { label: "I have a question first", detail: "" },
    ],
    // `say` is used on the thank-you card, `send` on the button.
    replies: [
      { label: "Call me", say: "I’ll call you", send: "Call me back" },
      { label: "Text me", say: "I’ll text you", send: "Text me back" },
      { label: "WhatsApp me", say: "I’ll message you on WhatsApp", send: "Message me back" },
    ],
  },

  faqIntro: "Something else? Call, text or WhatsApp me. If I’m with a client, I’ll reply after the session.",
  faq: [
    { q: "Do I need to be fit?", a: "No. We start where you are, and build from there." },
    { q: "Where do we train?", a: "At my studio at 18 Burton Road in Kelham Island, at your home within about five miles, or in Weston Park in summer." },
    { q: "Can I train with an injury?", a: "Usually, yes. You’ll fill in a short health questionnaire first, and if anything needs it, I’ll ask you to check with your GP or physio." },
    { q: "How often should I train?", a: "Two or three sessions a week works for most people, with what you do on your own in between." },
    { q: "What if I need to cancel?", a: "Give me 24 hours’ notice and there’s no charge. Later than that, the session counts." },
  ],

  footerLine: "Call or text me, and we’ll find a time.",
}

export const address = `${site.street}, ${site.city} ${site.postcode}`
export const tel = `tel:${site.phoneIntl}`
