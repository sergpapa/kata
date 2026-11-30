import type { ReactNode } from 'react';

/**
 * The line icons this interface uses, drawn here rather than installed.
 *
 * The design package's original uses Lucide. A dependency for a handful of glyphs is not worth its supply
 * chain, and Lucide is not vendored in the package, so copying its paths would be guessing at them
 * from memory. These are drawn to the same visual rules — 24px box, 1.75 stroke, round caps and
 * joins, no fill — which is what makes a set look like a set.
 *
 * Every icon here sits beside its own text label, so each is `aria-hidden`: announcing "book, QA
 * Automation Engineering" tells a screen-reader user one thing twice.
 */
function Glyph({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function BookIcon() {
  return (
    <Glyph>
      <path d="M5 4.5h9a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H5z" />
      <path d="M5 4.5v12.5" />
      <path d="M19.5 7.5v12" />
    </Glyph>
  );
}

export function MenuIcon() {
  return (
    <Glyph>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </Glyph>
  );
}

export function ChevronRightIcon() {
  return (
    <Glyph>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </Glyph>
  );
}

export function ArrowRightIcon() {
  return (
    <Glyph>
      <path d="M4.5 12h15" />
      <path d="m13 5.5 6.5 6.5-6.5 6.5" />
    </Glyph>
  );
}
