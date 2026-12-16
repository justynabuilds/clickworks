import s from "./Logo.module.css"

// The brand mark: a barbell on an ink tile.
const path = "M200,64V192a16,16,0,0,1-16,16H168a16,16,0,0,1-16-16V136H104v56a16,16,0,0,1-16,16H72a16,16,0,0,1-16-16V64A16,16,0,0,1,72,48H88a16,16,0,0,1,16,16v56h48V64a16,16,0,0,1,16-16h16A16,16,0,0,1,200,64ZM36,72H32A16,16,0,0,0,16,88v32H8.27A8.18,8.18,0,0,0,0,127.47,8,8,0,0,0,8,136h8v32a16,16,0,0,0,16,16h4a4,4,0,0,0,4-4V76A4,4,0,0,0,36,72Zm220,55.47a8.18,8.18,0,0,0-8.25-7.47H240V88a16,16,0,0,0-16-16h-4a4,4,0,0,0-4,4V180a4,4,0,0,0,4,4h4a16,16,0,0,0,16-16V136h8A8,8,0,0,0,256,127.47Z"

export default function Logo({ size = 30, tile = true, className }: { size?: number; tile?: boolean; className?: string }) {
  if (!tile) {
    return (
      <svg className={className} viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden="true">
        <path d={path} />
      </svg>
    )
  }
  return (
    <span className={s.logo} style={{ "--s": `${size}px` } as React.CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 256 256" fill="currentColor">
        <path d={path} />
      </svg>
    </span>
  )
}
