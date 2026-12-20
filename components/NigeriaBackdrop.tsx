/**
 * Subtle naira-banknote visual framing (flag green, guilloché seal) shared across every route.
 * Uses pure CSS SVG background layers for seals/text so zero decorative text leaks
 * into Ctrl+A, Ctrl+F, or document.body.innerText. Hidden automatically on print.
 */
export default function NigeriaBackdrop() {
  return (
    <>
      {/* Ambient security-paper watermarks & desktop ledger margin rails (z-0 sits above body paper, below z-10 page content) */}
      <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        {/* Top-right embossed Naira revenue guilloché seal (CSS SVG — zero DOM text nodes) */}
        <div className="ng-seal-naira absolute -top-14 -right-14 size-44 opacity-[0.06] sm:-top-24 sm:-right-24 sm:size-76 lg:-top-24 lg:-right-20 lg:size-[400px] lg:opacity-[0.075]" />

        {/* Bottom-left subtle concentric diamond motif (geometric, not a specific textile tradition) */}
        <svg
          viewBox="0 0 280 280"
          className="absolute -bottom-24 -left-24 hidden size-76 text-naira opacity-[0.065] lg:block"
          fill="none"
        >
          <rect x="44" y="44" width="192" height="192" transform="rotate(45 140 140)" stroke="currentColor" strokeWidth="2.2" />
          <rect x="64" y="64" width="152" height="152" transform="rotate(45 140 140)" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 4" />
          <rect x="88" y="88" width="104" height="104" transform="rotate(45 140 140)" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="140" cy="140" r="32" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="140" cy="140" r="14" stroke="currentColor" strokeWidth="1.6" />
          <line x1="140" y1="12" x2="140" y2="268" stroke="currentColor" strokeWidth="1" opacity="0.55" />
          <line x1="12" y1="140" x2="268" y2="140" stroke="currentColor" strokeWidth="1" opacity="0.55" />
        </svg>

        {/* Desktop vertical Nigerian ledger margin rails (zero DOM text nodes) */}
        <div className="fixed inset-y-12 left-3 hidden flex-col items-center justify-between border-r border-naira/15 pr-2 xl:flex">
          <span className="h-7 w-1 rounded-full bg-naira/40" />
          <span className="ng-rail-left h-56 w-3.5 opacity-45" />
          <span className="h-7 w-1 rounded-full bg-marker/80" />
        </div>

        <div className="fixed inset-y-12 right-3 hidden flex-col items-center justify-between border-l border-naira/15 pl-2 xl:flex">
          <span className="h-7 w-1 rounded-full bg-marker/80" />
          <span className="ng-rail-right h-56 w-3.5 opacity-40" />
          <span className="h-7 w-1 rounded-full bg-naira/40" />
        </div>
      </div>
    </>
  );
}
