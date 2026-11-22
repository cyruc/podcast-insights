// A Server Component: the spin is a CSS animation, so it sends no JavaScript.
// role="status" makes screen readers announce the label.
export function Spinner({ label }: { label: string }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-sm text-zinc-500"
    >
      <span
        aria-hidden
        className="size-4 rounded-full border-2 border-zinc-300 border-t-zinc-900 motion-safe:animate-spin dark:border-zinc-700 dark:border-t-zinc-100"
      />
      {label}
    </span>
  );
}
