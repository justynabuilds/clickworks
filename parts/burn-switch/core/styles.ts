// Shadow-root CSS for <burn-switch>. Everything is drawn in a fixed 116 x 54 design box and scaled by --s,
// so the fire shader's coordinates never change.
//
// Custom properties (set them on the element):
//   --burn-switch-focus   focus ring colour

export const STYLES = `
:host { display: inline-block; position: relative; vertical-align: middle; --s: 1; width: calc(116px * var(--s)); height: calc(54px * var(--s)); -webkit-tap-highlight-color: transparent; }
:host([hidden]) { display: none; }
.frame { position: absolute; left: 0; top: 0; width: 116px; height: 54px; transform: scale(var(--s)); transform-origin: 0 0; }
.fs { all: unset; position: absolute; inset: 0; border-radius: 27px; cursor: pointer; --dark: 0; --warm: .3; }
.fs:focus-visible { outline: 2px solid var(--l-focus, var(--burn-switch-focus, var(--cw-focus, #8B8B92))); outline-offset: 9px; }
.fs.night:focus-visible { outline-color: var(--d-focus, var(--burn-switch-focus, var(--cw-focus, #8B8B92))); }
:host([disabled]) .fs { cursor: default; opacity: .55; }
.fs.night { --dark: 1; }
/* the bezel: pearl by day, graphite once it has burnt. Each fades out fully, so no edge of the other shows */
.fs::before, .fs::after { content: ""; position: absolute; inset: -5px; border-radius: 32px; transition: opacity .9s cubic-bezier(.4,0,.2,1); }
.fs::before { opacity: calc(1 - var(--dark)); background: var(--l-rim, linear-gradient(180deg, #FFFFFF 0%, #F1F1F4 60%, #E6E6EB 100%)); box-shadow: inset 0 1px 0 #FFFFFF, inset 0 -1px 1px rgb(20 20 30 / .06), 0 0 0 .5px rgb(20 20 30 / .1), 0 1px 2px rgb(20 20 30 / .1), 0 10px 24px -10px rgb(20 20 30 / .3); }
.fs::after { opacity: var(--dark); background: var(--d-rim, linear-gradient(180deg, #2E2E33 0%, #1F1F23 60%, #18181B 100%)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .045), 0 0 0 .5px rgb(0 0 0 / .6), 0 10px 24px -10px rgb(0 0 0 / .8); }
/* the firebox */
.track { position: absolute; inset: 0; z-index: 1; border-radius: 27px; overflow: hidden; background: var(--l-inside, radial-gradient(120% 90% at 50% 110%, #2A1A12 0%, #161314 55%, #0F0F11 100%)); box-shadow: inset 0 3px 6px rgb(0 0 0 / .55), inset 0 0 0 .5px rgb(0 0 0 / .6); }
.fs.night .track { background: var(--d-inside, radial-gradient(120% 90% at 50% 110%, #2A1A12 0%, #161314 55%, #0F0F11 100%)); }
.track::after { content: ""; position: absolute; inset: 0; border-radius: inherit; z-index: 3; pointer-events: none; background: linear-gradient(180deg, rgb(255 255 255 / .08) 0%, rgb(255 255 255 / 0) 38%); opacity: calc(1 - var(--dark)); transition: opacity .9s; }
canvas.fire { position: absolute; left: -40px; top: -150px; width: 196px; height: 204px; z-index: 2; pointer-events: none; filter: var(--l-fire, none); }
.fs.night canvas.fire { filter: var(--d-fire, none); }
.knob { position: absolute; z-index: 4; left: 5px; top: 5px; width: 44px; height: 44px; border-radius: 50%; will-change: transform; transition: scale .16s cubic-bezier(.23,1,.32,1); box-shadow: 0 1px 1px rgb(20 20 30 / .25), 0 5px 12px -3px rgb(20 20 30 / .4); }
/* the knob gives under the press, before anything burns */
.fs:active .knob { scale: .94; }
.pearl, .knob::before, .knob::after { content: ""; position: absolute; inset: 0; border-radius: 50%; }
.pearl { background: var(--l-knob, radial-gradient(circle at 36% 30%, #FFFFFF 0%, #F4F4F6 48%, #DCDCE2 100%)); box-shadow: inset 0 1px 0 #FFFFFF, inset 0 -2px 3px rgb(20 20 30 / .07); opacity: calc(1 - var(--dark)); transition: opacity .9s cubic-bezier(.4,0,.2,1); }
.knob::before { background: var(--d-knob, radial-gradient(circle at 36% 30%, #4E4E54 0%, #2A2A2F 50%, #161619 100%)); box-shadow: inset 0 1px 0 rgb(255 255 255 / .06); opacity: var(--dark); transition: opacity .9s cubic-bezier(.4,0,.2,1); }
/* the fire lights the knob from below */
.knob::after { background: radial-gradient(90% 70% at 50% 100%, rgb(255 150 60 / .55), rgb(255 120 40 / 0) 70%); mix-blend-mode: multiply; opacity: var(--warm); filter: var(--l-fire, none); }
.fs.night .knob::after { mix-blend-mode: screen; opacity: calc(var(--warm) * .35); filter: var(--d-fire, none); }
@media (prefers-reduced-motion: reduce) { .fs::before, .fs::after, .pearl, .knob::before, .track::after { transition: none; } .fs:active .knob { scale: none; } }
`

/** Global rules for the page transition, scoped to the class set on <html> while a burn runs, so a site's other view transitions are untouched. */
export const PAGE_STYLES = `
:root.burn-vt::view-transition-old(root), :root.burn-vt::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
:root.burn-vt::view-transition-old(root) { z-index: 1; }
:root.burn-vt::view-transition-group(burn-fx), :root.burn-vt::view-transition-group(burn-switch) { animation: none; z-index: 2; }
:root.burn-vt::view-transition-group(burn-switch) { z-index: 3; }
:root.burn-vt::view-transition-new(burn-fx), :root.burn-vt::view-transition-new(burn-switch) { animation: none; }
:root.burn-vt::view-transition-old(burn-fx), :root.burn-vt::view-transition-old(burn-switch) { display: none; }
`
