import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Store,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import { AuthModal } from '../components/AuthModal';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import type { AuthResponse, MarketplaceSummary, UserRole } from '../types';

interface LandingPageProps {
  summary: MarketplaceSummary | null;
  initialInviteCode?: string;
  onAuthenticated: (auth: AuthResponse) => void;
  onDemoReset: () => Promise<void>;
}

export function LandingPage({
  summary,
  initialInviteCode,
  onAuthenticated,
  onDemoReset,
}: LandingPageProps) {
  const { t, tf } = useI18n();
  const [authDialog, setAuthDialog] = useState<{
    role: UserRole;
    mode: 'login' | 'register';
  } | null>(() =>
    initialInviteCode ? { role: 'customer', mode: 'register' } : null,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleDemoLogin(role: UserRole) {
    setBusyAction(role);
    setNotice(null);
    try {
      const auth = await api.demoLogin(role);
      onAuthenticated(auth);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Demo login failed');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReset() {
    setBusyAction('reset');
    setNotice(null);
    try {
      await onDemoReset();
      setNotice(t.landing.resetNotice);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Reset failed');
    } finally {
      setBusyAction(null);
    }
  }

  const shopsLive = summary?.liveShopsCount ?? 10;
  const cityShops = summary?.bangaloreCityShops ?? 6;
  const ruralShops = summary?.bengaluruRuralShops ?? 4;
  const itemsLive = summary?.availableItemsCount ?? 21;
  const locality = summary?.featuredLocality ?? 'Indiranagar, Bangalore City';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <BrandHeader
        centerSlot={
          <div className="hidden lg:flex items-center gap-2.5 bg-surface-container-lowest border border-outline-variant rounded-full px-4 py-1.5 text-xs font-medium text-on-surface-variant shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
            </span>
            <span>{locality}</span>
            <span className="text-outline-variant">•</span>
            <span className="text-on-surface font-semibold tabular-nums">
              {tf(t.landing.shopsSummary, { total: shopsLive, city: cityShops, rural: ruralShops })}
            </span>
            <span className="text-outline-variant">•</span>
            <span className="tabular-nums">{tf(t.landing.itemsReady, { count: itemsLive })}</span>
          </div>
        }
        rightSlot={
          <button
            type="button"
            onClick={handleReset}
            disabled={busyAction === 'reset'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${busyAction === 'reset' ? 'animate-spin' : ''}`}
            />
            <span>{t.common.resetDemo}</span>
          </button>
        }
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-10 md:py-14 flex flex-col justify-center">
        {notice && (
          <div className="max-w-3xl mx-auto w-full mb-6 px-4 py-3 rounded-xl bg-secondary-container border border-secondary-fixed-dim text-on-secondary-fixed text-sm font-medium text-center">
            {notice}
          </div>
        )}

        {/* Warm Editorial Hero */}
        <section className="text-center max-w-3xl mx-auto mb-10 md:mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary-container/80 border border-secondary-fixed-dim text-on-secondary-fixed-variant text-xs font-semibold mb-5">
            <span className="w-2 h-2 rounded-full bg-tertiary-container" />
            <span>{t.landing.heroBadge}</span>
          </div>
          <h1 className="font-headline text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-on-surface tracking-tight leading-[1.12] mb-4">
            {t.landing.heroTitleLead}{' '}
            <span className="text-primary-container">{t.landing.heroTitleHighlight}</span>
          </h1>
          <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-2xl mx-auto">
            {t.landing.heroSubtitle}
          </p>
        </section>

        {/* Side-by-Side Role Entry Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 max-w-5xl mx-auto w-full mb-10">
          {/* Customer Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-7 lg:p-8 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-12 h-12 rounded-xl bg-secondary-container text-on-secondary-fixed-variant flex items-center justify-center">
                  <ShoppingBasket className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                  {t.landing.customerBadge}
                </span>
              </div>
              <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">
                {t.landing.customerTitle}
              </h2>
              <p className="text-sm text-on-surface-variant mb-5">
                {t.landing.customerSubtitle}
              </p>
              <ul className="space-y-2.5 text-sm text-on-surface mb-7">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>{t.landing.customerBullet1}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>{t.landing.customerBullet2}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>{t.landing.customerBullet3}</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('customer')}
                disabled={busyAction !== null}
                className="flex-1 py-3 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>
                  {busyAction === 'customer' ? t.landing.signingIn : t.landing.demoCustomerLogin}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAuthDialog({ role: 'customer', mode: 'login' })}
                className="py-3 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-sm transition-colors"
              >
                {t.landing.registerSignIn}
              </button>
            </div>
          </div>

          {/* Shop Owner Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-7 lg:p-8 flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="w-12 h-12 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full bg-tertiary-fixed/70 border border-tertiary-fixed-dim text-xs font-semibold text-tertiary">
                  {t.landing.retailerBadge}
                </span>
              </div>
              <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">
                {t.landing.retailerTitle}
              </h2>
              <p className="text-sm text-on-surface-variant mb-5">
                {t.landing.retailerSubtitle}
              </p>
              <ul className="space-y-2.5 text-sm text-on-surface mb-7">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>{t.landing.retailerBullet1}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>{t.landing.retailerBullet2}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>{t.landing.retailerBullet3}</span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('retailer')}
                disabled={busyAction !== null}
                className="flex-1 py-3 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>
                  {busyAction === 'retailer'
                    ? t.landing.signingIn
                    : t.landing.demoRetailerLogin}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAuthDialog({ role: 'retailer', mode: 'register' })}
                className="py-3 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-sm transition-colors"
              >
                {t.landing.registerShop}
              </button>
            </div>
          </div>
        </section>

        {/* Developer Subscription Console Entry */}
        <section className="max-w-5xl mx-auto w-full mb-8">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-primary-container flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-headline text-base font-bold text-on-surface">
                    {t.devSub.landingTitle}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[11px] font-bold">
                    {t.devSub.landingBadge}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t.devSub.landingDesc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleDemoLogin('developer')}
                disabled={busyAction !== null}
                className="px-4 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-xs transition-colors disabled:opacity-60"
              >
                {busyAction === 'developer'
                  ? t.landing.signingIn
                  : t.devSub.landingDemoBtn}
              </button>
              <button
                type="button"
                onClick={() => setAuthDialog({ role: 'developer', mode: 'login' })}
                className="px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-xs transition-colors"
              >
                {t.devSub.landingSignInBtn}
              </button>
            </div>
          </div>
        </section>

        {/* 3-Step Visual Flow Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto w-full">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-container text-primary-container flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                {t.landing.step1Title}
              </p>
              <p className="text-xs text-on-surface-variant">
                {t.landing.step1Desc}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-container text-primary-container flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                {t.landing.step2Title}
              </p>
              <p className="text-xs text-on-surface-variant">
                {t.landing.step2Desc}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-tertiary-fixed text-tertiary flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                {t.landing.step3TitleLead}{' '}
                <span className="text-tertiary">{t.landing.step3TitleAccent}</span>
              </p>
              <p className="text-xs text-on-surface-variant">
                {t.landing.step3Desc}
              </p>
            </div>
          </div>
        </section>
      </main>

      <BrandFooter />

      {authDialog && (
        <AuthModal
          initialRole={authDialog.role}
          initialMode={authDialog.mode}
          initialInviteCode={initialInviteCode}
          onClose={() => setAuthDialog(null)}
          onSuccess={(auth) => {
            setAuthDialog(null);
            onAuthenticated(auth);
          }}
        />
      )}
    </div>
  );
}
