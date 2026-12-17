import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BadgeCheck,
  Building2,
  CreditCard,
  IndianRupee,
  Megaphone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { api, ApiError, resolveMediaUrl } from '../api/client';
import { useI18n } from '../i18n';
import type {
  BillingSummary,
  BrandProfile,
  CampaignType,
  GroupDeal,
  OrderMode,
  PlatformLedgerEntry,
  PromotionCampaign,
  Region,
  RetailerProduct,
  RetailerSettlement,
  StoreCategory,
  SubscriptionOverview,
} from '../types';

const CAMPAIGN_TYPES: readonly CampaignType[] = [
  'NewBrandLaunch',
  'BranchExpansion',
  'StorePromo',
  'ProductSpotlight',
];

const CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

interface BrandAndPromosTabProps {
  brand: BrandProfile | null;
  promotions: PromotionCampaign[];
  products: RetailerProduct[];
  defaultCategory: StoreCategory;
  onRefresh: () => Promise<void>;
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function RetailerBrandAndPromosTab({
  brand,
  promotions,
  products,
  defaultCategory,
  onRefresh,
  onToast,
}: BrandAndPromosTabProps) {
  const { t, regionLabel } = useI18n();
  const [brandName, setBrandName] = useState(brand?.name ?? '');
  const [brandDesc, setBrandDesc] = useState(brand?.description ?? '');
  const [brandCategory, setBrandCategory] = useState<StoreCategory>(
    brand?.category ?? defaultCategory,
  );
  const [brandLogo, setBrandLogo] = useState(brand?.logoUrl ?? '');
  const [branchName, setBranchName] = useState('');
  const [branchRegion, setBranchRegion] = useState<Region>('Bangalore City');
  const [branchLocality, setBranchLocality] = useState('');
  const [branchPincode, setBranchPincode] = useState('');

  const [promoTitle, setPromoTitle] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [campaignType, setCampaignType] = useState<CampaignType>('StorePromo');
  const [targetRegion, setTargetRegion] = useState<Region | 'All'>('Bangalore City');
  const [targetLocality, setTargetLocality] = useState('');
  const [targetPincode, setTargetPincode] = useState('');
  const [promoBudget, setPromoBudget] = useState('500');
  const [promoProductId, setPromoProductId] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSaveBrand(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.upsertMyBrand({
        name: brandName.trim(),
        description: brandDesc.trim(),
        category: brandCategory,
        logoUrl: brandLogo.trim() || undefined,
      });
      onToast('ok', 'Brand profile saved!');
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Unable to save brand');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await api.uploadBrandLogo(file);
      setBrandLogo(uploaded.imageUrl);
      onToast('ok', `Uploaded logo (${uploaded.storage})`);
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Logo upload failed');
    }
  }

  async function handleAddBranch(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.addBrandLocation({
        branchName: branchName.trim(),
        region: branchRegion,
        locality: branchLocality.trim(),
        pincode: branchPincode.trim(),
      });
      setBranchName('');
      setBranchLocality('');
      setBranchPincode('');
      onToast('ok', 'Added branch location under brand!');
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Could not add branch');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePromo(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const endsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await api.createPromotion({
        title: promoTitle.trim(),
        description: promoDesc.trim(),
        campaignType,
        targetRegion,
        targetLocality: targetLocality.trim() || undefined,
        targetPincode: targetPincode.trim() || undefined,
        budget: Number(promoBudget) || 0,
        endsAt,
        productId: promoProductId || undefined,
      });
      setPromoTitle('');
      setPromoDesc('');
      onToast('ok', 'Saved Draft campaign! Click Submit Campaign to publish.');
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Could not create promotion');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Brand Identity */}
        <form
          onSubmit={handleSaveBrand}
          className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary-container" />
              <h2 className="font-headline font-bold text-lg text-on-surface">
                {t.retailer.brandIdentityTitle}
              </h2>
            </div>
            {brandLogo && (
              <img
                src={resolveMediaUrl(brandLogo)}
                alt="Brand logo"
                className="w-10 h-10 rounded-xl object-cover border border-outline-variant"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand name (e.g. Nandi Heritage)"
              className="px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface text-sm"
            />
            <select
              value={brandCategory}
              onChange={(e) => setBrandCategory(e.target.value as StoreCategory)}
              className="px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={brandDesc}
            onChange={(e) => setBrandDesc(e.target.value)}
            placeholder="Describe your local brand story..."
            className="w-full px-3.5 py-2 rounded-xl border border-outline-variant bg-surface text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-secondary-container file:text-primary-container file:font-semibold"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold"
            >
              Save Brand Profile
            </button>
          </div>

          {brand && (
            <div className="pt-4 border-t border-outline-variant/60 space-y-3">
              <p className="text-xs font-bold text-on-surface">
                Linked Branch Locations ({brand.locations.length})
              </p>
              {brand.locations.map((loc) => (
                <div
                  key={loc.id}
                  className="p-2.5 rounded-xl bg-surface-container-low flex items-center justify-between text-xs"
                >
                  <span>
                    <strong>{loc.branchName}</strong> · {loc.region} · {loc.locality} ({loc.pincode})
                  </span>
                  <button
                    type="button"
                    onClick={() => void api.removeBrandLocation(loc.id).then(onRefresh)}
                    className="p-1 text-error hover:bg-error-container rounded"
                    aria-label="Remove branch"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Add Branch & Create Promotion */}
        <div className="lg:col-span-6 space-y-6">
          {brand && (
            <form
              onSubmit={handleAddBranch}
              className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3 shadow-sm"
            >
              <h3 className="font-headline font-bold text-sm text-on-surface">
                Add New Brand Branch Location
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Branch name"
                  className="px-3 py-2 rounded-lg border border-outline-variant text-xs"
                />
                <select
                  value={branchRegion}
                  onChange={(e) => setBranchRegion(e.target.value as Region)}
                  className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
                >
                  <option value="Bangalore City">{regionLabel('Bangalore City')}</option>
                  <option value="Bengaluru Rural">{regionLabel('Bengaluru Rural')}</option>
                </select>
                <input
                  required
                  value={branchLocality}
                  onChange={(e) => setBranchLocality(e.target.value)}
                  placeholder="Locality (e.g. Koramangala)"
                  className="px-3 py-2 rounded-lg border border-outline-variant text-xs"
                />
                <input
                  required
                  pattern="[0-9]{6}"
                  value={branchPincode}
                  onChange={(e) => setBranchPincode(e.target.value)}
                  placeholder="6-digit Pincode"
                  className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-secondary-container text-primary-container text-xs font-bold"
              >
                + Add Branch
              </button>
            </form>
          )}

          <form
            onSubmit={handleCreatePromo}
            className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-tertiary-container" />
              <h3 className="font-headline font-bold text-sm text-on-surface">
                Launch Targeted Promotion Campaign
              </h3>
            </div>
            <input
              required
              value={promoTitle}
              onChange={(e) => setPromoTitle(e.target.value)}
              placeholder="Campaign headline"
              className="w-full px-3 py-2 rounded-lg border border-outline-variant text-xs"
            />
            <textarea
              rows={2}
              value={promoDesc}
              onChange={(e) => setPromoDesc(e.target.value)}
              placeholder="Campaign copy for customers in target locality..."
              className="w-full px-3 py-2 rounded-lg border border-outline-variant text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={campaignType}
                onChange={(e) => setCampaignType(e.target.value as CampaignType)}
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
              >
                {CAMPAIGN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={targetRegion}
                onChange={(e) => setTargetRegion(e.target.value as Region | 'All')}
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
              >
                <option value="Bangalore City">{regionLabel('Bangalore City')}</option>
                <option value="Bengaluru Rural">{regionLabel('Bengaluru Rural')}</option>
                <option value="All">{regionLabel('All')}</option>
              </select>
              <input
                value={targetLocality}
                onChange={(e) => setTargetLocality(e.target.value)}
                placeholder="Target locality (optional)"
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs"
              />
              <input
                value={targetPincode}
                onChange={(e) => setTargetPincode(e.target.value)}
                placeholder="Target pincode (optional)"
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={promoBudget}
                onChange={(e) => setPromoBudget(e.target.value)}
                placeholder="Budget (₹)"
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
              />
              <select
                value={promoProductId}
                onChange={(e) => setPromoProductId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
              >
                <option value="">Store-wide campaign</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold"
            >
              Save Draft Campaign
            </button>
          </form>
        </div>
      </div>

      {/* Existing Promotions */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-4">
        <h3 className="font-headline font-bold text-base text-on-surface">
          Your Promotion Campaigns ({promotions.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {promotions.map((pr) => (
            <div
              key={pr.id}
              className="p-4 rounded-xl border border-outline-variant bg-surface-container-low/50 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline font-bold text-sm text-on-surface">
                  {pr.title}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-primary-container text-[11px] font-bold">
                  {pr.status}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant">
                {pr.campaignType} · Target: {pr.targetRegion} {pr.targetLocality} · Budget ₹{pr.budget} · {pr.clicks} clicks
              </p>
              <div className="flex gap-2 pt-1">
                {(pr.status === 'Draft' || pr.status === 'Paused') && (
                  <button
                    type="button"
                    onClick={() =>
                      void api
                        .submitPromotion(pr.id)
                        .then(() => {
                          onToast('ok', 'Campaign activated!');
                          return onRefresh();
                        })
                        .catch((err) =>
                          onToast(
                            'err',
                            err instanceof ApiError ? err.message : 'Activation failed',
                          ),
                        )
                    }
                    className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-bold"
                  >
                    Submit / Activate
                  </button>
                )}
                {pr.status === 'Active' && (
                  <button
                    type="button"
                    onClick={() =>
                      void api
                        .pausePromotion(pr.id)
                        .then(() => {
                          onToast('ok', 'Campaign paused');
                          return onRefresh();
                        })
                    }
                    className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold"
                  >
                    Pause
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface RetailerGroupDealsTabProps {
  deals: GroupDeal[];
  products: RetailerProduct[];
  onRefresh: () => Promise<void>;
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function RetailerGroupDealsTab({
  deals,
  products,
  onRefresh,
  onToast,
}: RetailerGroupDealsTabProps) {
  const { t, statusLabel } = useI18n();
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [dealPrice, setDealPrice] = useState('');
  const [minQty, setMinQty] = useState('3');
  const [maxQty, setMaxQty] = useState('12');
  const [mode, setMode] = useState<OrderMode>('Pickup');
  const [busy, setBusy] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const chosenId = productId || products[0]?.id;
    if (!chosenId) {
      onToast('err', 'Add a product first before creating a Group Deal');
      return;
    }
    setBusy(true);
    try {
      const endsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      await api.createGroupDeal({
        productId: chosenId,
        title: title.trim(),
        dealPrice: Number(dealPrice),
        minQty: Number(minQty),
        maxQty: Number(maxQty),
        mode,
        endsAt,
      });
      setTitle('');
      setDealPrice('');
      onToast('ok', 'Neighbourhood Group Deal launched!');
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Could not create deal');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-3 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-primary-container" />
          <h2 className="font-headline font-bold text-lg text-on-surface">
            {t.retailer.createDealTitle}
          </h2>
        </div>
        <select
          value={productId || products[0]?.id || ''}
          onChange={(e) => setProductId(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface text-xs"
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.variant}) — ₹{p.price} ({p.availableStock} avail)
            </option>
          ))}
        </select>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Deal title (e.g. Weekend Rice Bulk Pool)"
          className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface text-xs"
        />
        <div className="grid grid-cols-3 gap-2">
          <input
            required
            type="number"
            min={1}
            value={dealPrice}
            onChange={(e) => setDealPrice(e.target.value)}
            placeholder="Deal Price ₹"
            className="px-3 py-2 rounded-xl border border-outline-variant text-xs tabular-nums"
          />
          <input
            required
            type="number"
            min={2}
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
            placeholder="Min Qty"
            className="px-3 py-2 rounded-xl border border-outline-variant text-xs tabular-nums"
          />
          <input
            required
            type="number"
            min={2}
            value={maxQty}
            onChange={(e) => setMaxQty(e.target.value)}
            placeholder="Max Qty"
            className="px-3 py-2 rounded-xl border border-outline-variant text-xs tabular-nums"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['Pickup', 'Delivery'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`py-2 rounded-xl text-xs font-bold ${
                mode === m
                  ? 'bg-primary-container text-on-primary'
                  : 'border border-outline-variant bg-surface'
              }`}
            >
              {m === 'Pickup' ? t.common.pickup : t.common.delivery}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{t.retailer.publishDealBtn}</span>
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        {deals.map((d) => (
          <div
            key={d.id}
            className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div>
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-primary-container text-[11px] font-bold">
                {statusLabel(d.status)}
              </span>
              <h3 className="font-headline font-bold text-base text-on-surface mt-1">
                {d.title}
              </h3>
              <p className="text-xs text-on-surface-variant tabular-nums">
                {d.productName} · ₹{d.dealPrice} (₹{d.normalPrice}) · {d.currentQty}/{d.minQty} (
                {t.extensions.maxFormat.replace('{max}', String(d.maxQty))})
              </p>
            </div>
            {d.status === 'Open' && (
              <button
                type="button"
                onClick={() =>
                  void api.cancelGroupDeal(d.id).then(() => {
                    onToast('ok', 'Cancelled Open group deal');
                    return onRefresh();
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-error text-error text-xs font-bold"
              >
                {t.retailer.cancelDealBtn}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

interface SubscriptionsAndBillingTabProps {
  subscriptionOverview: SubscriptionOverview | null;
  billingSummary: BillingSummary | null;
  ledger: PlatformLedgerEntry[];
  statements: RetailerSettlement[];
  onRefresh: () => Promise<void>;
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function RetailerSubscriptionsAndBillingTab({
  subscriptionOverview,
  billingSummary,
  ledger,
  statements,
  onRefresh,
  onToast,
}: SubscriptionsAndBillingTabProps) {
  const { t, tf } = useI18n();
  const [busy, setBusy] = useState(false);
  const [periodFilter, setPeriodFilter] = useState<'all' | 'yearly' | 'monthly'>('all');

  async function handleSelectPlan(planCode: string, price: number) {
    setBusy(true);
    try {
      await api.checkoutSubscription({
        planCode,
        paymentMethod: 'UPI',
        paymentDetails: price > 0 ? { upiId: 'retailer@okicici' } : undefined,
      });
      onToast('ok', `Updated plan to ${planCode} (Simulated Billing)`);
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Plan change failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateStatement() {
    setBusy(true);
    try {
      const stl = await api.generateBillingStatement();
      onToast('ok', `Simulated statement ${stl.reference} created for ₹${stl.netAmount}`);
      await onRefresh();
    } catch (err) {
      onToast('err', err instanceof ApiError ? err.message : 'Could not generate statement');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="p-4 rounded-xl bg-amber-soft/60 border border-amber/40 text-xs text-on-surface font-medium">
        {billingSummary?.simulatedNotice ??
          subscriptionOverview?.simulatedNotice ??
          'Simulated Billing & Settlement Ledger (Demo Mode): For presentation and reconciliation validation — no real charges or payouts occur.'}
      </div>

      {/* Subscription Plans */}
      {subscriptionOverview && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BadgeCheck className="w-5 h-5 text-primary-container" />
              <div>
                <h2 className="font-headline font-bold text-lg text-on-surface">
                  {tf(t.retailer.currentPlanTitle, {
                    name: subscriptionOverview.subscription.planName,
                    status: subscriptionOverview.subscription.status,
                  })}
                </h2>
                <p className="text-xs text-on-surface-variant tabular-nums">
                  {subscriptionOverview.subscription.maxActivePromotions} Active Promotions ·{' '}
                  {subscriptionOverview.subscription.maxActiveGroupDeals} Concurrent Group Deals ·{' '}
                  {subscriptionOverview.subscription.endsAt
                    ? `Valid until ${new Date(subscriptionOverview.subscription.endsAt).toLocaleDateString()}`
                    : 'No expiry'}
                </p>
              </div>
            </div>
            {subscriptionOverview.subscription.tier !== 'Free' &&
              subscriptionOverview.subscription.autoRenew && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void api.cancelSubscriptionRenewal().then(() => {
                      onToast('ok', 'Cancelled auto-renewal (products & history preserved)');
                      return onRefresh();
                    })
                  }
                  className="px-3.5 py-2 rounded-xl border border-outline-variant text-xs font-semibold hover:bg-surface-container"
                >
                  {t.retailer.cancelRenewalBtn}
                </button>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: t.devSub.filterAll },
                { key: 'yearly', label: t.devSub.filterYearly },
                { key: 'monthly', label: t.devSub.filterMonthly },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriodFilter(opt.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  periodFilter === opt.key
                    ? 'bg-primary-container text-on-primary'
                    : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {subscriptionOverview.plans
              .filter((plan) => {
                if (periodFilter === 'yearly') return plan.durationYears >= 1;
                if (periodFilter === 'monthly') return plan.durationYears === 0;
                return true;
              })
              .map((plan) => {
              const active = plan.code === subscriptionOverview.subscription.planCode;
              return (
                <div
                  key={plan.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                    active
                      ? 'border-primary-container bg-secondary-container/40'
                      : 'border-outline-variant bg-surface'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-tertiary uppercase">
                        {plan.durationYears >= 1
                          ? tf(t.devSub.yearsLabel, { count: plan.durationYears })
                          : plan.billingPeriod}
                      </span>
                      {plan.discountPercent > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[10px] font-bold">
                          {tf(t.devSub.saveBadge, { pct: plan.discountPercent })}
                        </span>
                      )}
                    </div>
                    <h3 className="font-headline font-bold text-sm text-on-surface">
                      {plan.name}
                    </h3>
                    <p className="font-headline text-xl font-extrabold text-primary-container tabular-nums">
                      ₹{plan.price.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-on-surface-variant tabular-nums">
                      {tf(t.devSub.monthsLabel, { count: plan.durationMonths })}
                    </p>
                    <ul className="space-y-1 text-[11px] text-on-surface-variant pt-1">
                      {plan.features.map((f) => (
                        <li key={f}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    disabled={busy || active}
                    onClick={() => void handleSelectPlan(plan.code, plan.price)}
                    className="w-full py-2 rounded-lg bg-primary-container text-on-primary text-xs font-bold disabled:bg-surface-container disabled:text-on-surface-variant"
                  >
                    {active ? t.retailer.currentPlanBtn : t.retailer.selectSimulatedBtn}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Commission & Settlement Ledger */}
      {billingSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
              <p className="text-xs text-on-surface-variant">{t.retailer.billingGross}</p>
              <p className="font-headline text-2xl font-bold text-on-surface mt-1 tabular-nums">
                ₹{billingSummary.grossOrderValue}
              </p>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
              <p className="text-xs text-on-surface-variant">
                {tf(t.retailer.billingCommission, {
                  rate: billingSummary.commissionRatePercent,
                })}
              </p>
              <p className="font-headline text-2xl font-bold text-tertiary mt-1 tabular-nums">
                ₹{billingSummary.totalCommission}
              </p>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4">
              <p className="text-xs text-on-surface-variant">{t.retailer.billingRefunds}</p>
              <p className="font-headline text-2xl font-bold text-error mt-1 tabular-nums">
                ₹{billingSummary.totalRefunds}
              </p>
            </div>
            <div className="bg-primary-container text-on-primary rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-primary-fixed">{t.retailer.billingUnsettled}</p>
                <p className="font-headline text-2xl font-extrabold mt-1 tabular-nums">
                  ₹{billingSummary.unsettledBalance}
                </p>
              </div>
              <IndianRupee className="w-7 h-7 text-tertiary-fixed" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-headline font-bold text-base text-on-surface">
              {ledger.length} · {statements.length}
            </h3>
            <button
              type="button"
              disabled={busy || billingSummary.unsettledBalance <= 0}
              onClick={handleGenerateStatement}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <CreditCard className="w-4 h-4" />
              <span>{t.retailer.generateStatementBtn}</span>
            </button>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-container-low border-b border-outline-variant uppercase text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Net Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50 tabular-nums">
                  {ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-bold">{row.entryType}</td>
                      <td className="px-4 py-3">{row.orderCode ?? '—'}</td>
                      <td className="px-4 py-3 text-on-surface-variant">{row.description}</td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${
                          row.netAmount >= 0 ? 'text-secondary-deep' : 'text-error'
                        }`}
                      >
                        {row.netAmount >= 0 ? `+₹${row.netAmount}` : `-₹${Math.abs(row.netAmount)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
