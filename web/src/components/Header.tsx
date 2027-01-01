import { Moon, Sun } from "lucide-react";

interface HeaderProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onResetHome: () => void;
}

export function Header({ theme, onToggleTheme, onResetHome }: HeaderProps) {
  return (
    <header className="border-b border-[var(--ep-border)] bg-[var(--ep-bg)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onResetHome();
          }}
          className="inline-flex min-h-[44px] items-center gap-2.5 text-xl font-bold tracking-tight text-[var(--ep-text)] no-underline sm:text-2xl"
        >
          <img
            src="/favicon.svg"
            alt=""
            aria-hidden="true"
            className="h-7 w-7 shrink-0 sm:h-8 sm:w-8"
          />
          <span>ExamPulse</span>
        </a>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === "dark"}
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border border-[var(--ep-border)] bg-[var(--ep-box)] px-3 py-2 text-xs font-medium text-[var(--ep-text)] transition-colors hover:border-[var(--ep-accent)] sm:px-3.5 sm:text-sm"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-4 w-4 text-[var(--ep-accent)]" aria-hidden="true" />
              <span>Light mode</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-[var(--ep-accent)]" aria-hidden="true" />
              <span>Dark mode</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
