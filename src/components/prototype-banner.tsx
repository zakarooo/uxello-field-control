export function PrototypeBanner() {
  return (
    <div className="sticky top-0 z-50 border-b border-white/10 bg-navy-950 text-white">
      <div className="page-container flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1.5 text-center text-[10px] font-semibold tracking-wide sm:text-[11px]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-brand-400" aria-hidden="true" />
          Prototype indépendant – non affilié à Uxello ou VINCI Energies
        </span>
        <span className="hidden text-navy-300 sm:inline" aria-hidden="true">
          •
        </span>
        <span className="text-navy-200">Données et procédures fictives</span>
      </div>
    </div>
  );
}
