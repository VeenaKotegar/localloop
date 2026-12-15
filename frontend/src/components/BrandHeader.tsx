import type { ReactNode } from 'react';
import { Leaf } from 'lucide-react';

interface BrandHeaderProps {
  rightSlot?: ReactNode;
  centerSlot?: ReactNode;
  leftBadge?: ReactNode;
  onLogoClick?: () => void;
  subNav?: ReactNode;
}

export function BrandHeader({
  rightSlot,
  centerSlot,
  leftBadge,
  onLogoClick,
  subNav,
}: BrandHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest/95 backdrop-blur-sm border-b border-outline-variant/60 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onLogoClick}
            className="flex items-center gap-2.5 group text-left focus:outline-none"
          >
            <span className="w-9 h-9 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105">
              <Leaf className="w-5 h-5" />
            </span>
            <span className="font-headline text-xl font-extrabold tracking-tight text-primary">
              LOCALLOOP
            </span>
          </button>
          {leftBadge}
        </div>
        {centerSlot}
        <div className="flex items-center gap-2.5">{rightSlot}</div>
      </div>
      {subNav}
    </header>
  );
}

export function BrandFooter() {
  return (
    <footer className="border-t border-outline-variant bg-surface-container-low/70 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-on-surface-variant">
        <div className="flex items-center gap-2 font-medium">
          <span className="font-headline font-bold text-primary">LOCALLOOP</span>
          <span>© 2026 Connecting local neighbourhoods • Eucalyptus &amp; Sand Edition</span>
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
