// A Server Component: plain anchor links plus CSS, so the floating bar sends
// no JavaScript. Smooth scrolling comes from `scroll-behavior` in globals.css.
// The trade-off is that it does not highlight the section you are reading;
// that would need a Client Component watching the scroll position.

const sections = [
  { href: "#summary", label: "Summary" },
  { href: "#chapters", label: "Chapters" },
  { href: "#sponsors", label: "Sponsors" },
  { href: "#transcript", label: "Transcript" },
];

export function FloatingNav() {
  return (
    <nav
      aria-label="Episode sections"
      // The wrapper spans the screen only to center the bar, so it ignores
      // clicks; the bar itself turns them back on.
      className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4"
    >
      <ul className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-full border border-zinc-200 bg-white/80 p-1 shadow-lg backdrop-blur motion-safe:animate-rise dark:border-zinc-800 dark:bg-zinc-900/80">
        {sections.map((section) => (
          <li key={section.href}>
            <a
              href={section.href}
              className="block whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
