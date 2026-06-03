type LogoMarkProps = {
  withText?: boolean;
  tone?: "light" | "dark";
};

export function LogoMark({ withText = true, tone = "dark" }: LogoMarkProps) {
  return (
    <div className="logo-lockup" data-tone={tone}>
      <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="10" y="8" width="40" height="48" rx="9" fill="currentColor" opacity="0.18" />
        <path d="M18 42V22l12 13 12-13v20h-8v-9l-4 5-4-5v9h-8Z" fill="currentColor" />
        <path d="M21 21 13 32l8 11" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path d="M43 21 51 32 43 43" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <path d="M9 47c13 8 36 7 49-11" fill="none" stroke="#f0b429" strokeWidth="3" strokeLinecap="round" />
        <circle cx="55" cy="24" r="3" fill="#f0b429" />
      </svg>
      {withText ? (
        <span className="logo-text">
          market<span>source</span>arc
        </span>
      ) : null}
    </div>
  );
}
