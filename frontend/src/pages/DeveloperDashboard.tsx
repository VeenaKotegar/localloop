import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  LogOut,
  Search,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import type {
  AuthUser,
  DeveloperSubscriptionOverview,
  Region,
  SubscriptionStatus,
} from '../types';

interface DeveloperDashboardProps {
  user: AuthUser;
  onLogout: () => void;
}

export function DeveloperDashboard({ user, onLogout }: DeveloperDashboardProps) {
  const { t, tf, regionLabel, statusLabel } = useI18n();
  const [overview, setOverview] = useState<DeveloperSubscriptionOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyStoreId, setBusyStoreId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<Region | 'All'>('All');
  const [planFilter, setPlanFilter] = useState<'all' | 'yearly' | 'monthly'>('all');
  const [selectedPlanByStore, setSelectedPlanByStore] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  function showToast(kind: 'ok' | 'err', text: string) {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  }

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getDeveloperSubscriptionsOverview();
      setOverview(data);
      setSelectedPlanByStore((prev) => {
        const next: Record<string, string> = { ...prev };
        for (const s of data.stores) {
          if (!next[s.storeId]) {
            next[s.storeId] = s.planCode;
          }
        }
        return next;
      });
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not load developer subscriptions',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredStores = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return overview.stores.filter((store) => {
      if (regionFilter !== 'All' && store.region !== regionFilter) return false;
      if (planFilter === 'yearly' && store.durationYears < 1) return false;
      if (planFilter === 'monthly' && store.durationYears >= 1) return false;
      if (!q) return true;
      return (
        store.storeName.toLowerCase().includes(q) ||
        store.ownerName.toLowerCase().includes(q) ||
        store.ownerPhone.includes(q) ||
        store.locality.toLowerCase().includes(q)
      );
    });
  }, [overview, search, regionFilter, planFilter]);

  async function handleAssignPlan(storeId: string, planCode: string, extendYears?: number) {
    setBusyStoreId(storeId);
    try {
      const updated = await api.developerAssignStorePlan(storeId, {
        planCode,
        extendYears,
      });
      setOverview(updated);
      showToast('ok', t.devSub.updatedToast);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not update store license',
      );
    } finally {
      setBusyStoreId(null);
    }
  }

  async function handleStatusChange(
    storeId: string,
    nextStatus: SubscriptionStatus,
    autoRenew: boolean,
  ) {
    setBusyStoreId(storeId);
    try {
      const updated = await api.developerUpdateStoreSubStatus(storeId, {
        status: nextStatus,
        autoRenew,
      });
      setOverview(updated);
      showToast('ok', t.devSub.updatedToast);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not update subscription status',
      );
    } finally {
      setBusyStoreId(null);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <BrandHeader
        centerSlot={
          <div className="hidden md:flex items-center gap-2 text-xs font-medium text-on-surface-variant">
            <span className="px-2.5 py-1 rounded-full bg-secondary-container text-primary-container font-bold">
              {t.devSub.roleLabel}
            </span>
            <span className="font-semibold text-on-surface">{t.devSub.consoleTitle}</span>
            <span>•</span>
            <span>{user.name}</span>
          </div>
        }
        rightSlot={
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-container"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.common.logout}</span>
          </button>
        }
      />

      {toast && (
        <div className="fixed top-20 right-4 z-50 px-4 py-3 rounded-xl bg-primary-container text-on-primary text-xs font-semibold shadow-lg">
          {toast.text}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-primary-container text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t.devSub.landingBadge}</span>
            </div>
            <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface">
              {t.devSub.consoleTitle}
            </h1>
            <p className="text-sm text-on-surface-variant mt-0.5">{t.devSub.consoleSub}</p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-soft/60 border border-amber/40 text-xs text-on-surface font-medium">
          {overview?.simulatedNotice ?? t.devSub.landingDesc}
        </div>

        {loading || !overview ? (
          <div className="p-10 text-center text-sm text-on-surface-variant">
            {t.common.loadingApp}
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-on-surface-variant">
                  {t.devSub.kpiTotalStores}
                </p>
                <p className="font-headline text-3xl font-extrabold text-on-surface mt-1 tabular-nums">
                  {overview.summary.totalStores}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-on-surface-variant">
                  {t.devSub.kpiActivePaid}
                </p>
                <p className="font-headline text-3xl font-extrabold text-primary-container mt-1 tabular-nums">
                  {overview.summary.activePaidStores}
                </p>
              </div>
              <div className="bg-secondary-container/70 border border-secondary-fixed-dim rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-primary-container">
                  {t.devSub.kpiMultiYear}
                </p>
                <p className="font-headline text-3xl font-extrabold text-primary mt-1 tabular-nums">
                  {overview.summary.multiYearStores}
                </p>
              </div>
              <div className="bg-primary-container text-on-primary rounded-xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-primary-fixed">
                  {t.devSub.kpiRevenue}
                </p>
                <p className="font-headline text-3xl font-extrabold mt-1 tabular-nums">
                  ₹{overview.summary.annualRevenueTotal.toLocaleString('en-IN')}
                </p>
              </div>
            </section>

            {/* Filter Bar */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.devSub.tableShop}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['All', 'Bangalore City', 'Bengaluru Rural'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegionFilter(r)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                      regionFilter === r
                        ? 'bg-primary-container text-on-primary'
                        : 'bg-surface border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {regionLabel(r)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'all', label: t.devSub.filterAll },
                    { key: 'yearly', label: t.devSub.filterYearly },
                    { key: 'monthly', label: t.devSub.filterMonthly },
                  ] as const
                ).map((pf) => (
                  <button
                    key={pf.key}
                    type="button"
                    onClick={() => setPlanFilter(pf.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                      planFilter === pf.key
                        ? 'bg-tertiary-fixed text-tertiary border border-tertiary-fixed-dim'
                        : 'bg-surface border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Stores Yearly License Table */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container-low border-b border-outline-variant uppercase text-on-surface-variant">
                    <tr>
                      <th className="px-4 py-3 font-bold">{t.devSub.tableShop}</th>
                      <th className="px-4 py-3 font-bold">{t.devSub.tablePlan}</th>
                      <th className="px-4 py-3 font-bold">{t.devSub.tableExpiry}</th>
                      <th className="px-4 py-3 font-bold">{t.devSub.tableInvoice}</th>
                      <th className="px-4 py-3 font-bold">{t.devSub.tableActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {filteredStores.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-on-surface-variant"
                        >
                          {t.devSub.noStoresMatch}
                        </td>
                      </tr>
                    ) : (
                      filteredStores.map((store) => {
                        const isBusy = busyStoreId === store.storeId;
                        const selectedPlan =
                          selectedPlanByStore[store.storeId] ?? store.planCode;
                        const extendTarget =
                          store.planCode === 'free-starter'
                            ? 'standard-annual'
                            : store.planCode;
                        return (
                          <tr
                            key={store.storeId}
                            className="hover:bg-surface-container-low/40 align-top"
                          >
                            <td className="px-4 py-3.5">
                              <div className="flex items-start gap-2">
                                <Store className="w-4 h-4 text-primary-container shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-headline font-bold text-sm text-on-surface">
                                    {store.storeName}
                                  </p>
                                  <p className="text-on-surface-variant">
                                    {store.ownerName} · {store.ownerPhone}
                                  </p>
                                  <p className="text-[11px] text-primary-container">
                                    {regionLabel(store.region)} · {store.locality}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span className="px-2 py-0.5 rounded-full bg-secondary-container text-primary-container font-bold">
                                  {store.planName}
                                </span>
                                {store.durationYears >= 1 && (
                                  <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-tertiary font-bold">
                                    {tf(t.devSub.yearsLabel, { count: store.durationYears })}
                                  </span>
                                )}
                              </div>
                              <p className="font-semibold tabular-nums">
                                ₹{store.price.toLocaleString('en-IN')} ·{' '}
                                <span
                                  className={
                                    store.status === 'Active'
                                      ? 'text-secondary-deep font-bold'
                                      : 'text-error font-bold'
                                  }
                                >
                                  {statusLabel(store.status)}
                                </span>
                              </p>
                            </td>
                            <td className="px-4 py-3.5 tabular-nums text-on-surface-variant">
                              <div className="flex items-center gap-1">
                                <CalendarClock className="w-3.5 h-3.5 text-primary-container" />
                                <span>
                                  {store.endsAt
                                    ? new Date(store.endsAt).toLocaleDateString('en-IN')
                                    : '∞'}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 tabular-nums">
                              {store.latestInvoiceCode ? (
                                <div>
                                  <p className="font-semibold text-on-surface">
                                    {store.latestInvoiceCode}
                                  </p>
                                  <p className="text-on-surface-variant">
                                    ₹{store.latestInvoiceAmount.toLocaleString('en-IN')}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-on-surface-variant">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <select
                                  value={selectedPlan}
                                  onChange={(e) =>
                                    setSelectedPlanByStore((prev) => ({
                                      ...prev,
                                      [store.storeId]: e.target.value,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-xs"
                                >
                                  {overview.plans.map((p) => (
                                    <option key={p.id} value={p.code}>
                                      {p.name} (₹{p.price.toLocaleString('en-IN')})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAssignPlan(store.storeId, selectedPlan)
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary font-bold disabled:opacity-50"
                                >
                                  {t.devSub.assignBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleAssignPlan(store.storeId, extendTarget, 1)
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-primary-container text-primary-container hover:bg-secondary-container/40 font-bold disabled:opacity-50"
                                >
                                  {t.devSub.extend1YrBtn}
                                </button>
                              </div>
                              {store.subscriptionId && store.tier !== 'Free' && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleStatusChange(
                                        store.storeId,
                                        store.status === 'Active' ? 'Cancelled' : 'Active',
                                        store.status !== 'Active',
                                      )
                                    }
                                    className="text-[11px] font-semibold text-tertiary hover:underline"
                                  >
                                    {store.status === 'Active'
                                      ? t.retailer.cancelRenewalBtn
                                      : 'Reactivate License'}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent Audit Events */}
            {overview.recentEvents.length > 0 && (
              <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="w-5 h-5 text-primary-container" />
                  <h2 className="font-headline font-bold text-base text-on-surface">
                    {t.devSub.eventsTitle}
                  </h2>
                </div>
                <div className="divide-y divide-outline-variant/50 text-xs">
                  {overview.recentEvents.slice(0, 8).map((ev) => (
                    <div
                      key={ev.id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-secondary-deep shrink-0" />
                        <span className="font-bold text-on-surface">{ev.storeName}</span>
                        <span className="px-2 py-0.5 rounded bg-surface-container text-[10px] font-bold text-primary-container">
                          {ev.eventType}
                        </span>
                        <span className="text-on-surface-variant">{ev.description}</span>
                      </div>
                      <span className="text-[11px] text-on-surface-variant tabular-nums">
                        {new Date(ev.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <BrandFooter />
    </div>
  );
}
