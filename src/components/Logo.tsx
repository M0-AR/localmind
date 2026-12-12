export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path d="M16 3.2v2.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11.6 6.4h8.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M9.4 9.6h13.2l-1.5 14a4 4 0 0 1-4 3.6h-2.2a4 4 0 0 1-4-3.6l-1.5-14Z"
        fill="var(--accent-soft)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M14.1 20.2c-.9-1.4-.5-3.2.9-5.2.3-.5 1-.5 1.3 0 1.4 2 1.8 3.8.9 5.2a1.9 1.9 0 0 1-3.1 0Z"
        fill="var(--accent)"
      />
      <path d="M16 27.2v1.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
