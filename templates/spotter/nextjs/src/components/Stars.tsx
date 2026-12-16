const star = "M6.56 0L8.47 4.28L13.12 4.77L9.64 7.9L10.62 12.48L6.56 10.14L2.5 12.48L3.48 7.9L0 4.77L4.65 4.28Z"

export default function Stars() {
  return (
    <svg className="stars" viewBox="0 0 81 15" role="img" aria-label="5 out of 5 stars" fill="currentColor" stroke="currentColor" strokeLinejoin="round">
      {[1, 17, 34, 50, 67].map((x) => <path key={x} d={star} transform={`translate(${x} 1)`} />)}
    </svg>
  )
}
