import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useI18n } from '../i18n';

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

export function LanguageSwitcher({ slim = false }: { slim?: boolean }) {
  const { lang, languageMeta, languages, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.common.languageLabel}
        aria-expanded={open}
        className={
          slim
            ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors'
            : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-on-surface transition-colors'
        }
      >
        <Languages className={`w-3.5 h-3.5 ${slim ? 'text-emerald-600' : 'text-primary-container'}`} />
        <span className="max-w-[5.5rem] truncate">{languageMeta.nativeName}</span>
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.common.indianLanguagesOnly}
          className={
            slim
              ? 'absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-zinc-200 shadow-xl py-1.5 z-50'
              : 'absolute right-0 mt-1.5 w-64 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-xl py-1.5 z-50'
          }
        >
          <div
            className={`px-3 py-1.5 border-b flex items-center justify-between text-[10px] font-bold uppercase tracking-wider ${
              slim
                ? 'border-zinc-100 text-emerald-700'
                : 'border-outline-variant/60 text-primary-container'
            }`}
          >
            <span>{t.common.indianLanguagesOnly}</span>
            <span className="opacity-70">{languages.length}</span>
          </div>
          <div className="max-h-72 overflow-y-auto py-1">
            {languages.map((option) => {
              const selected = option.code === lang;
              return (
                <button
                  key={option.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    setLang(option.code);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                    selected
                      ? slim
                        ? 'bg-emerald-50 text-emerald-800 font-bold'
                        : 'bg-secondary-container/70 text-primary font-bold'
                      : slim
                        ? 'text-zinc-700 hover:bg-zinc-50'
                        : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{option.nativeName}</p>
                    <p className="text-[10px] opacity-70 truncate">
                      {option.englishName} · {option.regionLabel}
                    </p>
                  </div>
                  {selected && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        slim ? 'text-emerald-600' : 'text-primary-container'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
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
        <div className="flex items-center gap-2">
          <LanguageSwitcher slim={isSlim} />
          {rightSlot}
        </div>
      </div>
      {subNav}
    </header>
  );
}

export function BrandFooter({ slim = false }: { slim?: boolean }) {
  const { t } = useI18n();

  if (slim) {
    return (
      <footer className="border-t border-zinc-200/80 bg-white mt-8 pb-20 sm:pb-6">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5 font-medium">
            <InfinityLogoMark className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-headline font-bold text-zinc-900">LOCALLOOP</span>
            <span>{t.footer.quickCommerce}</span>
          </div>
          <div className="flex items-center gap-3">
            <span>{t.footer.demoNote}</span>
            <span className="text-zinc-300">•</span>
            <span>{t.footer.stackNote}</span>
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
          <span>{t.footer.connecting}</span>
        </div>
        <div className="flex items-center gap-4">
          <span>{t.footer.demoNote}</span>
          <span className="text-outline-variant">•</span>
          <span>{t.footer.stackNote}</span>
        </div>
      </div>
    </footer>
  );
}
