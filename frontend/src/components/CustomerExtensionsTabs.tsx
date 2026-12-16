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
          ? `Deal target reached! You can now complete Group Deal checkout at ₹${updated.dealPrice}/unit.`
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
    <section className="space-y-5">
      <div>
        <h1 className="font-headline text-2xl font-bold text-on-surface">
          Neighbourhood Group Deals
        </h1>
        <p className="text-sm text-on-surface-variant">
          Pool bulk orders with neighbours across Bangalore City &amp; Bengaluru Rural. Group discounts unlock once the minimum target is reached before expiry.
        </p>
      </div>

      {deals.length === 0 ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center text-sm text-on-surface-variant">
          No active group deals in this region right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {deals.map((deal) => {
            const pct = Math.min(100, Math.round((deal.currentQty / deal.minQty) * 100));
            const myStatus = deal.myParticipation?.status;
            return (
              <article
                key={deal.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={resolveMediaUrl(deal.imageUrl)}
                      alt={deal.productName}
                      className="w-14 h-14 rounded-xl object-cover border border-outline-variant shrink-0"
                    />
                    <div className="min-w-0">
                      <h2 className="font-headline font-bold text-base text-on-surface truncate">
                        {deal.title}
                      </h2>
                      <p className="text-xs text-on-surface-variant truncate">
                        {deal.productName} ({deal.variant}) · {deal.storeName} ({deal.storeRegion})
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                      deal.status === 'Successful'
                        ? 'bg-secondary-container text-primary-container'
                        : deal.status === 'Open'
                          ? 'bg-amber-soft text-tertiary'
                          : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {deal.status}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 bg-surface-container-low/70 rounded-xl p-3">
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-headline text-2xl font-extrabold text-primary-container">
                      ₹{deal.dealPrice}
                    </span>
                    <span className="text-xs line-through text-on-surface-variant">
                      ₹{deal.normalPrice}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-tertiary text-xs font-bold tabular-nums">
                    Save ₹{deal.savingsPerUnit}/unit
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-on-surface-variant tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-primary-container" />
                      {deal.currentQty} / {deal.minQty} target ({deal.participantCount} joined)
                    </span>
                    <span>Max {deal.maxQty}</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full bg-primary-container rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-on-surface-variant">
                    Mode: {deal.mode} · Ends {new Date(deal.endsAt).toLocaleString()}
                  </p>
                </div>

                {myStatus === 'Converted' && (
                  <div className="p-3 rounded-xl bg-secondary-container text-primary-container text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Converted to order! Track it under My Orders.</span>
                  </div>
                )}

                {deal.status === 'Open' && myStatus !== 'Joined' && deal.remainingQty > 0 && (
                  <div className="flex items-center gap-2">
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
                      className="w-20 px-3 py-2 rounded-xl border border-outline-variant text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={busyId === deal.id}
                      onClick={() => handleJoin(deal.id)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold disabled:opacity-60"
                    >
                      Join Deal
                    </button>
                  </div>
                )}

                {deal.status === 'Open' && myStatus === 'Joined' && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-semibold text-primary-container">
                      Joined ({deal.myParticipation?.qty} unit) — waiting for {Math.max(0, deal.minQty - deal.currentQty)} more
                    </span>
                    <button
                      type="button"
                      disabled={busyId === deal.id}
                      onClick={() => handleLeave(deal.id)}
                      className="px-3 py-1.5 rounded-lg border border-error text-error text-xs font-bold"
                    >
                      Leave
                    </button>
                  </div>
                )}

                {deal.status === 'Successful' && myStatus === 'Joined' && (
                  checkoutDealId === deal.id ? (
                    <form onSubmit={(e) => handleCheckoutDeal(e, deal)} className="space-y-2.5 p-3 rounded-xl bg-surface-container-low border border-outline-variant">
                      <div className="flex gap-2">
                        {(['UPI', 'COD'] as const).map((pm) => (
                          <button
                            key={pm}
                            type="button"
                            onClick={() => setPaymentMethod(pm)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
                              paymentMethod === pm
                                ? 'bg-primary-container text-on-primary'
                                : 'bg-surface-container-lowest border border-outline-variant'
                            }`}
                          >
                            {pm}
                          </button>
                        ))}
                      </div>
                      {paymentMethod === 'UPI' && (
                        <input
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="UPI ID"
                          className="w-full px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-xs"
                        />
                      )}
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={busyId === deal.id}
                          className="flex-1 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-bold"
                        >
                          Confirm Deal Order
                        </button>
                        <button
                          type="button"
                          onClick={() => setCheckoutDealId(null)}
                          className="px-3 py-2 rounded-lg border border-outline-variant text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCheckoutDealId(deal.id)}
                      className="w-full py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Target Reached! Checkout Deal ({deal.myParticipation?.qty}x ₹{deal.dealPrice})</span>
                    </button>
                  )
                )}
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
  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-headline text-2xl font-bold text-on-surface">
          Local Promotions, Saved Items &amp; History
        </h1>
        <p className="text-sm text-on-surface-variant">
          Active campaigns targeted to your selected Bengaluru area alongside your saved shortlist and recent searches.
        </p>
      </div>

      {/* Targeted Active Promotions */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-tertiary-container" />
          <h2 className="font-headline font-bold text-lg text-on-surface">
            Eligible Promotions Near You ({eligiblePromotions.length})
          </h2>
        </div>
        {eligiblePromotions.length === 0 ? (
          <p className="text-sm text-on-surface-variant">
            No active promotions matching your current region/locality filter.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {eligiblePromotions.map((pr) => (
              <div
                key={pr.id}
                className="p-4 rounded-xl bg-secondary-container/45 border border-secondary-fixed-dim space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    {pr.campaignType}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    {pr.targetRegion} {pr.targetLocality ? `· ${pr.targetLocality}` : ''}
                  </span>
                </div>
                <h3 className="font-headline font-bold text-base text-on-surface">
                  {pr.title}
                </h3>
                <p className="text-xs text-on-surface-variant">{pr.description}</p>
                <p className="text-[11px] font-semibold text-primary-container">
                  {pr.storeName} · Valid until {new Date(pr.endsAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Saved Products */}
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-primary-container" />
            <h2 className="font-headline font-bold text-lg text-on-surface">
              Saved Products ({savedOverview?.savedProducts.length ?? 0})
            </h2>
          </div>
          {!savedOverview || savedOverview.savedProducts.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              Click the bookmark button on any Shop card to save items for quick restocking.
            </p>
          ) : (
            <div className="space-y-3">
              {savedOverview.savedProducts.map((sp) => (
                <div
                  key={sp.savedId}
                  className="p-3.5 rounded-xl border border-outline-variant flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-on-surface truncate">
                      {sp.name} ({sp.variant})
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {sp.storeName} · {sp.storeRegion} · ₹{sp.price}
                      {sp.isUnavailable ? ' · Currently Unavailable' : ` · ${sp.availableStock} left`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={sp.isUnavailable}
                      onClick={() => onAddToCart(sp.productId)}
                      className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-bold disabled:opacity-40"
                    >
                      + Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => void onRemoveSaved(sp.productId)}
                      className="p-1.5 rounded-lg text-error hover:bg-error-container"
                      aria-label="Remove saved product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Searches */}
        <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary-container" />
              <h2 className="font-headline font-bold text-lg text-on-surface">
                Recent Searches
              </h2>
            </div>
            {savedOverview && savedOverview.recentSearches.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearHistory()}
                className="text-xs font-semibold text-error hover:underline"
              >
                Clear History
              </button>
            )}
          </div>
          {!savedOverview || savedOverview.recentSearches.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              Saved searches appear here so you can re-run them in one tap.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {savedOverview.recentSearches.map((rs) => (
                <button
                  key={rs.id}
                  type="button"
                  onClick={() => onRerunSearch(rs.query)}
                  className="px-3 py-1.5 rounded-full bg-surface-container hover:bg-secondary-container text-xs font-semibold text-on-surface transition-colors"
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
