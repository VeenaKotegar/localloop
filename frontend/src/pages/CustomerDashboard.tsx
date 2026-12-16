import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Banknote,
  Bookmark,
  CheckCircle2,
  Coins,
  CreditCard,
  Flame,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  Radar,
  ReceiptText,
  Scale,
  Search,
  ShoppingBag,
  ShoppingBasket,
  Store,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import {
  CallStoreModal,
  CompareModal,
  ReverseSearchPanel,
} from '../components/CustomerDiscoveryPanels';
import {
  CustomerGroupDealsTab,
  CustomerSavedAndPromosTab,
} from '../components/CustomerExtensionsTabs';
import { FeedbackSection } from '../components/FeedbackSection';
import { api, ApiError, resolveMediaUrl } from '../api/client';
import type {
  AuthUser,
  CartSummary,
  FeedbackOverview,
  FindRequest,
  GroupDeal,
  LocationsCatalog,
  LoyaltyPassport,
  MarketplaceSummary,
  Order,
  OrderMode,
  OrderStatus,
  PaymentMethod,
  Product,
  PromotionCampaign,
  Region,
  SavedDiscoveryOverview,
  StoreCategory,
} from '../types';

type CustomerTab =
  | 'shop'
  | 'radar'
  | 'deals'
  | 'saved'
  | 'find'
  | 'orders'
  | 'loyalty'
  | 'feedback';

const REGIONS: readonly ('All' | Region)[] = ['All', 'Bangalore City', 'Bengaluru Rural'];

const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'COD',
];

const CATEGORIES: readonly ('All' | StoreCategory)[] = [
  'All',
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-soft text-tertiary border border-amber/40',
  Accepted: 'bg-secondary-container text-on-secondary-fixed border border-secondary-fixed-dim',
  Ready: 'bg-primary-fixed text-on-primary-fixed border border-primary-fixed-dim',
  Completed: 'bg-primary-container text-on-primary',
  Rejected: 'bg-error-container text-on-error-container',
  Cancelled: 'bg-surface-container-high text-on-surface-variant',
};

interface CustomerDashboardProps {
  user: AuthUser;
  summary: MarketplaceSummary | null;
  onLogout: () => void;
}

export function CustomerDashboard({
  user,
  summary,
  onLogout,
}: CustomerDashboardProps) {
  const [tab, setTab] = useState<CustomerTab>('shop');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | StoreCategory>('All');
  const [regionFilter, setRegionFilter] = useState<'All' | Region>('All');
  const [localityFilter, setLocalityFilter] = useState<string>('All');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [radarProducts, setRadarProducts] = useState<Product[]>([]);
  const [locationsCatalog, setLocationsCatalog] = useState<LocationsCatalog | null>(null);
  const [cart, setCart] = useState<CartSummary>({
    stores: [],
    totalItems: 0,
    totalPayable: 0,
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<FindRequest[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyPassport | null>(null);
  const [feedback, setFeedback] = useState<FeedbackOverview | null>(null);
  const [savedOverview, setSavedOverview] = useState<SavedDiscoveryOverview | null>(null);
  const [eligiblePromos, setEligiblePromos] = useState<PromotionCampaign[]>([]);
  const [groupDeals, setGroupDeals] = useState<GroupDeal[]>([]);
  const [compareAnchor, setCompareAnchor] = useState<{
    query: string;
    productId?: string;
  } | null>(null);
  const [callStoreProduct, setCallStoreProduct] = useState<Product | null>(null);

  const [checkoutMode, setCheckoutMode] = useState<OrderMode>('Pickup');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiId, setUpiId] = useState('karthik@okaxis');
  const [cardHolder, setCardHolder] = useState(user.name);
  const [cardLast4, setCardLast4] = useState('4242');
  const [cardExpiry, setCardExpiry] = useState('08/28');
  const [useCoins, setUseCoins] = useState(false);
  const [coinsToUseInput, setCoinsToUseInput] = useState(0);
  const [deliveryAddress, setDeliveryAddress] = useState(
    `${user.locality}, ${user.pincode}`,
  );
  const [placingOrder, setPlacingOrder] = useState(false);

  const [quickFindText, setQuickFindText] = useState('');
  const [findName, setFindName] = useState('');
  const [findCategory, setFindCategory] = useState<StoreCategory>('Grocery');
  const [findNotes, setFindNotes] = useState('');
  const [voucherBanner, setVoucherBanner] = useState<string | null>(null);

  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
  }, []);

  const refreshCore = useCallback(async () => {
    try {
      const [prods, c, ord, reqs, loy, fb, locs, sav, promos, deals] = await Promise.all([
        api.listProducts({
          search: search.trim() || undefined,
          category,
          region: regionFilter,
          locality: localityFilter !== 'All' ? localityFilter : undefined,
          storeId: selectedStoreId || undefined,
        }),
        api.getCart(),
        api.getCustomerOrders(),
        api.listRequests(),
        api.getLoyalty(),
        api.getFeedback(),
        api.getLocations(),
        api.getSavedOverview(),
        api.listEligiblePromotions({
          region: regionFilter,
          locality: localityFilter !== 'All' ? localityFilter : undefined,
        }),
        api.listGroupDeals({
          region: regionFilter,
          locality: localityFilter !== 'All' ? localityFilter : undefined,
        }),
      ]);
      setProducts(prods);
      setCart(c);
      setOrders(ord);
      setRequests(reqs);
      setLoyalty(loy);
      setFeedback(fb);
      setLocationsCatalog(locs);
      setSavedOverview(sav);
      setEligiblePromos(promos);
      setGroupDeals(deals);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to refresh marketplace',
      );
    }
  }, [category, regionFilter, localityFilter, search, selectedStoreId, showToast]);

  useEffect(() => {
    void refreshCore();
  }, [refreshCore]);

  useEffect(() => {
    if (tab !== 'radar') return;
    let cancelled = false;
    api
      .getRadar(
        search.trim() || undefined,
        category,
        regionFilter,
        localityFilter !== 'All' ? localityFilter : undefined,
      )
      .then((rows) => {
        if (!cancelled) setRadarProducts(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(
            'err',
            err instanceof ApiError ? err.message : 'Unable to load Stock Radar',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, search, category, regionFilter, localityFilter, showToast]);

  const savedProductIds = useMemo(
    () => new Set((savedOverview?.savedProducts ?? []).map((s) => s.productId)),
    [savedOverview],
  );

  const localityOptions = useMemo(() => {
    const locs = locationsCatalog?.locations ?? [];
    const filtered =
      regionFilter === 'All' ? locs : locs.filter((l) => l.region === regionFilter);
    return Array.from(new Set(filtered.map((l) => l.locality)));
  }, [locationsCatalog, regionFilter]);

  async function handleToggleSaveProduct(productId: string) {
    try {
      const updated = savedProductIds.has(productId)
        ? await api.removeSavedProduct(productId)
        : await api.saveProduct(productId);
      setSavedOverview(updated);
      showToast(
        'ok',
        savedProductIds.has(productId) ? 'Removed from saved items' : 'Saved product to shortlist',
      );
    } catch (err) {
      showToast('err', err instanceof ApiError ? err.message : 'Unable to update saved items');
    }
  }

  async function handleSaveSearchTerm() {
    const clean = search.trim();
    if (!clean) return;
    try {
      await api.recordRecentSearch({
        query: clean,
        category,
        region: regionFilter,
        locality: localityFilter === 'All' ? '' : localityFilter,
      });
      await refreshCore();
      showToast('ok', `Saved search "${clean}" to your history`);
    } catch {
      // ignore transient error
    }
  }

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of cart.stores) {
      for (const item of st.items) {
        map.set(item.productId, item.qty);
      }
    }
    return map;
  }, [cart]);

  async function handleAddToCart(productId: string) {
    setBusyProductId(productId);
    try {
      const updated = await api.addToCart(productId, 1);
      setCart(updated);
      showToast('ok', 'Added item to your split-store cart');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not add item',
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleUpdateCartQty(productId: string, nextQty: number) {
    setBusyProductId(productId);
    try {
      const updated = await api.updateCartQty(productId, Math.max(0, nextQty));
      setCart(updated);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Could not update quantity',
      );
    } finally {
      setBusyProductId(null);
    }
  }

  const availableCoins = loyalty?.pointsBalance ?? 0;
  const maxCoinsUsable = Math.min(
    availableCoins,
    Math.floor(cart.totalPayable),
  );
  const coinsApplied = useCoins
    ? Math.min(Math.max(0, Math.floor(coinsToUseInput)), maxCoinsUsable)
    : 0;
  const deliveryFeeTotal =
    checkoutMode === 'Delivery' ? cart.stores.length * 25 : 0;
  const netPayable = Math.max(
    0,
    Math.round((cart.totalPayable + deliveryFeeTotal - coinsApplied) * 100) / 100,
  );
  const projectedEarnedCoins =
    netPayable < 50
      ? 0
      : Math.floor(netPayable / 50) + (netPayable >= 15000 ? 100 : 0);

  async function handlePlaceOrder() {
    if (placingOrder || cart.totalItems === 0) return;
    setPlacingOrder(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const paymentDetails =
        paymentMethod === 'UPI'
          ? { upiId: upiId.trim() }
          : paymentMethod === 'Credit Card' || paymentMethod === 'Debit Card'
            ? {
                cardHolder: cardHolder.trim(),
                cardLast4: cardLast4.trim(),
                expiry: cardExpiry.trim(),
              }
            : undefined;
      const created = await api.checkout({
        mode: checkoutMode,
        paymentMethod,
        paymentDetails,
        coinsToUse: coinsApplied > 0 ? coinsApplied : undefined,
        address: checkoutMode === 'Delivery' ? deliveryAddress : undefined,
        idempotencyKey,
      });
      setUseCoins(false);
      setCoinsToUseInput(0);
      showToast(
        'ok',
        `Placed ${created.length} store order${created.length > 1 ? 's' : ''} via ${paymentMethod} (${created
          .map((o) => o.orderCode)
          .join(', ')})`,
      );
      await refreshCore();
      setTab('orders');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Order placement failed',
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleCancelOrder(orderId: string) {
    try {
      await api.updateOrderStatus(orderId, 'Cancelled', 'Cancelled by customer');
      showToast('ok', 'Order cancelled and reserved stock released');
      await refreshCore();
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Cannot cancel order',
      );
    }
  }

  async function handleQuickFind(e: FormEvent) {
    e.preventDefault();
    if (!quickFindText.trim()) return;
    try {
      const updated = await api.createRequest({
        itemName: quickFindText.trim(),
        category: category === 'All' ? 'Grocery' : category,
      });
      setRequests(updated);
      setQuickFindText('');
      showToast('ok', 'Broadcasted FIND IT FOR ME request to nearby shops');
      setTab('find');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Request broadcast failed',
      );
    }
  }

  async function handleCreateFindRequest(e: FormEvent) {
    e.preventDefault();
    if (!findName.trim()) return;
    try {
      const updated = await api.createRequest({
        itemName: findName.trim(),
        category: findCategory,
        notes: findNotes.trim() || undefined,
      });
      setRequests(updated);
      setFindName('');
      setFindNotes('');
      showToast('ok', 'Request sent to nearby neighbourhood stores');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to create request',
      );
    }
  }

  async function handleSelectReply(requestId: string, replyId: string) {
    try {
      const updated = await api.selectRequestReply(requestId, replyId);
      setRequests(updated);
      showToast('ok', 'Selected shop quote! Visit or contact the store to pick up.');
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Failed to select quote',
      );
    }
  }

  async function handleRedeem(rewardId: string) {
    try {
      const res = await api.redeemReward(rewardId);
      setLoyalty(res.passport);
      setVoucherBanner(
        `Redeemed "${res.reward.title}" — Voucher Code: ${res.voucherCode}`,
      );
      showToast('ok', `Reward redeemed! Code: ${res.voucherCode}`);
    } catch (err) {
      showToast(
        'err',
        err instanceof ApiError ? err.message : 'Redemption failed',
      );
    }
  }

  const storeOfDay = summary?.storeOfTheDay;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <BrandHeader
        onLogoClick={() => setTab('shop')}
        leftBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-fixed-variant text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-secondary-deep" />
            Customer Mode • {user.name}
          </span>
        }
        centerSlot={
          <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/60 text-xs font-medium text-on-surface">
            <MapPin className="w-4 h-4 text-primary-container" />
            <span>
              {user.locality} • {user.pincode}
            </span>
          </div>
        }
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => setTab('loyalty')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold tabular-nums hover:bg-tertiary-fixed-dim/50 transition-colors"
            >
              <Coins className="w-4 h-4 text-tertiary" />
              <span>{loyalty?.pointsBalance ?? 0} Coins (₹{loyalty?.pointsBalance ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('shop')}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary-container text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="px-1.5 py-0.5 text-xs rounded-full bg-tertiary-container text-on-tertiary tabular-nums">
                {cart.totalItems}
              </span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </>
        }
        subNav={
          <nav className="bg-surface-container-low/90 border-t border-outline-variant/40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  ['shop', 'Shop', ShoppingBasket],
                  ['radar', 'Stock Radar', Radar],
                  ['deals', `Group Deals (${groupDeals.length})`, Users],
                  ['saved', 'Promos & Saved', Bookmark],
                  ['find', 'Find It For Me', Megaphone],
                  ['orders', `My Orders (${orders.length})`, ReceiptText],
                  ['loyalty', 'Loyalty Coins', Award],
                  ['feedback', 'Feedback', MessageSquare],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-4 py-3 text-xs sm:text-sm whitespace-nowrap flex items-center gap-2 border-b-2 transition-colors ${
                    tab === id
                      ? 'font-bold text-primary border-primary-container'
                      : 'font-medium text-on-surface-variant border-transparent hover:text-primary'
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
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: SHOP */}
        {tab === 'shop' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            <section className="lg:col-span-8 space-y-5">
              {/* Search Bar + Photo Search + Compare */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[14rem]">
                    <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search groceries, medicines, hardware, stores..."
                      className="w-full pl-12 pr-4 py-3 rounded-xl bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary-container shadow-sm"
                    />
                  </div>
                  {search.trim() && (
                    <button
                      type="button"
                      onClick={() => void handleSaveSearchTerm()}
                      className="px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-on-surface-variant"
                    >
                      Save Search
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCompareAnchor({ query: search.trim() })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-secondary-container text-primary-container text-xs font-bold hover:bg-secondary-fixed"
                  >
                    <Scale className="w-4 h-4" />
                    <span>Compare Shops</span>
                  </button>
                </div>

                <ReverseSearchPanel
                  regionFilter={regionFilter}
                  localityFilter={localityFilter}
                  onAddToCart={(pid) => void handleAddToCart(pid)}
                  onFallbackToFindIt={(kw) => {
                    setFindName(kw);
                    setTab('find');
                  }}
                />
              </div>

              {/* Bengaluru Region & Locality Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {REGIONS.map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => {
                        setRegionFilter(reg);
                        setLocalityFilter('All');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        regionFilter === reg
                          ? 'bg-tertiary-container text-on-tertiary shadow-sm'
                          : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{reg === 'All' ? 'All Bengaluru Regions' : reg}</span>
                    </button>
                  ))}
                  <select
                    value={localityFilter}
                    onChange={(e) => setLocalityFilter(e.target.value)}
                    aria-label="Filter by locality"
                    className="px-3 py-1.5 rounded-full border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-on-surface"
                  >
                    <option value="All">All Localities / Areas</option>
                    {localityOptions.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="text-[11px] font-medium text-on-surface-variant tabular-nums">
                  {products.length} items shown
                </span>
              </div>

              {/* Category Chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                      category === cat
                        ? 'bg-primary-container text-on-primary shadow-sm'
                        : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Store of the Day Banner */}
              {selectedStoreId ? (
                <div className="rounded-xl bg-secondary-container p-4 flex items-center justify-between gap-4 border border-secondary-fixed-dim">
                  <div>
                    <p className="text-xs font-semibold text-on-secondary-fixed-variant">
                      Viewing Store Catalogue
                    </p>
                    <p className="font-headline font-bold text-base text-on-secondary-fixed">
                      {products[0]?.storeName ?? 'Selected Store'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStoreId(null)}
                    className="px-3.5 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary"
                  >
                    Show All Shops
                  </button>
                </div>
              ) : (
                storeOfDay && (
                  <div className="rounded-xl bg-secondary-container p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-secondary-fixed-dim/80">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary text-xs font-bold">
                        <Flame className="w-3.5 h-3.5" />
                        Store of the Day
                      </span>
                      <h2 className="font-headline text-lg sm:text-xl font-bold text-on-secondary-fixed">
                        {storeOfDay.name}
                        {storeOfDay.offer ? ` — ${storeOfDay.offer}` : ''}
                      </h2>
                      <p className="text-sm text-on-secondary-fixed-variant">
                        {storeOfDay.category} • {Math.round(storeOfDay.distanceKm * 1000)}m away in{' '}
                        {storeOfDay.locality}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedStoreId(storeOfDay.id)}
                      className="shrink-0 px-4 py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:bg-primary transition-colors self-start sm:self-center"
                    >
                      Visit Store
                    </button>
                  </div>
                )
              )}

              {/* 3-Column Product Grid */}
              {products.length === 0 ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center space-y-3">
                  <p className="font-headline font-bold text-lg text-on-surface">
                    No matching items found nearby
                  </p>
                  <p className="text-sm text-on-surface-variant">
                    Try clearing your filters or ask nearby shops with FIND IT FOR ME.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategory('All');
                      setRegionFilter('All');
                      setLocalityFilter('All');
                      setSelectedStoreId(null);
                    }}
                    className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {products.map((p) => {
                    const inCartQty = cartQtyMap.get(p.id) ?? 0;
                    return (
                      <article
                        key={p.id}
                        className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow"
                      >
                        <div className="space-y-3">
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-surface-container-low border border-outline-variant/40">
                            <img
                              src={resolveMediaUrl(p.imageUrl)}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                                p.isOutOfStock
                                  ? 'bg-surface-container-highest text-on-surface-variant border border-outline-variant'
                                  : p.isLowStock
                                  ? 'bg-amber-soft text-tertiary border border-amber/40'
                                  : 'bg-secondary-container text-on-secondary-fixed-variant'
                              }`}
                            >
                              {p.isOutOfStock
                                ? 'OUT OF STOCK'
                                : p.isLowStock
                                ? `Low: ${p.availableStock} left`
                                : `${p.availableStock} in stock`}
                            </span>
                          </div>

                          <div>
                            <p className="text-xs font-medium text-on-surface-variant flex items-center gap-1">
                              <Store className="w-3.5 h-3.5 text-primary-container shrink-0" />
                              <span className="truncate">
                                {p.storeName} • {p.storeRegion} • {p.distanceKm} km
                              </span>
                            </p>
                            <div className="flex items-start justify-between gap-2 mt-1">
                              <div>
                                <h3 className="font-headline text-base font-bold text-on-surface leading-snug">
                                  {p.name}
                                </h3>
                                <p className="text-xs text-on-surface-variant">{p.variant}</p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSaveProduct(p.id)}
                                  aria-label={`Bookmark ${p.name}`}
                                  className={`p-1.5 rounded-lg border text-xs transition-colors ${
                                    savedProductIds.has(p.id)
                                      ? 'bg-tertiary-fixed border-tertiary-fixed-dim text-tertiary'
                                      : 'border-outline-variant text-on-surface-variant hover:bg-surface-container'
                                  }`}
                                >
                                  <Bookmark
                                    className={`w-3.5 h-3.5 ${savedProductIds.has(p.id) ? 'fill-tertiary' : ''}`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCompareAnchor({ query: p.name, productId: p.id })
                                  }
                                  aria-label={`Compare ${p.name}`}
                                  className="p-1.5 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container"
                                >
                                  <Scale className="w-3.5 h-3.5" />
                                </button>
                                {p.storePhone && (
                                  <button
                                    type="button"
                                    onClick={() => setCallStoreProduct(p)}
                                    aria-label={`Call ${p.storeName}`}
                                    className="p-1.5 rounded-lg border border-outline-variant text-primary-container hover:bg-secondary-container"
                                  >
                                    <Phone className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-baseline gap-2 tabular-nums">
                              <span className="text-lg font-bold text-on-surface">
                                ₹{p.price}
                              </span>
                              {p.mrp > p.price && (
                                <span className="text-xs text-on-surface-variant line-through">
                                  ₹{p.mrp}
                                </span>
                              )}
                            </div>
                            {p.savingsAmount > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-semibold tabular-nums">
                                Save ₹{p.savingsAmount}
                              </span>
                            )}
                          </div>

                          {p.isOutOfStock ? (
                            <button
                              type="button"
                              disabled
                              className="w-full py-2.5 rounded-xl bg-surface-container text-on-surface-variant text-sm font-semibold cursor-not-allowed"
                            >
                              Out of Stock
                            </button>
                          ) : inCartQty > 0 ? (
                            <div className="flex items-center justify-between rounded-xl border border-primary-container bg-secondary-container/40 px-2 py-1.5">
                              <button
                                type="button"
                                disabled={busyProductId === p.id}
                                onClick={() => handleUpdateCartQty(p.id, inCartQty - 1)}
                                className="p-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-primary"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span className="text-sm font-bold text-primary tabular-nums">
                                {inCartQty} in cart
                              </span>
                              <button
                                type="button"
                                disabled={
                                  busyProductId === p.id || inCartQty >= p.availableStock
                                }
                                onClick={() => handleUpdateCartQty(p.id, inCartQty + 1)}
                                className="p-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary disabled:opacity-40"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyProductId === p.id}
                              onClick={() => handleAddToCart(p.id)}
                              className="w-full py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold hover:bg-primary transition-colors disabled:opacity-60"
                            >
                              + Add to Cart
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right Sticky Summary Rail */}
            <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-28">
              {/* Split-Store Cart */}
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-primary-container" />
                    <h2 className="font-headline text-base font-bold text-on-surface">
                      Split-Store Cart
                    </h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-xs font-bold tabular-nums">
                    {cart.stores.length} {cart.stores.length === 1 ? 'Store' : 'Stores'}
                  </span>
                </div>

                {cart.stores.length === 0 ? (
                  <p className="text-sm text-on-surface-variant py-4 text-center bg-surface-container-low rounded-lg">
                    Your basket is empty. Add items from one or multiple local shops!
                  </p>
                ) : (
                  <div className="space-y-4">
                    {cart.stores.map((group) => (
                      <div
                        key={group.storeId}
                        className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/60 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-headline font-bold text-xs text-primary">
                            {group.storeName}
                          </span>
                          <span className="font-bold text-xs text-on-surface tabular-nums">
                            ₹{group.subtotal}
                          </span>
                        </div>
                        <ul className="space-y-2">
                          {group.items.map((item) => (
                            <li
                              key={item.productId}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-on-surface truncate">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-on-surface-variant tabular-nums">
                                  ₹{item.price} each
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateCartQty(item.productId, item.qty - 1)
                                  }
                                  className="w-6 h-6 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                                  aria-label="Decrease cart item"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-5 text-center font-bold tabular-nums">
                                  {item.qty}
                                </span>
                                <button
                                  type="button"
                                  disabled={item.qty >= item.availableStock}
                                  onClick={() =>
                                    handleUpdateCartQty(item.productId, item.qty + 1)
                                  }
                                  className="w-6 h-6 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center disabled:opacity-40"
                                  aria-label="Increase cart item"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCartQty(item.productId, 0)}
                                  className="p-1 text-error hover:bg-error-container rounded"
                                  aria-label="Remove item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {/* Mode Toggle */}
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-surface-container">
                      {(['Pickup', 'Delivery'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setCheckoutMode(m)}
                          className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                            checkoutMode === m
                              ? 'bg-primary-container text-on-primary shadow-sm'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {m === 'Pickup' ? 'Store Pickup' : 'Local Delivery'}
                        </button>
                      ))}
                    </div>

                    {checkoutMode === 'Delivery' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                          Delivery Address
                        </label>
                        <input
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Door no, street, landmark..."
                          className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
                        />
                      </div>
                    )}

                    {/* Loyalty Coins Redemption (1 Coin = ₹1) */}
                    {availableCoins > 0 && (
                      <div className="rounded-xl bg-tertiary-fixed/40 border border-tertiary-fixed-dim p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs font-semibold text-on-surface cursor-pointer">
                            <input
                              type="checkbox"
                              checked={useCoins}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setUseCoins(checked);
                                setCoinsToUseInput(checked ? maxCoinsUsable : 0);
                              }}
                              className="rounded border-outline-variant text-primary-container focus:ring-primary-container"
                            />
                            <Coins className="w-3.5 h-3.5 text-tertiary" />
                            <span>Use Loyalty Coins (1 Coin = ₹1)</span>
                          </label>
                          <span className="text-[11px] font-bold text-tertiary tabular-nums">
                            {availableCoins} avail
                          </span>
                        </div>
                        {useCoins && maxCoinsUsable > 0 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-on-surface-variant tabular-nums">
                              <span>Apply coins:</span>
                              <span className="font-bold text-primary-container">
                                {coinsApplied} Coins (-₹{coinsApplied})
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={maxCoinsUsable}
                              value={coinsApplied}
                              onChange={(e) =>
                                setCoinsToUseInput(Number(e.target.value))
                              }
                              className="w-full accent-primary-container"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Payment Gateway */}
                    <div className="space-y-2.5 pt-1">
                      <label className="block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                        Payment Gateway
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {PAYMENT_METHODS.map((pm) => {
                          const Icon =
                            pm === 'UPI'
                              ? Wallet
                              : pm === 'COD'
                                ? Banknote
                                : CreditCard;
                          return (
                            <button
                              key={pm}
                              type="button"
                              onClick={() => setPaymentMethod(pm)}
                              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                                paymentMethod === pm
                                  ? 'border-primary-container bg-secondary-container text-primary-container'
                                  : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{pm}</span>
                            </button>
                          );
                        })}
                      </div>

                      {paymentMethod === 'UPI' && (
                        <input
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="Enter UPI ID (e.g. name@okaxis)"
                          className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
                        />
                      )}

                      {(paymentMethod === 'Credit Card' ||
                        paymentMethod === 'Debit Card') && (
                        <div className="space-y-2">
                          <input
                            value={cardHolder}
                            onChange={(e) => setCardHolder(e.target.value)}
                            placeholder="Cardholder name"
                            className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={cardLast4}
                              onChange={(e) =>
                                setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                              }
                              placeholder="Last 4 digits (4242)"
                              maxLength={4}
                              className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container"
                            />
                            <input
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))}
                              placeholder="MM/YY"
                              maxLength={5}
                              className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container"
                            />
                          </div>
                        </div>
                      )}

                      {paymentMethod === 'COD' && (
                        <p className="text-[11px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-lg">
                          Cash on Delivery — pay cash or scan QR at counter pickup / doorstep delivery.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1 pt-2 border-t border-outline-variant/60">
                      {deliveryFeeTotal > 0 && (
                        <div className="flex items-center justify-between text-xs text-on-surface-variant tabular-nums">
                          <span>Local Delivery Fee ({cart.stores.length} store)</span>
                          <span>+₹{deliveryFeeTotal}</span>
                        </div>
                      )}
                      {coinsApplied > 0 && (
                        <div className="flex items-center justify-between text-xs text-secondary-deep font-semibold tabular-nums">
                          <span>Loyalty Discount ({coinsApplied} Coins)</span>
                          <span>-₹{coinsApplied}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-on-surface-variant">
                          Net Payable ({paymentMethod})
                        </span>
                        <span className="font-headline text-xl font-extrabold text-primary tabular-nums">
                          ₹{netPayable}
                        </span>
                      </div>
                      <p className="text-[11px] text-tertiary font-medium tabular-nums">
                        {projectedEarnedCoins > 0
                          ? `Earn +${projectedEarnedCoins} Loyalty Coins on completion${netPayable >= 15000 ? ' (includes +100 Bonus!)' : ''}`
                          : 'Spend ₹50+ to earn Loyalty Coins (₹50 = 1 Coin = ₹1)'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={placingOrder}
                      onClick={handlePlaceOrder}
                      className="w-full py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm transition-colors disabled:opacity-60"
                    >
                      {placingOrder
                        ? `Authorizing ${paymentMethod}...`
                        : paymentMethod === 'COD'
                          ? `Place COD Order (₹${netPayable}) →`
                          : `Pay ₹${netPayable} via ${paymentMethod} →`}
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Find It For Me Card */}
              <form
                onSubmit={handleQuickFind}
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-tertiary-fixed text-tertiary flex items-center justify-center shrink-0">
                    <Megaphone className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-headline text-sm font-bold text-on-surface">
                      Find It For Me
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Can&apos;t spot an item? Ask nearby shops.
                    </p>
                  </div>
                </div>
                <input
                  value={quickFindText}
                  onChange={(e) => setQuickFindText(e.target.value)}
                  placeholder="e.g. Idli Rice 10kg or 3-pin adapter..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-secondary-container hover:bg-secondary-fixed text-on-secondary-fixed font-semibold text-xs transition-colors"
                >
                  Broadcast to Nearby Shops
                </button>
              </form>
            </aside>
          </div>
        )}

        {/* TAB 2: NEARBY STOCK RADAR */}
        {tab === 'radar' && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="font-headline text-2xl font-bold text-on-surface">
                  Nearby Stock Radar
                </h1>
                <p className="text-sm text-on-surface-variant">
                  Compare live shelf availability, prices, and walking distance across local shops.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(reg)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      regionFilter === reg
                        ? 'bg-tertiary-container text-on-tertiary'
                        : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter radar by item or area..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-container-low border-b border-outline-variant text-xs uppercase text-on-surface-variant">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Store &amp; Distance</th>
                      <th className="px-5 py-3.5 font-semibold">Item</th>
                      <th className="px-5 py-3.5 font-semibold">Price</th>
                      <th className="px-5 py-3.5 font-semibold">Shelf Stock</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50">
                    {radarProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-surface-container-low/50">
                        <td className="px-5 py-4">
                          <p className="font-headline font-bold text-on-surface">
                            {p.storeName}
                          </p>
                          <p className="text-xs text-on-surface-variant tabular-nums">
                            {p.distanceKm} km • {p.storeLocality}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-on-surface">{p.name}</p>
                          <p className="text-xs text-on-surface-variant">
                            {p.variant} • {p.category}
                          </p>
                        </td>
                        <td className="px-5 py-4 tabular-nums">
                          <span className="font-bold text-primary">₹{p.price}</span>
                          {p.mrp > p.price && (
                            <span className="ml-2 text-xs text-on-surface-variant line-through">
                              ₹{p.mrp}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                              p.isOutOfStock
                                ? 'bg-surface-container-high text-on-surface-variant'
                                : p.isLowStock
                                ? 'bg-amber-soft text-tertiary'
                                : 'bg-secondary-container text-on-secondary-fixed'
                            }`}
                          >
                            {p.isOutOfStock
                              ? 'OUT OF STOCK'
                              : `${p.availableStock} available`}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            disabled={p.isOutOfStock || busyProductId === p.id}
                            onClick={() => handleAddToCart(p.id)}
                            className="px-3.5 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-40"
                          >
                            {p.isOutOfStock ? 'Unavailable' : '+ Add to Cart'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: FIND IT FOR ME */}
        {tab === 'find' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleCreateFindRequest}
              className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-6 space-y-4 shadow-sm"
            >
              <h2 className="font-headline text-lg font-bold text-on-surface">
                Broadcast a Local Enquiry
              </h2>
              <p className="text-xs text-on-surface-variant">
                Shopkeepers nearby will see your request and reply with price and stock.
              </p>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  What item do you need?
                </label>
                <input
                  required
                  value={findName}
                  onChange={(e) => setFindName(e.target.value)}
                  placeholder="e.g. Copper Bottle 1L or Cough Syrup"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Category
                </label>
                <select
                  value={findCategory}
                  onChange={(e) => setFindCategory(e.target.value as StoreCategory)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm bg-surface-container-lowest"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Notes (brand, size, urgency)
                </label>
                <textarea
                  rows={3}
                  value={findNotes}
                  onChange={(e) => setFindNotes(e.target.value)}
                  placeholder="Need by evening..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm"
              >
                Send to Nearby Shops
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              <h2 className="font-headline text-xl font-bold text-on-surface">
                Your Enquiries &amp; Store Replies
              </h2>
              {requests.length === 0 ? (
                <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-8 text-center text-sm text-on-surface-variant">
                  No requests yet. Ask nearby stores on the left!
                </div>
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline font-bold text-base text-on-surface">
                          {req.itemName}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {req.category} • {req.locality}
                          {req.notes ? ` • "${req.notes}"` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          req.status === 'Fulfilled'
                            ? 'bg-secondary-container text-on-secondary-fixed'
                            : 'bg-tertiary-fixed text-on-tertiary-fixed'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    {req.replies.length === 0 ? (
                      <p className="text-xs text-on-surface-variant bg-surface-container-low px-3.5 py-2.5 rounded-lg">
                        Waiting for nearby retailers to respond...
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {req.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              rep.selectedByCustomer
                                ? 'bg-secondary-container/60 border-primary-container'
                                : 'bg-surface-container-low border-outline-variant/60'
                            }`}
                          >
                            <div>
                              <p className="font-headline font-bold text-sm text-on-surface">
                                {rep.storeName}{' '}
                                <span className="text-xs font-normal text-on-surface-variant">
                                  ({rep.distanceKm} km)
                                </span>
                              </p>
                              <p className="text-xs text-on-surface-variant mt-0.5">
                                {rep.message} •{' '}
                                <span className="font-semibold text-on-surface tabular-nums">
                                  Qty: {rep.availableQty}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-headline font-extrabold text-base text-primary tabular-nums">
                                ₹{rep.quotedPrice}
                              </span>
                              {rep.selectedByCustomer ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Selected
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSelectReply(req.id, rep.id)}
                                  className="px-3.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-xs font-semibold"
                                >
                                  Select Quote
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB 4: MY ORDERS */}
        {tab === 'orders' && (
          <section className="space-y-4">
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              My Neighbourhood Orders
            </h1>
            {orders.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center text-sm text-on-surface-variant">
                You haven&apos;t placed an order yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-surface-variant">
                      <div>
                        <h2 className="font-headline font-bold text-base text-on-surface">
                          {order.storeName}
                        </h2>
                        <p className="text-xs text-on-surface-variant tabular-nums">
                          {order.orderCode} • {order.mode} • {order.address}
                        </p>
                        <p className="text-[11px] font-semibold text-primary-container mt-1 tabular-nums">
                          Payment: {order.paymentMethod} ({order.paymentStatus})
                          {order.paymentReference ? ` · Ref ${order.paymentReference}` : ''}
                          {order.coinsRedeemed > 0
                            ? ` · Used ${order.coinsRedeemed} Coins (-₹${order.coinsRedeemed})`
                            : ''}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          ORDER_STATUS_BADGE[order.status]
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-sm">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex justify-between">
                          <span>
                            <strong>{item.qty}x</strong> {item.productName} ({item.variant})
                          </span>
                          <span className="font-medium tabular-nums">₹{item.lineTotal}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between pt-3 border-t border-surface-variant">
                      <div>
                        <span className="text-xs text-on-surface-variant">Total</span>
                        <p className="font-headline text-lg font-extrabold text-primary tabular-nums">
                          ₹{order.total}
                        </p>
                      </div>
                      {order.status === 'Completed' && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold tabular-nums">
                          <Coins className="w-3.5 h-3.5" />+{order.pointsEarned} Loyalty Coins
                        </span>
                      )}
                      {order.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order.id)}
                          className="px-3.5 py-2 rounded-lg border border-error text-error hover:bg-error-container text-xs font-bold"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 5: LOYALTY PASSPORT */}
        {tab === 'loyalty' && loyalty && (
          <section className="space-y-6">
            {voucherBanner && (
              <div className="p-4 rounded-xl bg-primary-container text-on-primary font-headline font-bold text-sm flex items-center justify-between">
                <span>{voucherBanner}</span>
                <button
                  type="button"
                  onClick={() => setVoucherBanner(null)}
                  className="text-xs underline"
                >
                  Close
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2 bg-primary-container text-on-primary rounded-xl p-6 flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-on-primary-container font-semibold">
                    Loyalty Coins Balance (1 Coin = ₹1)
                  </p>
                  <p className="font-headline text-4xl font-extrabold mt-1 tabular-nums">
                    {loyalty.pointsBalance} Coins (₹{loyalty.pointsBalance})
                  </p>
                  <p className="text-xs text-primary-fixed mt-1">
                    Min ₹50 order = 1 Coin · ₹15,000+ single order = +100 Bonus Coins
                  </p>
                </div>
                <Award className="w-12 h-12 text-tertiary-fixed-dim" />
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant font-medium">
                  Completed Local Spend
                </p>
                <p className="font-headline text-2xl font-bold text-on-surface mt-2 tabular-nums">
                  ₹{loyalty.completedSpend}
                </p>
              </div>
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
                <p className="text-xs text-on-surface-variant font-medium">
                  Earned / Redeemed
                </p>
                <p className="font-headline text-2xl font-bold text-on-surface mt-2 tabular-nums">
                  {loyalty.totalEarned} / {loyalty.totalRedeemed}
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-headline text-xl font-bold text-on-surface mb-4">
                Redeem Local Rewards
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {loyalty.rewards.map((rew) => {
                  const canAfford = loyalty.pointsBalance >= rew.pointsCost;
                  return (
                    <div
                      key={rew.id}
                      className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <span className="inline-block px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-xs font-bold tabular-nums mb-2">
                          {rew.pointsCost} Coins (₹{rew.discountValue})
                        </span>
                        <h3 className="font-headline font-bold text-base text-on-surface">
                          {rew.title}
                        </h3>
                        <p className="text-xs text-on-surface-variant mt-1">
                          {rew.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleRedeem(rew.id)}
                        className="w-full py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-sm font-bold disabled:bg-surface-container disabled:text-on-surface-variant disabled:cursor-not-allowed"
                      >
                        {canAfford
                          ? 'Redeem Reward'
                          : `Need ${rew.pointsCost - loyalty.pointsBalance} more pts`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
              <h2 className="font-headline text-lg font-bold text-on-surface mb-3">
                Points Ledger
              </h2>
              {loyalty.ledger.length === 0 ? (
                <p className="text-sm text-on-surface-variant">No transactions yet.</p>
              ) : (
                <ul className="divide-y divide-outline-variant/50 text-sm">
                  {loyalty.ledger.map((entry) => (
                    <li
                      key={entry.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-on-surface">{entry.description}</p>
                        <p className="text-xs text-on-surface-variant">
                          {new Date(entry.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          entry.pointsDelta >= 0 ? 'text-secondary-deep' : 'text-tertiary'
                        }`}
                      >
                        {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta}{' '}
                        Coins
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* TAB: GROUP DEALS */}
        {tab === 'deals' && (
          <CustomerGroupDealsTab
            deals={groupDeals}
            defaultAddress={deliveryAddress}
            onChanged={refreshCore}
            onToast={showToast}
          />
        )}

        {/* TAB: PROMOS, SAVED & HISTORY */}
        {tab === 'saved' && (
          <CustomerSavedAndPromosTab
            savedOverview={savedOverview}
            eligiblePromotions={eligiblePromos}
            onRemoveSaved={async (pid) => {
              const updated = await api.removeSavedProduct(pid);
              setSavedOverview(updated);
            }}
            onAddToCart={(pid) => void handleAddToCart(pid)}
            onRerunSearch={(q) => {
              setSearch(q);
              setTab('shop');
            }}
            onClearHistory={async () => {
              await api.clearRecentSearches();
              await refreshCore();
            }}
          />
        )}

        {/* TAB 6: FEEDBACK (CUSTOMER END) */}
        {tab === 'feedback' && (
          <section className="space-y-4">
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              Customer Experience Feedback
            </h1>
            <FeedbackSection
              role="customer"
              overview={feedback}
              onUpdated={setFeedback}
            />
          </section>
        )}
      </main>

      <BrandFooter />

      {compareAnchor && (
        <CompareModal
          initialQuery={compareAnchor.query}
          anchorProductId={compareAnchor.productId}
          regionFilter={regionFilter}
          localityFilter={localityFilter}
          onClose={() => setCompareAnchor(null)}
          onAddToCart={(pid) => void handleAddToCart(pid)}
        />
      )}

      {callStoreProduct && (
        <CallStoreModal
          product={callStoreProduct}
          onClose={() => setCallStoreProduct(null)}
          onCallbackSent={(msg) => showToast('ok', msg)}
        />
      )}
    </div>
  );
}
