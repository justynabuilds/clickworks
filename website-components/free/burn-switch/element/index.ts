import { BurnSwitchElement } from "./burn-switch-element"

export { BurnSwitchElement }
export type { BurnSwitchColors, ThemeChangeDetail } from "./burn-switch-element"
export { burnPage, canBurn } from "./burn"

if (typeof customElements !== "undefined" && !customElements.get("burn-switch")) customElements.define("burn-switch", BurnSwitchElement)

declare global {
  interface HTMLElementTagNameMap {
    "burn-switch": BurnSwitchElement
  }
}
