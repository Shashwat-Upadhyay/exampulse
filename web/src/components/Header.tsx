import { Moon, Sun } from "lucide-react";

interface HeaderProps {
  theme: "light" | "dark";
  activeTab: "brief" | "resources";
  onSelectTab: (tab: "brief" | "resources") => void;
  onToggleTheme: () => void;
  onResetHome: () => void;
}

export function Header({
  theme,
  activeTab,
  onSelectTab,
  onToggleTheme,
  onResetHome,
}: HeaderProps) {
  return (
    <header className="border-b border-[var(--ep-border)] bg-[var(--ep-bg)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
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

        <div className="flex items-center gap-2 sm:gap-3">
          <nav
            aria-label="Primary navigation"
            className="flex items-center border border-[var(--ep-border)] bg-[var(--ep-box)]"
          >
            <button
              type="button"
              aria-current={activeTab === "brief" ? "page" : undefined}
              onClick={() => onSelectTab("brief")}
              className={`min-h-[44px] px-3 py-2 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                activeTab === "brief"
                  ? "bg-[var(--ep-accent)] text-[var(--ep-accent-text)]"
                  : "text-[var(--ep-text)] hover:bg-[var(--ep-tint)]"
              }`}
            >
              Daily Brief
            </button>
            <button
              type="button"
              aria-current={activeTab === "resources" ? "page" : undefined}
              onClick={() => onSelectTab("resources")}
              className={`min-h-[44px] border-l border-[var(--ep-border)] px-3 py-2 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                activeTab === "resources"
                  ? "bg-[var(--ep-accent)] text-[var(--ep-accent-text)]"
                  : "text-[var(--ep-text)] hover:bg-[var(--ep-tint)]"
              }`}
            >
              Resources
            </button>
          </nav>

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
      </div>
    </header>
  );
}
