export function Label({ children }: { children: string }) {
  return <p className="flex gap-2 text-base md:text-lg"><span data-slash aria-hidden className="inline-block text-accent">/</span>{children}</p>;
}
export function CircleLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} data-magnetic className="circle relative grid max-md:mx-auto size-36 shrink-0 place-items-center rounded-full border border-fg p-4 text-center text-lg leading-tight"><span className="relative">{children}</span></a>;
}
/** Two halves of one pill. With data-split they tilt apart and the lines turn into an X. */
export function Halves({ children }: { children: string }) {
  return <><span className="half half-a">{children}</span><span aria-hidden className="half half-b"><span className="lines"><i /><i /></span></span></>;
}
