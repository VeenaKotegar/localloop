import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  BellRing,
  Building2,
  Calculator,
  CheckCircle2,
  Edit3,
  Flame,
  Home,
  IndianRupee,
  LogOut,
  Megaphone,
  MessageSquare,
  Package,
  Phone,
  PlusCircle,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import { FeedbackSection } from '../components/FeedbackSection';
import {
  RetailerBrandAndPromosTab,
  RetailerGroupDealsTab,
  RetailerSubscriptionsAndBillingTab,
} from '../components/RetailerExtensionsTabs';
import { api, ApiError, resolveMediaUrl } from '../api/client';
import { useI18n } from '../i18n';
import type {
  AuthUser,
  BillingSummary,
  BrandProfile,
  FeedbackOverview,
  FindRequest,
  GroupDeal,
  NextMonthPrediction,
  Order,
  OrderMode,
  OrderStatus,
  PhoneCallback,
  PlatformLedgerEntry,
  PromotionCampaign,
  RetailerInventoryOverview,
  RetailerOrdersSummary,
  RetailerProduct,
  RetailerSettlement,
  StoreCategory,
  StoreSummary,
  SubscriptionOverview,
} from '../types';

type RetailerTab =
  | 'home'
  | 'products'
  | 'orders'
  | 'stock'
  | 'pricing'
  | 'demand'
  | 'prediction'
  | 'brand-promos'
  | 'deals'
  | 'billing'
  | 'feedback';

const CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

const ORDER_BADGE: Record<OrderStatus, string> = {
  Pending: 'bg-tertiary-fixed text-on-tertiary-fixed border border-tertiary-fixed-dim',
  Accepted: 'bg-secondary-container text-on-secondary-fixed',
  Ready: 'bg-primary-fixed text-on-primary-fixed',
  Completed: 'bg-primary-container text-on-primary',
  Rejected: 'bg-error-container text-on-error-container',
  Cancelled: 'bg-surface-container-high text-on-surface-variant',
};

interface RetailerDashboardProps {
  user: AuthUser;
  onLogout: () => void;
}

interface ProductFormState {
  id?: string;
  name: string;
  category: StoreCategory;
  variant: string;
  description: string;
  costPrice: string;
  price: string;
  mrp: string;
  stock: string;
  lowStockThreshold: string;
  available: boolean;
  imageUrl: string;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: 'Grocery',
  variant: '500 g',
  description: '',
  costPrice: '100',
  price: '125',
  mrp: '140',
  stock: '15',
  lowStockThreshold: '5',
  available: true,
  imageUrl: '',
};

export function RetailerDashboard({ user, onLogout }: RetailerDashboardProps) {
  const { t, tf, regionLabel, categoryLabel, statusLabel, paymentLabel } = useI18n();
  const [tab, setTab] = useState<RetailerTab>('home');
  const [inventory, setInventory] = useState<RetailerInventoryOverview | null>(null);
  const [ordersData, setOrdersData] = useState<RetailerOrdersSummary | null>(null);
  const [storeInfo, setStoreInfo] = useState<StoreSummary | null>(null);
  const [requests, setRequests] = useState<FindRequest[]>([]);
  const [prediction, setPrediction] = useState<NextMonthPrediction | null>(null);
  const [feedback, setFeedback] = useState<FeedbackOverview | null>(null);
  const [brand, setBrand] = useState<BrandProfile | null>(null);
  const [promotions, setPromotions] = useState<PromotionCampaign[]>([]);
  const [groupDeals, setGroupDeals] = useState<GroupDeal[]>([]);
  const [subOverview, setSubOverview] = useState<SubscriptionOverview | null>(null);
  const [billingSummary, setBillingSummary] = useState<BillingSummary | null>(null);
  const [billingLedger, setBillingLedger] = useState<PlatformLedgerEntry[]>([]);
  const [billingStatements, setBillingStatements] = useState<RetailerSettlement[]>([]);
  const [callbacks, setCallbacks] = useState<PhoneCallback[]>([]);

  const [phoneCust, setPhoneCust] = useState('9876500001');
  const [phoneProdId, setPhoneProdId] = useState('');
  const [phoneQty, setPhoneQty] = useState('1');
  const [phoneMode, setPhoneMode] = useState<OrderMode>('Pickup');

  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');
  const [productSearch, setProductSearch] = useState('');

  // Quick calculator state
  const [calcCost, setCalcCost] = useState('310');
  const [calcPrice, setCalcPrice] = useState('380');
  const [calcMrp, setCalcMrp] = useState('420');
  const [calcQty, setCalcQty] = useState('10');

  // Product modal form
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Store editor state
  const [offerDraft, setOfferDraft] = useState('');
  const [storeOfDayDraft, setStoreOfDayDraft] = useState(false);

  // Reply drafts keyed by requestId
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { price: string; qty: string; message: string }>
  >({});

  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [inv, ord, stores, reqs, pred, fb, br, promos, deals, sub, bSum, bLedg, bStl, cbs] =
        await Promise.all([
          api.getMyInventory(),
          api.getRetailerOrders(),
          api.listStores(),
          api.listRequests(),
          api.getRetailerPrediction(),
          api.getFeedback(),
          api.getMyBrand(),
          api.listMyPromotions(),
          api.listMyGroupDeals(),
          api.getSubscriptionOverview(),
          api.getBillingSummary(),
          api.getBillingLedger(),
          api.getBillingStatements(),
          api.listPhoneCallbacks(),
        ]);
      setInventory(inv);
      setOrdersData(ord);
      setRequests(reqs);
      setPrediction(pred);
      setFeedback(fb);
      setBrand(br);
      setPromotions(promos);
      setGroupDeals(deals);
      setSubOverview(sub);
      setBillingSummary(bSum);
      setBillingLedger(bLedg);
      setBillingStatements(bStl);
      setCallbacks(cbs);
      const mine = stores.find((s) => s.id === user.storeId) ?? null;
      setStoreInfo(mine);
      if (mine) {
        setOfferDraft(mine.offer ?? '');
        setStoreOfDayDraft(mine.isStoreOfDay);
      }
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to load store data',
      );
    }
  }, [showToast, user.storeId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const calcResult = useMemo(() => {
    const cost = Math.max(0, Number(calcCost) || 0);
    const price = Math.max(0, Number(calcPrice) || 0);
    const mrp = Math.max(price, Number(calcMrp) || 0);
    const qty = Math.max(0, Math.floor(Number(calcQty) || 0));
    const profitUnit = Math.round((price - cost) * 100) / 100;
    const marginPct = price > 0 ? Math.round((profitUnit / price) * 1000) / 10 : 0;
    const totalSales = Math.round(price * qty * 100) / 100;
    const totalProfit = Math.round(profitUnit * qty * 100) / 100;
    const discountPct = mrp > 0 ? Math.round(((mrp - price) / mrp) * 1000) / 10 : 0;
    return { profitUnit, marginPct, totalSales, totalProfit, discountPct };
  }, [calcCost, calcPrice, calcMrp, calcQty]);

  function openNewProductModal() {
    setForm({
      ...EMPTY_FORM,
      category: storeInfo?.category ?? 'Grocery',
    });
    setProductModalOpen(true);
  }

  function openEditProductModal(p: RetailerProduct) {
    setForm({
      id: p.id,
      name: p.name,
      category: p.category,
      variant: p.variant,
      description: p.description,
      costPrice: String(p.costPrice),
      price: String(p.price),
      mrp: String(p.mrp),
      stock: String(p.stock),
      lowStockThreshold: String(p.lowStockThreshold),
      available: p.available,
      imageUrl: p.imageUrl ?? '',
    });
    setProductModalOpen(true);
  }

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await api.uploadProductImage(file);
      setForm((prev) => ({ ...prev, imageUrl: uploaded.imageUrl }));
      showToast('ok', `Photo uploaded (${uploaded.storage})`);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Image upload failed',
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        variant: form.variant.trim() || '1 unit',
        description: form.description.trim(),
        costPrice: Number(form.costPrice),
        price: Number(form.price),
        mrp: Number(form.mrp),
        stock: Math.floor(Number(form.stock)),
        lowStockThreshold: Math.floor(Number(form.lowStockThreshold) || 5),
        available: form.available,
        imageUrl: form.imageUrl.trim() || undefined,
      };
      if (form.id) {
        await api.updateProduct(form.id, payload);
        showToast('ok', `Updated "${payload.name}"`);
      } else {
        await api.createProduct(payload);
        showToast('ok', `Added "${payload.name}" — now visible to nearby customers!`);
      }
      setProductModalOpen(false);
      await refreshAll();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not save product',
      );
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleQuickRestock(p: RetailerProduct, delta: number) {
    try {
      await api.updateProduct(p.id, { stock: Math.max(p.reserved, p.stock + delta) });
      showToast('ok', `Updated stock for ${p.name}`);
      await refreshAll();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Stock update failed',
      );
    }
  }

  async function handleDeleteProduct(p: RetailerProduct) {
    try {
      await api.deleteProduct(p.id);
      showToast('ok', `Removed "${p.name}" from store catalog`);
      await refreshAll();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not delete product',
      );
    }
  }

  async function handleOrderAction(
    orderId: string,
    status: 'Accepted' | 'Rejected' | 'Ready' | 'Completed',
  ) {
    try {
      const updated = await api.updateOrderStatus(
        orderId,
        status,
        status === 'Rejected' ? 'Currently unavailable at shop counter' : undefined,
      );
      showToast('ok', `Order ${updated.orderCode} marked as ${updated.status}`);
      await refreshAll();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Order update failed',
      );
    }
  }

  async function handleUpdateStorePromo(e: FormEvent) {
    e.preventDefault();
    try {
      await api.updateMyStore({
        offer: offerDraft.trim() || null,
        isStoreOfDay: storeOfDayDraft,
      });
      showToast('ok', 'Store promotion settings saved');
      await refreshAll();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to update store',
      );
    }
  }

  async function handleSendReply(requestId: string) {
    const draft = replyDrafts[requestId];
    if (!draft || !draft.price) {
      showToast('err', 'Please enter a quoted price');
      return;
    }
    try {
      const updated = await api.replyToRequest(requestId, {
        quotedPrice: Number(draft.price),
        availableQty: Math.max(1, Math.floor(Number(draft.qty) || 1)),
        message: draft.message?.trim() || 'In stock now at our shop counter!',
      });
      setRequests(updated);
      showToast('ok', 'Sent price quote to customer');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to send reply',
      );
    }
  }

  const pendingOrders = useMemo(
    () => (ordersData?.orders ?? []).filter((o) => o.status === 'Pending'),
    [ordersData],
  );

  const filteredOrders = useMemo(() => {
    const list = ordersData?.orders ?? [];
    if (orderFilter === 'All') return list;
    return list.filter((o) => o.status === orderFilter);
  }, [ordersData, orderFilter]);

  const filteredProducts = useMemo(() => {
    const list = inventory?.products ?? [];
    if (!productSearch.trim()) return list;
    const q = productSearch.trim().toLowerCase();
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.variant.toLowerCase().includes(q),
    );
  }, [inventory, productSearch]);

  const alertProducts = useMemo(
    () =>
      (inventory?.products ?? []).filter((p) => p.isLowStock || p.isOutOfStock),
    [inventory],
  );

  const openRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'Open').length,
    [requests],
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <BrandHeader
        onLogoClick={() => setTab('home')}
        leftBadge={
          <>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              {t.retailer.retailerMode} • {storeInfo?.name ?? user.storeName ?? ''}
              {storeInfo?.region ? ` (${regionLabel(storeInfo.region)})` : ''}
            </span>
            {storeInfo?.offer && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-semibold">
                <Tag className="w-3.5 h-3.5" />
                {storeInfo.offer}
              </span>
            )}
          </>
        }
        rightSlot={
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-medium text-sm transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.common.logout}</span>
          </button>
        }
        subNav={
          <nav className="bg-surface-container-low border-t border-outline-variant/40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {(
                [
                  ['home', t.retailerNav.home, Home],
                  ['products', tf(t.retailerNav.products, { count: inventory?.totalSkus ?? 0 }), Package],
                  [
                    'orders',
                    tf(t.retailerNav.orders, { count: ordersData?.pendingCount ?? 0 }),
                    ReceiptText,
                  ],
                  ['stock', t.retailerNav.stock, TrendingUp],
                  ['pricing', t.retailerNav.pricing, Calculator],
                  ['demand', tf(t.retailerNav.demand, { count: openRequestsCount }), Megaphone],
                  ['prediction', t.retailerNav.prediction, BarChart3],
                  ['brand-promos', t.retailerNav.brandPromos, Building2],
                  ['deals', t.retailerNav.deals, Users],
                  ['billing', t.retailerNav.billing, BadgeCheck],
                  ['feedback', t.retailerNav.feedback, MessageSquare],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm whitespace-nowrap transition-colors ${
                    tab === id
                      ? 'bg-primary-container text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-primary font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </nav>
        }
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between gap-4 border ${
              toast.kind === 'ok'
                ? 'bg-secondary-container text-on-secondary-fixed border-secondary-fixed-dim'
                : 'bg-error-container text-on-error-container border-error/30'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs font-bold underline"
            >
              {t.common.dismiss}
            </button>
          </div>
        )}

        {/* Prominent New Pending Orders Alert Banner */}
        {(ordersData?.pendingCount ?? 0) > 0 && (
          <div className="rounded-xl bg-tertiary-container text-on-tertiary px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-on-tertiary/15 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <p className="font-headline font-bold text-base sm:text-lg">
                  {tf(t.retailer.pendingBanner, { count: ordersData!.pendingCount })}
                </p>
                <p className="text-xs sm:text-sm text-on-tertiary/90">
                  {t.retailer.pendingSubtext}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="px-5 py-2.5 rounded-xl bg-surface-container-lowest text-tertiary font-bold text-sm hover:bg-tertiary-fixed transition-colors shrink-0"
            >
              {t.retailer.viewOrdersBtn}
            </button>
          </div>
        )}

        {/* TAB 1: HOME */}
        {tab === 'home' && (
          <>
            {/* Top Row: 4 KPI Cards + Add Product CTA */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-on-surface-variant mb-2">
                  <span className="text-sm font-medium">{t.retailer.confirmedSales}</span>
                  <IndianRupee className="w-5 h-5 text-primary-container" />
                </div>
                <div>
                  <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                    ₹{ordersData?.todayRevenue ?? 0}
                  </p>
                  <p className="text-xs text-secondary-deep font-medium mt-1">
                    {t.retailer.confirmedSub}
                  </p>
                </div>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-on-surface-variant mb-2">
                  <span className="text-sm font-medium">{t.retailer.activeOrders}</span>
                  <ShoppingBag className="w-5 h-5 text-tertiary-container" />
                </div>
                <div>
                  <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                    {ordersData?.activeCount ?? 0}
                  </p>
                  <p className="text-xs text-tertiary font-semibold mt-1 tabular-nums">
                    {tf(t.retailer.waitingAction, { count: ordersData?.pendingCount ?? 0 })}
                  </p>
                </div>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-on-surface-variant mb-2">
                  <span className="text-sm font-medium">{t.retailer.lowOutStock}</span>
                  <AlertTriangle className="w-5 h-5 text-error" />
                </div>
                <div>
                  <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                    {(inventory?.lowStockCount ?? 0) + (inventory?.outOfStockCount ?? 0)}
                  </p>
                  <p className="text-xs text-error font-medium mt-1">
                    {t.retailer.restockSoon}
                  </p>
                </div>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between text-on-surface-variant mb-2">
                  <span className="text-sm font-medium">{t.retailer.localCustomers}</span>
                  <Users className="w-5 h-5 text-secondary-deep" />
                </div>
                <div>
                  <p className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                    {ordersData?.repeatCustomersCount ?? 0}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-1">
                    {t.retailer.uniqueBuyers}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openNewProductModal}
                className="bg-primary-container hover:bg-primary text-on-primary rounded-xl p-5 flex flex-col items-center justify-center gap-2 text-center font-headline font-bold text-base shadow-sm transition-colors"
              >
                <PlusCircle className="w-7 h-7" />
                <span>{t.retailer.addNewProductBtn}</span>
              </button>
            </section>

            {/* Two-Column Main Area */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Live Order Inbox */}
              <section className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="font-headline text-xl font-bold text-on-surface">
                      {t.retailer.liveOrderInbox}
                    </h1>
                    <p className="text-sm text-on-surface-variant">
                      {t.retailer.inboxSub}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold tabular-nums">
                    {tf(t.retailer.pendingBadge, { count: pendingOrders.length })}
                  </span>
                </div>

                {(ordersData?.orders ?? []).filter(
                  (o) => o.status === 'Pending' || o.status === 'Accepted' || o.status === 'Ready',
                ).length === 0 ? (
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-8 text-center text-sm text-on-surface-variant">
                    {t.retailer.noActiveOrders}
                  </div>
                ) : (
                  (ordersData?.orders ?? [])
                    .filter(
                      (o) =>
                        o.status === 'Pending' ||
                        o.status === 'Accepted' ||
                        o.status === 'Ready',
                    )
                    .map((order) => (
                      <OrderInboxCard
                        key={order.id}
                        order={order}
                        onAction={handleOrderAction}
                      />
                    ))
                )}
              </section>

              {/* Right Panel: Low-Stock & Margin Quick Calculator */}
              <aside className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-secondary-container text-primary-container flex items-center justify-center">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-headline font-bold text-base text-on-surface">
                      {t.retailer.quickCalcTitle}
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      {t.retailer.quickCalcSub}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-container-low p-4 space-y-3 border border-outline-variant/50">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                        {t.retailer.costPriceLabel}
                      </label>
                      <input
                        type="number"
                        value={calcCost}
                        onChange={(e) => setCalcCost(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                        {t.retailer.sellingPriceLabel}
                      </label>
                      <input
                        type="number"
                        value={calcPrice}
                        onChange={(e) => setCalcPrice(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/60">
                      <span className="text-[11px] text-on-surface-variant">{t.retailer.profitPerUnit}</span>
                      <p className="font-headline text-xl font-extrabold text-primary tabular-nums">
                        ₹{calcResult.profitUnit}
                      </p>
                    </div>
                    <div className="bg-surface-container-lowest rounded-lg p-3 border border-outline-variant/60">
                      <span className="text-[11px] text-on-surface-variant">{t.retailer.marginPercent}</span>
                      <p className="font-headline text-xl font-extrabold text-primary tabular-nums">
                        {calcResult.marginPct}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline font-bold text-sm text-on-surface">
                      {t.retailer.lowStockAlertsTitle}
                    </h3>
                    <span className="text-xs font-bold text-error tabular-nums">
                      {tf(t.common.itemsCount, { count: alertProducts.length })}
                    </span>
                  </div>
                  {alertProducts.length === 0 ? (
                    <p className="text-xs text-secondary-deep bg-secondary-container/50 p-3 rounded-lg">
                      {t.retailer.allHealthyMsg}
                    </p>
                  ) : (
                    alertProducts.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-tertiary-fixed/40 border border-tertiary-fixed-dim/60 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-xs text-on-surface truncate">
                            {p.name} ({p.variant})
                          </p>
                          <p className="text-[11px] text-on-surface-variant tabular-nums">
                            Min. threshold: {p.lowStockThreshold} • Reserved: {p.reserved}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-full bg-error text-on-error text-[11px] font-bold tabular-nums">
                            {p.availableStock} left
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickRestock(p, 5)}
                            className="px-2 py-1 rounded bg-primary-container text-on-primary text-[11px] font-bold"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </aside>
            </div>
          </>
        )}

        {/* TAB 2: PRODUCTS */}
        {tab === 'products' && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-headline text-2xl font-bold text-on-surface">
                  {t.retailer.catalogTitle}
                </h1>
                <p className="text-sm text-on-surface-variant">
                  {t.retailer.catalogSub}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={t.retailer.filterPlaceholder}
                  className="px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-sm"
                />
                <button
                  type="button"
                  onClick={openNewProductModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{t.retailer.addNewProductBtn}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((p) => (
                <article
                  key={p.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-3.5">
                    <img
                      src={resolveMediaUrl(p.imageUrl)}
                      alt={p.name}
                      className="w-20 h-20 rounded-lg object-cover bg-surface-container-low border border-outline-variant/40 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-headline font-bold text-base text-on-surface truncate">
                          {p.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                            p.isOutOfStock
                              ? 'bg-error-container text-on-error-container'
                              : p.isLowStock
                              ? 'bg-amber-soft text-tertiary'
                              : 'bg-secondary-container text-on-secondary-fixed'
                          }`}
                        >
                          {p.availableStock} avail
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        {p.variant} • {categoryLabel(p.category)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                        <span className="font-bold text-primary">Sell: ₹{p.price}</span>
                        <span className="text-on-surface-variant">Cost: ₹{p.costPrice}</span>
                        <span className="text-secondary-deep font-semibold">
                          Margin: {p.pricing.marginPercent}%
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant mt-1 tabular-nums">
                        Stock: {p.stock} • Reserved: {p.reserved} • Sold: {p.salesCount}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-surface-variant">
                    <button
                      type="button"
                      onClick={() => handleQuickRestock(p, 5)}
                      className="px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary-fixed text-xs font-bold"
                    >
                      +5 Stock
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditProductModal(p)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant hover:bg-surface-container text-xs font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p)}
                      className="p-1.5 rounded-lg text-error hover:bg-error-container"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: ORDERS */}
        {tab === 'orders' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-headline text-2xl font-bold text-on-surface">
                {t.retailer.liveOrderInbox}
              </h1>
              <div className="flex flex-wrap gap-2">
                {(['All', 'Pending', 'Accepted', 'Ready', 'Completed', 'Rejected'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        orderFilter === st
                          ? 'bg-primary-container text-on-primary'
                          : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      {st === 'All' ? t.common.all : statusLabel(st)}
                    </button>
                  ),
                )}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center text-sm text-on-surface-variant">
                No orders matching status &quot;{orderFilter}&quot;.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredOrders.map((order) => (
                  <OrderInboxCard
                    key={order.id}
                    order={order}
                    onAction={handleOrderAction}
                  />
                ))}
              </div>
            )}

            {/* Phone Callbacks & Manual Phone Order */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4">
              <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-primary-container" />
                  <h2 className="font-headline font-bold text-base text-on-surface">
                    {tf(t.retailer.callbacksTitle, { count: callbacks.length })}
                  </h2>
                </div>
                {callbacks.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">{t.retailer.noCallbacks}</p>
                ) : (
                  <div className="space-y-2">
                    {callbacks.map((cb) => (
                      <div
                        key={cb.id}
                        className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-on-surface">
                            {cb.customerName} ({cb.customerPhone}) · {statusLabel(cb.status)}
                          </p>
                          <p className="text-on-surface-variant">{cb.notes}</p>
                        </div>
                        {cb.status === 'Requested' && (
                          <button
                            type="button"
                            onClick={() =>
                              void api.updatePhoneCallback(cb.id, 'CalledBack').then(refreshAll)
                            }
                            className="px-2.5 py-1 rounded-lg bg-secondary-container text-primary-container font-bold shrink-0"
                          >
                            {t.retailer.markCalledBtn}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const chosenProd = phoneProdId || inventory?.products[0]?.id;
                  if (!chosenProd) return;
                  try {
                    const ord = await api.createPhoneOrder({
                      customerPhone: phoneCust.trim(),
                      mode: phoneMode,
                      address: phoneMode === 'Delivery' ? 'Customer phone delivery address' : undefined,
                      items: [{ productId: chosenProd, qty: Math.max(1, Number(phoneQty) || 1) }],
                    });
                    showToast('ok', `Created Phone Order ${ord.orderCode} (reserves stock atomically)`);
                    await refreshAll();
                  } catch (err) {
                    showToast('err', err instanceof ApiError ? err.message : 'Phone order failed');
                  }
                }}
                className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-tertiary-container" />
                  <h2 className="font-headline font-bold text-base text-on-surface">
                    {t.retailer.createPhoneOrderTitle}
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    pattern="[0-9]{10}"
                    value={phoneCust}
                    onChange={(e) => setPhoneCust(e.target.value)}
                    placeholder="Customer 10-digit phone"
                    className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
                  />
                  <select
                    value={phoneProdId || inventory?.products[0]?.id || ''}
                    onChange={(e) => setPhoneProdId(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
                  >
                    {(inventory?.products ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (₹{p.price})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={phoneQty}
                    onChange={(e) => setPhoneQty(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
                  />
                  <select
                    value={phoneMode}
                    onChange={(e) => setPhoneMode(e.target.value as OrderMode)}
                    className="px-3 py-2 rounded-lg border border-outline-variant text-xs bg-surface"
                  >
                    <option value="Pickup">{t.common.pickup}</option>
                    <option value="Delivery">{t.common.delivery} (+₹25)</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-bold"
                >
                  {t.retailer.logPhoneOrderBtn}
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 4: STOCK HEALTH */}
        {tab === 'stock' && inventory && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant">{t.retailer.totalSkus}</p>
                <p className="font-headline text-2xl font-bold mt-1 tabular-nums">
                  {inventory.totalSkus}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant">{t.retailer.healthyInStock}</p>
                <p className="font-headline text-2xl font-bold text-secondary-deep mt-1 tabular-nums">
                  {inventory.inStockSkus}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant">{t.retailer.shelfSalesValue}</p>
                <p className="font-headline text-2xl font-bold text-primary mt-1 tabular-nums">
                  ₹{inventory.totalInventorySalesValue}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant">{t.retailer.estStockProfit}</p>
                <p className="font-headline text-2xl font-bold text-tertiary mt-1 tabular-nums">
                  ₹{inventory.totalInventoryProfitValue}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-3">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {t.retailer.fastMovers}
                </h2>
                <ul className="space-y-2.5">
                  {inventory.fastMovers.map((p) => (
                    <li
                      key={p.id}
                      className="p-3 rounded-lg bg-secondary-container/40 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-semibold text-on-surface">{p.name}</p>
                        <p className="text-xs text-on-surface-variant tabular-nums">
                          {tf(t.common.leftCount, { count: p.availableStock })} • ₹{p.price}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-primary-container text-on-primary text-xs font-bold tabular-nums">
                        {tf(t.retailer.soldCount, { count: p.salesCount })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-3">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {t.retailer.slowMovers}
                </h2>
                <ul className="space-y-2.5">
                  {inventory.slowMovers.map((p) => (
                    <li
                      key={p.id}
                      className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-semibold text-on-surface">{p.name}</p>
                        <p className="text-xs text-on-surface-variant tabular-nums">
                          {tf(t.common.leftCount, { count: p.availableStock })} • {p.pricing.marginPercent}%
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold tabular-nums">
                        {tf(t.retailer.soldCount, { count: p.salesCount })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: PRICING & TOOLS */}
        {tab === 'pricing' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 space-y-4">
              <h2 className="font-headline text-xl font-bold text-on-surface">
                {t.retailer.pricingCalcTitle}
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.costPriceLabel}
                  </label>
                  <input
                    type="number"
                    value={calcCost}
                    onChange={(e) => setCalcCost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.sellingPriceLabel}
                  </label>
                  <input
                    type="number"
                    value={calcPrice}
                    onChange={(e) => setCalcPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.printedMrpLabel}
                  </label>
                  <input
                    type="number"
                    value={calcMrp}
                    onChange={(e) => setCalcMrp(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.batchQtyLabel}
                  </label>
                  <input
                    type="number"
                    value={calcQty}
                    onChange={(e) => setCalcQty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <p className="text-[11px] text-on-surface-variant">{t.retailer.profitPerUnit}</p>
                  <p className="font-headline font-bold text-lg text-primary tabular-nums">
                    ₹{calcResult.profitUnit}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <p className="text-[11px] text-on-surface-variant">{t.retailer.marginPercent}</p>
                  <p className="font-headline font-bold text-lg text-secondary-deep tabular-nums">
                    {calcResult.marginPct}%
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low">
                  <p className="text-[11px] text-on-surface-variant">{t.retailer.totalSales}</p>
                  <p className="font-headline font-bold text-lg text-on-surface tabular-nums">
                    ₹{calcResult.totalSales}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-tertiary-fixed/60">
                  <p className="text-[11px] text-tertiary">{t.retailer.totalProfit}</p>
                  <p className="font-headline font-bold text-lg text-tertiary tabular-nums">
                    ₹{calcResult.totalProfit}
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleUpdateStorePromo}
              className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-tertiary-container" />
                <h2 className="font-headline text-xl font-bold text-on-surface">
                  {t.retailer.storePromoTitle}
                </h2>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t.retailer.offerBannerLabel}
                </label>
                <input
                  value={offerDraft}
                  onChange={(e) => setOfferDraft(e.target.value)}
                  placeholder="e.g. 10% off Staples Today"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={storeOfDayDraft}
                  onChange={(e) => setStoreOfDayDraft(e.target.checked)}
                  className="rounded border-outline-variant text-primary-container focus:ring-primary-container"
                />
                <span>{t.retailer.featureStoreLabel}</span>
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm"
              >
                {t.retailer.savePromoBtn}
              </button>
            </form>
          </section>
        )}

        {/* TAB 6: DEMAND REQUESTS (FIND IT FOR ME) */}
        {tab === 'demand' && (
          <section className="space-y-4">
            <div>
              <h1 className="font-headline text-2xl font-bold text-on-surface">
                {t.retailer.demandTitle}
              </h1>
              <p className="text-sm text-on-surface-variant">{t.retailer.demandSub}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {requests.map((req) => {
                const draft = replyDrafts[req.id] ?? {
                  price: '',
                  qty: '1',
                  message: '',
                };
                return (
                  <div
                    key={req.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-headline font-bold text-base text-on-surface">
                          {req.itemName}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {req.customerName} • {categoryLabel(req.category)} • {req.locality}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold">
                        {statusLabel(req.status)}
                      </span>
                    </div>
                    {req.notes && (
                      <p className="text-xs text-on-surface-variant italic">
                        &quot;{req.notes}&quot;
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        placeholder={t.retailer.sellingPriceLabel}
                        value={draft.price}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, price: e.target.value },
                          }))
                        }
                        className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        placeholder={t.retailer.batchQtyLabel}
                        value={draft.qty}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, qty: e.target.value },
                          }))
                        }
                        className="px-3 py-2 rounded-lg border border-outline-variant text-xs tabular-nums"
                      />
                    </div>
                    <input
                      placeholder={t.retailer.descriptionLabel}
                      value={draft.message}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [req.id]: { ...draft, message: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendReply(req.id)}
                      className="w-full py-2 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-xs font-bold"
                    >
                      {t.retailer.sendQuoteReply}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 7: ORDER PREDICTION FOR NEXT MONTH */}
        {tab === 'prediction' && prediction && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-headline text-2xl font-bold text-on-surface">
                  {t.retailer.predictionTitle}
                </h1>
                <p className="text-sm text-on-surface-variant">
                  {tf(t.retailer.predictionSub, {
                    orders: prediction.basedOnOrdersCount,
                    units: prediction.historicalUnitsSold,
                  })}
                </p>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-secondary-container text-primary-container text-xs font-bold tabular-nums">
                {tf(t.retailer.trendBadge, {
                  sign: prediction.growthTrendPercent >= 0 ? '+' : '',
                  pct: prediction.growthTrendPercent,
                })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-primary-container text-on-primary rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-primary-fixed uppercase tracking-wide">
                  {t.retailer.predictionOrders}
                </p>
                <p className="font-headline text-3xl font-extrabold mt-1 tabular-nums">
                  {tf(t.retailer.ordersCount, { count: prediction.predictedNextMonthOrders })}
                </p>
                <p className="text-xs text-primary-fixed/90 mt-1 tabular-nums">
                  {tf(t.retailer.rangeOrders, {
                    min: prediction.confidenceMinOrders,
                    max: prediction.confidenceMaxOrders,
                  })}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-on-surface-variant">
                  {t.retailer.projectedRevenue}
                </p>
                <p className="font-headline text-3xl font-extrabold text-primary mt-1 tabular-nums">
                  ₹{prediction.predictedNextMonthRevenue.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-on-surface-variant mt-1">
                  {t.retailer.estGrossBilling}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-on-surface-variant">
                  {t.retailer.projectedProfit}
                </p>
                <p className="font-headline text-3xl font-extrabold text-secondary-deep mt-1 tabular-nums">
                  ₹{prediction.predictedNextMonthProfit.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-on-surface-variant mt-1">
                  {t.retailer.basedOnSkuMargins}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 shadow-sm">
                <p className="text-xs font-semibold text-on-surface-variant">
                  {t.retailer.channelMix}
                </p>
                <p className="font-headline text-2xl font-extrabold text-tertiary mt-1">
                  {paymentLabel(prediction.topPaymentMethod)}
                </p>
                <p className="text-xs text-on-surface-variant mt-1 tabular-nums">
                  {tf(t.retailer.pickupShare, { pct: prediction.pickupSharePercent })}
                </p>
              </div>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-outline-variant bg-surface-container-low">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {t.retailer.skuPlanTitle}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-container-low/60 border-b border-outline-variant text-xs uppercase text-on-surface-variant">
                    <tr>
                      <th className="px-5 py-3 font-semibold">{t.retailer.productCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.pastSalesCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.predictedNextCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.availableNowCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.recommendedRestockCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.estRevenueCol}</th>
                      <th className="px-5 py-3 font-semibold">{t.retailer.statusCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50 tabular-nums">
                    {prediction.skuForecasts.map((sku) => (
                      <tr key={sku.productId} className="hover:bg-surface-container-low/40">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-on-surface">{sku.productName}</p>
                          <p className="text-xs text-on-surface-variant">
                            {sku.variant} • {categoryLabel(sku.category)}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-on-surface-variant">
                          {tf(t.retailer.unitsCount, { count: sku.historicalSales })}
                        </td>
                        <td className="px-5 py-3.5 font-bold text-primary-container">
                          {tf(t.retailer.unitsCount, { count: sku.predictedNextMonthQty })}
                        </td>
                        <td className="px-5 py-3.5">{sku.currentAvailable}</td>
                        <td className="px-5 py-3.5 font-bold text-tertiary">
                          {sku.recommendedRestockQty > 0
                            ? `+${tf(t.retailer.unitsCount, { count: sku.recommendedRestockQty })}`
                            : t.retailer.sufficientLabel}
                        </td>
                        <td className="px-5 py-3.5 font-semibold">
                          ₹{sku.projectedRevenue.toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              sku.urgency === 'Restock Now'
                                ? 'bg-error-container text-on-error-container'
                                : sku.urgency === 'Monitor'
                                  ? 'bg-amber-soft text-tertiary'
                                  : 'bg-secondary-container text-primary-container'
                            }`}
                          >
                            {sku.urgency === 'Restock Now'
                              ? t.retailer.urgencyRestock
                              : sku.urgency === 'Monitor'
                                ? t.retailer.urgencyMonitor
                                : t.retailer.urgencyHealthy}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB: BRAND & PROMOTIONS */}
        {tab === 'brand-promos' && (
          <RetailerBrandAndPromosTab
            brand={brand}
            promotions={promotions}
            products={inventory?.products ?? []}
            defaultCategory={storeInfo?.category ?? 'Grocery'}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}

        {/* TAB: GROUP DEALS */}
        {tab === 'deals' && (
          <RetailerGroupDealsTab
            deals={groupDeals}
            products={inventory?.products ?? []}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}

        {/* TAB: SUBSCRIPTIONS & BILLING */}
        {tab === 'billing' && (
          <RetailerSubscriptionsAndBillingTab
            subscriptionOverview={subOverview}
            billingSummary={billingSummary}
            ledger={billingLedger}
            statements={billingStatements}
            onRefresh={refreshAll}
            onToast={showToast}
          />
        )}

        {/* TAB 8: FEEDBACK (RETAILER END) */}
        {tab === 'feedback' && (
          <section className="space-y-4">
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              {t.feedback.retailerTitle}
            </h1>
            <FeedbackSection
              role="retailer"
              overview={feedback}
              onUpdated={setFeedback}
            />
          </section>
        )}
      </main>

      {/* ADD / EDIT PRODUCT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-surface-variant bg-surface-container-low">
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {form.id ? t.retailer.editProductTitle : t.retailer.addProductTitle}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-surface-container"
                aria-label={t.common.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.productNameLabel}
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Cold-Pressed Coconut Oil"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.categoryFieldLabel}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as StoreCategory })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm bg-surface-container-lowest"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.packVariantLabel}
                  </label>
                  <input
                    required
                    value={form.variant}
                    onChange={(e) => setForm({ ...form, variant: e.target.value })}
                    placeholder="500 ml"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.shortCostLabel}
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.shortSellingLabel}
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.shortMrpLabel}
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.shelfStockQtyLabel}
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.retailer.lowStockThresholdLabel}
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm({ ...form, lowStockThreshold: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  {t.retailer.descriptionLabel}
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder={t.retailer.descriptionLabel}
                  className="w-full px-3.5 py-2 rounded-lg border border-outline-variant text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-surface-container-low border border-outline-variant/60">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingPhoto ? t.retailer.uploadingBtn : t.retailer.uploadPhotoBtn}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {form.imageUrl && (
                  <span className="text-[11px] text-secondary-deep font-medium truncate max-w-[200px]">
                    {t.retailer.photoReady}
                  </span>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={(e) => setForm({ ...form, available: e.target.checked })}
                  className="rounded border-outline-variant text-primary-container"
                />
                <span>{t.retailer.availableToggle}</span>
              </label>

              <button
                type="submit"
                disabled={savingProduct}
                className="w-full py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm disabled:opacity-60"
              >
                {savingProduct ? t.retailer.savingProductBtn : t.retailer.saveProductBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      <BrandFooter />
    </div>
  );
}

function OrderInboxCard({
  order,
  onAction,
}: {
  order: Order;
  onAction: (
    orderId: string,
    status: 'Accepted' | 'Rejected' | 'Ready' | 'Completed',
  ) => Promise<void>;
}) {
  const { t, tf, statusLabel, paymentLabel } = useI18n();
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-surface-variant">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-fixed flex items-center justify-center font-headline font-bold">
            {order.customerName.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-headline font-bold text-base text-on-surface">
              {order.customerName}
            </h2>
            <p className="text-xs text-on-surface-variant tabular-nums">
              {tf(t.retailer.orderNumber, { code: order.orderCode })} • {order.orderSource} •{' '}
              {order.mode === 'Pickup' ? t.common.pickup : t.common.delivery} ({order.address})
            </p>
            <p className="text-[11px] font-semibold text-primary-container mt-0.5 tabular-nums">
              {tf(t.retailer.paymentSummary, {
                method: paymentLabel(order.paymentMethod),
                status: paymentLabel(order.paymentStatus),
              })}
              {order.paymentReference ? ` · ${order.paymentReference}` : ''}
              {order.coinsRedeemed > 0
                ? ` · ${order.coinsRedeemed} Loyalty Coins (-₹${order.discountAmount})`
                : ''}
              {order.commissionAmount > 0
                ? ` · Sim. Commission ₹${order.commissionAmount}`
                : ''}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${ORDER_BADGE[order.status]}`}>
          {statusLabel(order.status)}
        </span>
      </div>

      <ul className="space-y-1.5 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between items-center">
            <span className="text-on-surface">
              <strong className="font-semibold">{item.qty}x</strong> {item.productName} (
              {item.variant})
            </span>
            <span className="font-medium tabular-nums">₹{item.lineTotal}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between pt-3 border-t border-surface-variant">
        <span className="text-sm font-medium text-on-surface-variant">
          {t.retailer.orderTotalLabel}
        </span>
        <span className="font-headline text-xl font-bold text-primary tabular-nums">
          ₹{order.total}
        </span>
      </div>

      {order.status === 'Pending' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onAction(order.id, 'Accepted')}
            className="py-3 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{t.retailer.acceptOrderBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => onAction(order.id, 'Rejected')}
            className="py-3 px-4 rounded-xl border-2 border-error text-error hover:bg-error-container font-headline font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <XCircle className="w-4 h-4" />
            <span>{t.retailer.rejectBtn}</span>
          </button>
        </div>
      )}

      {order.status === 'Accepted' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onAction(order.id, 'Ready')}
            className="py-2.5 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm"
          >
            {t.retailer.markReadyBtn}
          </button>
          <button
            type="button"
            onClick={() => onAction(order.id, 'Completed')}
            className="py-2.5 px-4 rounded-xl bg-secondary-container hover:bg-secondary-fixed text-on-secondary-fixed font-headline font-bold text-sm flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.retailer.markCompletedBtn}</span>
          </button>
        </div>
      )}

      {order.status === 'Ready' && (
        <button
          type="button"
          onClick={() => onAction(order.id, 'Completed')}
          className="w-full py-2.5 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.retailer.markCompletedLoyaltyBtn}</span>
        </button>
      )}
    </article>
  );
}
