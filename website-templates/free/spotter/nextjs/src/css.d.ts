import "react"

// Lets a style hold the site's own CSS variables, such as --wait.
declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined
  }
}
