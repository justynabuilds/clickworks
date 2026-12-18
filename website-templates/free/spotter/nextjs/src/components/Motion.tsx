"use client"

import { useEffect } from "react"
import { start } from "@/scripts/main"

/** Starts everything that moves, once the page is ready. It is all in src/scripts. */
export default function Motion() {
  useEffect(() => start(), [])
  return null
}
