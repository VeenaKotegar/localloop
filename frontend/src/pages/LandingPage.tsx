import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShoppingBag,
  ShoppingBasket,
  Store,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import { AuthModal } from '../components/AuthModal';
import { api, ApiError } from '../api/client';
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
      setNotice('Demo database restored to fresh sample stores, products, and orders.');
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
              {shopsLive} Local Shops ({cityShops} City • {ruralShops} Rural)
            </span>
            <span className="text-outline-variant">•</span>
            <span className="tabular-nums">{itemsLive} Items Ready</span>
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
            <span>Reset Demo Data</span>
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
            <span>Bangalore City &amp; Bengaluru Rural • Grocery • Pharma • Hardware • Clothing • Electronics</span>
          </div>
          <h1 className="font-headline text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-on-surface tracking-tight leading-[1.12] mb-4">
            Your Neighbourhood,{' '}
            <span className="text-primary-container">Just a Tap Away!</span>
          </h1>
          <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-2xl mx-auto">
            Discover real-time shelf stock from trusted corner stores, pharmacies,
            hardware shops, and boutiques within walking distance.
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
                  Slim Quick-Commerce UI
                </span>
              </div>
              <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">
                I&apos;m a Customer
              </h2>
              <p className="text-sm text-on-surface-variant mb-5">
                Shop fresh groceries, daily essentials, and local finds with instant counter
                pickup or neighbourhood delivery.
              </p>
              <ul className="space-y-2.5 text-sm text-on-surface mb-7">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>Filter Bangalore City &amp; Bengaluru Rural real-time shelves</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>Pay via Credit Card, Debit Card, UPI, or Cash on Delivery</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary-deep shrink-0" />
                  <span>Earn Loyalty Coins (₹50 = 1 Coin = ₹1; ₹15,000+ gives +100 Bonus)</span>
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
                  {busyAction === 'customer' ? 'Signing in...' : 'Demo Customer Login'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAuthDialog({ role: 'customer', mode: 'login' })}
                className="py-3 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-sm transition-colors"
              >
                Register / Sign In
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
                  For Local Merchants
                </span>
              </div>
              <h2 className="font-headline text-2xl font-bold text-on-surface mb-2">
                I&apos;m a Shop Owner
              </h2>
              <p className="text-sm text-on-surface-variant mb-5">
                Bring your neighbourhood store online in minutes with clear, plain-language
                tools built for busy shopkeepers.
              </p>
              <ul className="space-y-2.5 text-sm text-on-surface mb-7">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>Order Prediction for Next Month &amp; SKU restock planner</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>Built-in pricing margin calculator for ₹ profits</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-tertiary-container shrink-0" />
                  <span>Customer &amp; Retailer feedback channel + AI store assistant</span>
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
                    ? 'Signing in...'
                    : 'Demo Retailer Login (Nandi Provisions)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAuthDialog({ role: 'retailer', mode: 'register' })}
                className="py-3 px-4 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-on-surface font-semibold text-sm transition-colors"
              >
                Register Shop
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
                1. Discover Local Stock
              </p>
              <p className="text-xs text-on-surface-variant">
                Search real-time shelves nearby
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-surface-container text-primary-container flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                2. Reserve &amp; Order
              </p>
              <p className="text-xs text-on-surface-variant">
                Split cart across neighbourhood shops
              </p>
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-tertiary-fixed text-tertiary flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                3. Flexible Payments +{' '}
                <span className="text-tertiary">Loyalty Coins</span>
              </p>
              <p className="text-xs text-on-surface-variant">
                UPI, Card, COD · ₹50 = 1 Coin = ₹1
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
