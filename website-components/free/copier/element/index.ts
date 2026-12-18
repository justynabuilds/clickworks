import { PhotoCopierElement } from "./copier-element"

export { PhotoCopierElement }
export type { CopiedDetail } from "./copier-element"

if (typeof customElements !== "undefined" && !customElements.get("photo-copier")) customElements.define("photo-copier", PhotoCopierElement)

declare global {
  interface HTMLElementTagNameMap {
    "photo-copier": PhotoCopierElement
  }
}
