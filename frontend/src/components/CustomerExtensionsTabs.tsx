import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  CheckCircle2,
  History,
  Megaphone,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { api, ApiError, resolveMediaUrl } from '../api/client';
import { useI18n } from '../i18n';
import type {
  GroupDeal,
  PaymentMethod,
  PromotionCampaign,
  SavedDiscoveryOverview,
} from '../types';

interface GroupDealsTabProps {
  deals: GroupDeal[];
  defaultAddress: string;
  onChanged: () => Promise<void>;
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function CustomerGroupDealsTab({
  deals,
  defaultAddress,
  onChanged,
  onToast,
}: GroupDealsTabProps) {
  const { t, tf, statusLabel, paymentLabel } = useI18n();
  const [joinQtyMap, setJoinQtyMap] = useState<Record<string, number>>({});
  const [checkoutDealId, setCheckoutDealId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiId, setUpiId] = useState('karthik@okaxis');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleJoin(dealId: string) {
    const qty = Math.max(1, joinQtyMap[dealId] ?? 1);
    setBusyId(dealId);
    try {
      const updated = await api.joinGroupDeal(dealId, qty);
      onToast(
        'ok',
        updated.status === 'Successful'
          ? `Deal target reached! Complete checkout at ₹${updated.dealPrice}/unit.`
          : `Joined group deal for ${qty} unit(s)!`,
      );
      await onChanged();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Unable to join group deal');
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeave(dealId: string) {
    setBusyId(dealId);
    try {
      await api.leaveGroupDeal(dealId);
      onToast('ok', 'Left group deal and freed participant slot.');
      await onChanged();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Unable to leave group deal');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCheckoutDeal(e: FormEvent, deal: GroupDeal) {
    e.preventDefault();
    setBusyId(deal.id);
    try {
      const res = await api.checkoutGroupDeal(deal.id, {
        paymentMethod,
        paymentDetails: paymentMethod === 'UPI' ? { upiId: upiId.trim() } : undefined,
        address: deal.mode === 'Delivery' ? defaultAddress : undefined,
      });
      setCheckoutDealId(null);
      onToast('ok', `Group deal order ${res.orderCode} placed (₹${res.total})!`);
      await onChanged();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Deal checkout failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-headline text-lg font-extrabold text-zinc-950">
            {t.extensions.groupDealsTitle}
          </h1>
          <p className="text-xs text-zinc-500">
            {t.extensions.groupDealsSubtitle}
          </p>
        </div>
      </div>

      {deals.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-xs text-zinc-500">
          {t.extensions.noDeals}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {deals.map((deal) => {
            const pct = Math.min(100, Math.round((deal.currentQty / deal.minQty) * 100));
            const myStatus = deal.myParticipation?.status;
            return (
              <article
                key={deal.id}
                className="bg-white border border-zinc-200/90 rounded-xl p-3.5 space-y-3 shadow-sm flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={resolveMediaUrl(deal.imageUrl)}
                        alt={deal.productName}
                        className="w-11 h-11 rounded-lg object-cover border border-zinc-200 bg-zinc-50 shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="font-headline font-bold text-sm text-zinc-950 truncate">
                          {deal.title}
                        </h2>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {deal.productName} ({deal.variant}) · {deal.storeName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                        deal.status === 'Successful'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : deal.status === 'Open'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-zinc-100 text-zinc-500'
                      }`}
                    >
                      {statusLabel(deal.status)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-zinc-50 border border-zinc-200/60 rounded-lg px-3 py-2">
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="font-headline text-lg font-extrabold text-zinc-950">
                        ₹{deal.dealPrice}
                      </span>
                      <span className="text-[11px] line-through text-zinc-400">
                        ₹{deal.normalPrice}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold tabular-nums">
                      {tf(t.extensions.saveUnitFormat, { amount: deal.savingsPerUnit })}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium text-zinc-600 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-600" />
                        {tf(t.extensions.targetFormat, {
                          current: deal.currentQty,
                          min: deal.minQty,
                          joined: deal.participantCount,
                        })}
                      </span>
                      <span>{tf(t.extensions.maxFormat, { max: deal.maxQty })}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-zinc-400">
                      {deal.mode === 'Pickup' ? t.common.pickup : t.common.delivery} ·{' '}
                      {new Date(deal.endsAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  {myStatus === 'Converted' && (
                    <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.extensions.convertedMsg}</span>
                    </div>
                  )}

                  {deal.status === 'Open' && myStatus !== 'Joined' && deal.remainingQty > 0 && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={deal.remainingQty}
                        value={joinQtyMap[deal.id] ?? 1}
                        onChange={(e) =>
                          setJoinQtyMap((prev) => ({
                            ...prev,
                            [deal.id]: Number(e.target.value),
                          }))
                        }
                        className="w-16 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={busyId === deal.id}
                        onClick={() => handleJoin(deal.id)}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                      >
                        {t.extensions.joinDealBtn}
                      </button>
                    </div>
                  )}

                  {deal.status === 'Open' && myStatus === 'Joined' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {tf(t.extensions.joinedStatus, {
                          qty: deal.myParticipation?.qty ?? 1,
                          remaining: Math.max(0, deal.minQty - deal.currentQty),
                        })}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === deal.id}
                        onClick={() => handleLeave(deal.id)}
                        className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold"
                      >
                        {t.extensions.leaveBtn}
                      </button>
                    </div>
                  )}

                  {deal.status === 'Successful' &&
                    myStatus === 'Joined' &&
                    (checkoutDealId === deal.id ? (
                      <form
                        onSubmit={(e) => handleCheckoutDeal(e, deal)}
                        className="space-y-2 p-2.5 rounded-lg bg-zinc-50 border border-zinc-200"
                      >
                        <div className="flex gap-1.5">
                          {(['UPI', 'COD'] as const).map((pm) => (
                            <button
                              key={pm}
                              type="button"
                              onClick={() => setPaymentMethod(pm)}
                              className={`flex-1 py-1 rounded-md text-[11px] font-bold ${
                                paymentMethod === pm
                                  ? 'bg-zinc-950 text-white'
                                  : 'bg-white border border-zinc-200 text-zinc-700'
                              }`}
                            >
                              {paymentLabel(pm)}
                            </button>
                          ))}
                        </div>
                        {paymentMethod === 'UPI' && (
                          <input
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            placeholder="UPI ID"
                            className="w-full px-2.5 py-1 rounded-md border border-zinc-200 bg-white text-xs"
                          />
                        )}
                        <div className="flex gap-1.5">
                          <button
                            type="submit"
                            disabled={busyId === deal.id}
                            className="flex-1 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-bold"
                          >
                            {t.extensions.confirmDealBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCheckoutDealId(null)}
                            className="px-2.5 py-1.5 rounded-md border border-zinc-200 text-xs text-zinc-600"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCheckoutDealId(deal.id)}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {tf(t.extensions.checkoutBtn, {
                            qty: deal.myParticipation?.qty ?? 1,
                            price: deal.dealPrice,
                          })}
                        </span>
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface SavedAndPromosTabProps {
  savedOverview: SavedDiscoveryOverview | null;
  eligiblePromotions: PromotionCampaign[];
  onRemoveSaved: (productId: string) => Promise<void>;
  onAddToCart: (productId: string) => void;
  onRerunSearch: (query: string) => void;
  onClearHistory: () => Promise<void>;
}

export function CustomerSavedAndPromosTab({
  savedOverview,
  eligiblePromotions,
  onRemoveSaved,
  onAddToCart,
  onRerunSearch,
  onClearHistory,
}: SavedAndPromosTabProps) {
  const { t, tf, regionLabel } = useI18n();
  return (
    <section className="space-y-4">
      <div>
        <h1 className="font-headline text-lg font-extrabold text-zinc-950">
          {t.extensions.savedTitle}
        </h1>
        <p className="text-xs text-zinc-500">
          {t.extensions.savedSubtitle}
        </p>
      </div>

      {/* Targeted Active Promotions */}
      <div className="bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-emerald-600" />
          <h2 className="font-headline font-bold text-sm text-zinc-950">
            {tf(t.extensions.activePromos, { count: eligiblePromotions.length })}
          </h2>
        </div>
        {eligiblePromotions.length === 0 ? (
          <p className="text-xs text-zinc-500">
            {t.extensions.noPromos}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {eligiblePromotions.map((pr) => (
              <div
                key={pr.id}
                className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                    <Sparkles className="w-2.5 h-2.5" />
                    {pr.campaignType}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-500">
                    {regionLabel(pr.targetRegion)} {pr.targetLocality ? `· ${pr.targetLocality}` : ''}
                  </span>
                </div>
                <h3 className="font-headline font-bold text-xs text-zinc-950">
                  {pr.title}
                </h3>
                <p className="text-[11px] text-zinc-600 line-clamp-2">{pr.description}</p>
                <p className="text-[10px] font-semibold text-emerald-700">
                  {pr.storeName} · {new Date(pr.endsAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Saved Products */}
        <div className="lg:col-span-7 bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-emerald-600" />
            <h2 className="font-headline font-bold text-sm text-zinc-950">
              {tf(t.extensions.savedProducts, {
                count: savedOverview?.savedProducts.length ?? 0,
              })}
            </h2>
          </div>
          {!savedOverview || savedOverview.savedProducts.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {t.extensions.noSavedProducts}
            </p>
          ) : (
            <div className="space-y-2">
              {savedOverview.savedProducts.map((sp) => (
                <div
                  key={sp.savedId}
                  className="p-2.5 rounded-lg border border-zinc-200/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-zinc-900 truncate">
                      {sp.name} ({sp.variant})
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate tabular-nums">
                      {sp.storeName} · ₹{sp.price}
                      {sp.isUnavailable
                        ? ` · ${t.common.outOfStock}`
                        : ` · ${tf(t.common.leftCount, { count: sp.availableStock })}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={sp.isUnavailable}
                      onClick={() => onAddToCart(sp.productId)}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-40"
                    >
                      {t.common.add}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveSaved(sp.productId)}
                      className="p-1 rounded-md text-rose-500 hover:bg-rose-50"
                      aria-label="Remove saved product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Searches */}
        <div className="lg:col-span-5 bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              <h2 className="font-headline font-bold text-sm text-zinc-950">
                {t.extensions.recentSearches}
              </h2>
            </div>
            {savedOverview && savedOverview.recentSearches.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearHistory()}
                className="text-[11px] font-semibold text-rose-600 hover:underline"
              >
                {t.extensions.clearBtn}
              </button>
            )}
          </div>
          {!savedOverview || savedOverview.recentSearches.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {t.extensions.noRecentSearches}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {savedOverview.recentSearches.map((rs) => (
                <button
                  key={rs.id}
                  type="button"
                  onClick={() => onRerunSearch(rs.query)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-emerald-50 hover:text-emerald-700 text-xs font-medium text-zinc-700 transition-colors"
                >
                  {rs.query}
                  {rs.region !== 'All' ? ` (${rs.region})` : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
