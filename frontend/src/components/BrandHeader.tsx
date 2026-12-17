import type { ReactNode } from 'react';

interface BrandHeaderProps {
  rightSlot?: ReactNode;
  centerSlot?: ReactNode;
  leftBadge?: ReactNode;
  onLogoClick?: () => void;
  subNav?: ReactNode;
  variant?: 'default' | 'slim';
}

export function InfinityLogoMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />
    </svg>
  );
}

export function BrandHeader({
  rightSlot,
  centerSlot,
  leftBadge,
  onLogoClick,
  subNav,
  variant = 'default',
}: BrandHeaderProps) {
  const isSlim = variant === 'slim';

  return (
    <header
      className={
        isSlim
          ? 'sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200/90'
          : 'sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant/60 shadow-sm'
      }
    >
      <div
        className={
          isSlim
            ? 'max-w-7xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2.5'
            : 'max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3'
        }
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center gap-2 group text-left focus:outline-none"
          >
            <span
              className={
                isSlim
                  ? 'w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105'
                  : 'w-9 h-9 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105'
              }
            >
              <InfinityLogoMark className={isSlim ? 'w-[18px] h-[18px]' : 'w-5 h-5'} />
            </span>
            <span
              className={
                isSlim
                  ? 'font-headline text-lg font-extrabold tracking-tight text-zinc-950'
                  : 'font-headline text-xl font-extrabold tracking-tight text-primary'
              }
            >
              LOCAL<span className={isSlim ? 'text-emerald-600' : ''}>LOOP</span>
            </span>
          </button>
          {leftBadge}
        </div>
        {centerSlot}
        <div className="flex items-center gap-2">{rightSlot}</div>
      </div>
      {subNav}
    </header>
  );
}

export function BrandFooter({ slim = false }: { slim?: boolean }) {
  if (slim) {
    return (
      <footer className="border-t border-zinc-200/80 bg-white mt-8 pb-20 sm:pb-6">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5 font-medium">
            <InfinityLogoMark className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-headline font-bold text-zinc-900">LOCALLOOP</span>
            <span>© 2026 Neighbourhood Quick Commerce</span>
          </div>
          <div className="flex items-center gap-3">
            <span>Demo Environment • Simulated Checkout</span>
            <span className="text-zinc-300">•</span>
            <span>NestJS + PostgreSQL / Supabase</span>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-outline-variant bg-surface-container-low/70 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-on-surface-variant">
        <div className="flex items-center gap-2 font-medium">
          <InfinityLogoMark className="w-4 h-4 text-primary-container" />
          <span className="font-headline font-bold text-primary">LOCALLOOP</span>
          <span>© 2026 Connecting local neighbourhoods</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Demo Environment • Simulated Checkout</span>
          <span className="text-outline-variant">•</span>
          <span>NestJS + PostgreSQL / Supabase</span>
        </div>
      </div>
    </footer>
  );
}
