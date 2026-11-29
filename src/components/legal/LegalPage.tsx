import type { ReactNode } from "react";
import { Container } from "@/components/ui";

/**
 * Plain text pages the app stores link to (privacy policy, account deletion). Same dark header band as the
 * Journal articles so the transparent navigation stays readable.
 */
export function LegalPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro: string;
  /** ISO date the text last changed, e.g. 2026-11-28. */
  updated: string;
  children: ReactNode;
}) {
  const updatedLabel = new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <article>
      <header className="bg-ink pb-16 pt-32 text-white md:pb-20 md:pt-40">
        <Container className="max-w-[860px]">
          <h1 className="text-display font-semibold">{title}</h1>
          <p className="mt-5 max-w-[680px] text-lead text-white/70">{intro}</p>
          <p className="mt-6 text-sm text-white/55">
            Last updated <time dateTime={updated}>{updatedLabel}</time>
          </p>
        </Container>
      </header>
      <Container className="max-w-[860px] py-14 md:py-20">{children}</Container>
    </article>
  );
}

export function LegalHeading({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 text-h3 font-semibold first:mt-0">{children}</h2>;
}

export function LegalText({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-[17px] leading-[1.8] text-foreground/85">{children}</p>;
}

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-5 space-y-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-[17px] leading-relaxed text-foreground/85">
          <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="font-medium text-primary underline underline-offset-4">
      {children}
    </a>
  );
}
