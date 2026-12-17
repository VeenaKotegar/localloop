import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Flame,
  Gift,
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
  Share2,
  ShoppingBag,
  ShoppingBasket,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { BrandFooter, BrandHeader } from '../components/BrandHeader';
import { CustomerCartDrawer } from '../components/CustomerCartDrawer';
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
import { useI18n } from '../i18n';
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
  Pending: 'bg-amber-50 text-amber-700 border border-amber-200',
  Accepted: 'bg-sky-50 text-sky-700 border border-sky-200',
  Ready: 'bg-violet-50 text-violet-700 border border-violet-200',
  Completed: 'bg-emerald-600 text-white',
  Rejected: 'bg-rose-50 text-rose-700 border border-rose-200',
  Cancelled: 'bg-zinc-100 text-zinc-600 border border-zinc-200',
};

interface CustomerDashboardProps {
  user: AuthUser;
  summary: MarketplaceSummary | null;
  onLogout: () => void;
  cartRefreshToken?: number;
  openCartSignal?: number;
}

export function CustomerDashboard({
  user,
  summary,
  onLogout,
  cartRefreshToken = 0,
  openCartSignal = 0,
}: CustomerDashboardProps) {
  const { t, tf, categoryLabel, statusLabel, paymentLabel } = useI18n();
  const [tab, setTab] = useState<CustomerTab>('shop');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | StoreCategory>('All');
  const [regionFilter, setRegionFilter] = useState<'All' | Region>('All');
  const [localityFilter, setLocalityFilter] = useState<string>('All');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [photoSearchOpen, setPhotoSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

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
  const [checkoutReferralCode, setCheckoutReferralCode] = useState('');
  const [copiedInvite, setCopiedInvite] = useState<'code' | 'link' | null>(null);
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
  }, [refreshCore, cartRefreshToken]);

  useEffect(() => {
    if (openCartSignal > 0) {
      setCartOpen(true);
    }
  }, [openCartSignal]);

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
        savedProductIds.has(productId) ? 'Removed from saved items' : 'Saved to shortlist',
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
      showToast('ok', `Saved search "${clean}"`);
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
      showToast('ok', 'Added item to basket');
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
    Math.floor(availableCoins / 10) * 10,
    Math.floor(cart.totalPayable) * 10,
  );
  const coinsApplied = useCoins
    ? Math.min(
        Math.max(0, Math.floor(coinsToUseInput / 10) * 10),
        maxCoinsUsable,
      )
    : 0;
  const coinsDiscount = coinsApplied / 10;
  const deliveryFeeTotal =
    checkoutMode === 'Delivery' ? cart.stores.length * 25 : 0;
  const netPayable = Math.max(
    0,
    Math.round((cart.totalPayable + deliveryFeeTotal - coinsDiscount) * 100) / 100,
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
        referralCode: checkoutReferralCode.trim() || undefined,
      });
      setUseCoins(false);
      setCoinsToUseInput(0);
      setCheckoutReferralCode('');
      setCartOpen(false);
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

  async function handleCopyInvite(kind: 'code' | 'link') {
    const code = loyalty?.referralCode || user.referralCode;
    if (!code) return;
    const text =
      kind === 'code'
        ? code
        : `Join LOCALLOOP using my invite code ${code} (${window.location.origin}/?invite=${encodeURIComponent(
            code,
          )}) to get up to 200 Coins on your 1st order!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(kind);
      setTimeout(() => setCopiedInvite(null), 1800);
    } catch {
      showToast('ok', text);
    }
  }

  const storeOfDay = summary?.storeOfTheDay;

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-950">
      <BrandHeader
        variant="slim"
        onLogoClick={() => setTab('shop')}
        leftBadge={
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 border border-zinc-200/80 text-[11px] font-medium text-zinc-700">
            <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600 shrink-0" />
            <span className="font-bold text-zinc-950">{t.common.quick}</span>
            <span className="text-zinc-300">|</span>
            <MapPin className="w-3 h-3 text-zinc-500 shrink-0" />
            <span className="truncate max-w-[11rem]">
              {user.locality} · {user.pincode}
            </span>
          </div>
        }
        centerSlot={
          <div className="hidden lg:flex flex-1 max-w-md items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.shop.searchPlaceholder}
                className="w-full pl-8 pr-14 py-1.5 rounded-lg bg-zinc-100/80 border border-zinc-200/90 text-xs text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {search.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="p-0.5 text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (tab !== 'shop') setTab('shop');
                    setPhotoSearchOpen((prev) => !prev);
                  }}
                  aria-label={t.shop.photoSearchAria}
                  title={t.shop.photoSearchAria}
                  className={`p-1 rounded-md transition-colors ${
                    photoSearchOpen
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-500 hover:bg-zinc-200/70 hover:text-emerald-700'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {search.trim() && (
              <button
                type="button"
                onClick={() => void handleSaveSearchTerm()}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700"
              >
                {t.shop.saveSearch}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompareAnchor({ query: search.trim() })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-800 shrink-0"
            >
              <Scale className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t.shop.compare}</span>
            </button>
          </div>
        }
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => setTab('loyalty')}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-bold tabular-nums hover:bg-amber-100/70 transition-colors"
            >
              <Coins className="w-3.5 h-3.5 text-amber-600" />
              <span>{loyalty?.pointsBalance ?? 0}</span>
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold tabular-nums transition-colors shadow-sm"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{cart.totalItems}</span>
              {cart.totalItems > 0 && (
                <>
                  <span className="text-emerald-200">·</span>
                  <span>₹{cart.totalPayable}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-medium text-zinc-700 transition-colors"
              title={`${t.common.logout} (${user.name})`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{t.common.logout}</span>
            </button>
          </>
        }
        subNav={
          <nav className="bg-white border-t border-zinc-100">
            <div className="max-w-7xl mx-auto px-3 sm:px-5 flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  ['shop', t.customerNav.shop, ShoppingBasket],
                  ['radar', t.customerNav.radar, Radar],
                  ['deals', `${t.customerNav.deals} (${groupDeals.length})`, Users],
                  ['saved', t.customerNav.saved, Bookmark],
                  ['find', t.customerNav.find, Megaphone],
                  ['orders', `${t.customerNav.orders} (${orders.length})`, ReceiptText],
                  ['loyalty', t.customerNav.loyalty, Award],
                  ['feedback', t.customerNav.feedback, MessageSquare],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-2 text-xs whitespace-nowrap flex items-center gap-1.5 border-b-2 transition-colors ${
                    tab === id
                      ? 'font-bold text-zinc-950 border-emerald-600'
                      : 'font-medium text-zinc-500 border-transparent hover:text-zinc-900'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${tab === id ? 'text-emerald-600' : ''}`} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </nav>
        }
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-3.5 space-y-3.5">
        {toast && (
          <div
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-3 border ${
              toast.kind === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <span>{toast.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {cart.totalItems > 0 && toast.kind === 'ok' && (
                <button
                  type="button"
                  onClick={() => {
                    setToast(null);
                    setCartOpen(true);
                  }}
                  className="font-bold underline text-emerald-700"
                >
                  {t.common.viewBasket}
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="font-bold opacity-70 hover:opacity-100"
              >
                {t.common.dismiss}
              </button>
            </div>
          </div>
        )}

        {/* Mobile & Tablet Omnibar (< lg) */}
        {(tab === 'shop' || tab === 'radar') && (
          <div className="lg:hidden flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.shop.mobileSearchPlaceholder}
                className="w-full pl-8 pr-8 py-2 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear mobile search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (tab !== 'shop') setTab('shop');
                setPhotoSearchOpen((prev) => !prev);
              }}
              aria-label="Photo search"
              className={`p-2 rounded-lg border text-xs ${
                photoSearchOpen
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCompareAnchor({ query: search.trim() })}
              className="px-2.5 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-800 flex items-center gap-1"
            >
              <Scale className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">{t.shop.compare}</span>
            </button>
          </div>
        )}

        {/* TAB 1: BLINKIT / ZEPTO SLIM QUICK-COMMERCE SHOP */}
        {tab === 'shop' && (
          <section className="space-y-3">
            {/* Collapsible Reverse / Photo Search Drawer */}
            <ReverseSearchPanel
              isOpen={photoSearchOpen}
              onToggleOpen={setPhotoSearchOpen}
              regionFilter={regionFilter}
              localityFilter={localityFilter}
              onAddToCart={(pid) => void handleAddToCart(pid)}
              onFallbackToFindIt={(kw) => {
                setFindName(kw);
                setTab('find');
              }}
            />

            {/* Single Slim Category + Region/Locality Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 bg-white border border-zinc-200/90 rounded-xl p-2 shadow-sm">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      category === cat
                        ? 'bg-zinc-950 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                    }`}
                  >
                    {categoryLabel(cat)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t md:border-t-0 pt-2 md:pt-0 border-zinc-100">
                {REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => {
                      setRegionFilter(reg);
                      setLocalityFilter('All');
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      regionFilter === reg
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-zinc-50 border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {reg === 'All'
                      ? t.common.allRegions
                      : reg === 'Bangalore City'
                        ? t.common.city
                        : t.common.rural}
                  </button>
                ))}
                <select
                  value={localityFilter}
                  onChange={(e) => setLocalityFilter(e.target.value)}
                  aria-label="Filter by locality"
                  className="px-2 py-1 rounded-md border border-zinc-200 bg-zinc-50 text-[11px] font-semibold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="All">{t.common.allAreas}</option>
                  {localityOptions.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] font-medium text-zinc-400 tabular-nums pl-1">
                  {tf(t.common.itemsCount, { count: products.length })}
                </span>
              </div>
            </div>

            {/* Compact 1-Line Store of the Day Strip */}
            {selectedStoreId ? (
              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
                <div className="text-xs truncate">
                  <span className="text-emerald-700 font-semibold">{t.shop.filteredStore} </span>
                  <span className="font-bold text-zinc-950">
                    {products[0]?.storeName ?? ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStoreId(null)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-950 text-white text-[11px] font-bold shrink-0"
                >
                  {t.shop.showAllShops}
                </button>
              </div>
            ) : (
              storeOfDay && (
                <div className="rounded-xl bg-white border border-zinc-200/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shrink-0">
                      <Flame className="w-3 h-3" />
                      {t.shop.featuredBadge}
                    </span>
                    <span className="font-headline font-bold text-zinc-950 truncate">
                      {storeOfDay.name}
                    </span>
                    {storeOfDay.offer && (
                      <span className="text-emerald-700 font-semibold truncate">
                        · {storeOfDay.offer}
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-400 hidden sm:inline">
                      ({Math.round(storeOfDay.distanceKm * 1000)}m · {storeOfDay.locality})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStoreId(storeOfDay.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0 transition-colors"
                  >
                    {t.shop.shopStore}
                  </button>
                </div>
              )
            )}

            {/* High-Density 2-to-5 Column Blinkit/Zepto Grid */}
            {products.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center space-y-2.5">
                <p className="font-headline font-bold text-base text-zinc-950">
                  {t.shop.emptyTitle}
                </p>
                <p className="text-xs text-zinc-500">
                  {t.shop.emptyDesc}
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
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-950 text-white text-xs font-semibold"
                >
                  {t.shop.resetFilters}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                {products.map((p) => {
                  const inCartQty = cartQtyMap.get(p.id) ?? 0;
                  return (
                    <article
                      key={p.id}
                      className="bg-white rounded-xl border border-zinc-200/90 hover:border-emerald-300/90 p-2.5 flex flex-col justify-between gap-2 shadow-sm transition-colors"
                    >
                      <div className="space-y-2">
                        {/* Image Well */}
                        <div className="relative h-28 sm:h-32 rounded-lg overflow-hidden bg-zinc-50 border border-zinc-100">
                          <img
                            src={resolveMediaUrl(p.imageUrl)}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                          {p.savingsAmount > 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold tabular-nums shadow-sm">
                              {tf(t.common.saveAmount, { amount: p.savingsAmount })}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleToggleSaveProduct(p.id)}
                            aria-label={`Bookmark ${p.name}`}
                            className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-md border flex items-center justify-center backdrop-blur-sm transition-colors ${
                              savedProductIds.has(p.id)
                                ? 'bg-amber-50 border-amber-300 text-amber-600'
                                : 'bg-white/90 border-zinc-200 text-zinc-500 hover:text-zinc-900'
                            }`}
                          >
                            <Bookmark
                              className={`w-3 h-3 ${
                                savedProductIds.has(p.id) ? 'fill-amber-500' : ''
                              }`}
                            />
                          </button>
                          <span
                            className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold tabular-nums backdrop-blur-sm ${
                              p.isOutOfStock
                                ? 'bg-zinc-900/80 text-white'
                                : p.isLowStock
                                  ? 'bg-amber-500/95 text-white'
                                  : 'bg-white/95 text-zinc-700 border border-zinc-200/80'
                            }`}
                          >
                            {p.isOutOfStock
                              ? t.common.outOfStock
                              : p.isLowStock
                                ? tf(t.common.lowCount, { count: p.availableStock })
                                : tf(t.common.leftCount, { count: p.availableStock })}
                          </span>
                        </div>

                        {/* Compact Copy */}
                        <div className="space-y-0.5">
                          <p className="text-[10px] font-medium text-zinc-500 truncate tabular-nums">
                            {p.distanceKm} km · {p.storeName}
                          </p>
                          <h3 className="font-headline text-xs font-bold text-zinc-950 leading-snug line-clamp-2 min-h-[2rem]">
                            {p.name}
                          </h3>
                          <div className="flex items-center justify-between gap-1 pt-0.5">
                            <p className="text-[11px] text-zinc-500 truncate">{p.variant}</p>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setCompareAnchor({ query: p.name, productId: p.id })
                                }
                                aria-label={`Compare ${p.name}`}
                                title={t.shop.compareShopsTitle}
                                className="p-1 rounded text-zinc-400 hover:bg-zinc-100 hover:text-emerald-700"
                              >
                                <Scale className="w-3 h-3" />
                              </button>
                              {p.storePhone && (
                                <button
                                  type="button"
                                  onClick={() => setCallStoreProduct(p)}
                                  aria-label={`Call ${p.storeName}`}
                                  title={tf(t.shop.callStoreTitle, { store: p.storeName })}
                                  className="p-1 rounded text-zinc-400 hover:bg-zinc-100 hover:text-emerald-700"
                                >
                                  <Phone className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Price + Blinkit Stepper Row */}
                      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-zinc-100">
                        <div className="flex flex-col tabular-nums leading-tight">
                          <span className="text-sm font-extrabold text-zinc-950">
                            ₹{p.price}
                          </span>
                          {p.mrp > p.price && (
                            <span className="text-[10px] text-zinc-400 line-through">
                              ₹{p.mrp}
                            </span>
                          )}
                        </div>

                        {p.isOutOfStock ? (
                          <button
                            type="button"
                            disabled
                            className="px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-400 text-[11px] font-semibold cursor-not-allowed"
                          >
                            {t.common.out}
                          </button>
                        ) : inCartQty > 0 ? (
                          <div className="flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-1 py-0.5 shadow-sm">
                            <button
                              type="button"
                              disabled={busyProductId === p.id}
                              onClick={() => handleUpdateCartQty(p.id, inCartQty - 1)}
                              className="p-1 rounded hover:bg-emerald-700"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="min-w-[1.1rem] text-center text-xs font-bold tabular-nums">
                              {inCartQty}
                            </span>
                            <button
                              type="button"
                              disabled={
                                busyProductId === p.id || inCartQty >= p.availableStock
                              }
                              onClick={() => handleUpdateCartQty(p.id, inCartQty + 1)}
                              className="p-1 rounded hover:bg-emerald-700 disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyProductId === p.id}
                            onClick={() => handleAddToCart(p.id)}
                            className="px-3 py-1 rounded-lg border border-emerald-600 bg-emerald-50/70 hover:bg-emerald-600 text-emerald-700 hover:text-white text-xs font-bold transition-colors disabled:opacity-50"
                          >
                            {t.common.add}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Compact Single-Row Quick Find It For Me Bar */}
            <form
              onSubmit={handleQuickFind}
              className="bg-white border border-zinc-200/90 rounded-xl p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm"
            >
              <div className="flex items-center gap-2 shrink-0 px-1">
                <Megaphone className="w-4 h-4 text-emerald-600" />
                <span className="font-headline text-xs font-bold text-zinc-900">
                  {t.shop.missingItem}
                </span>
              </div>
              <input
                value={quickFindText}
                onChange={(e) => setQuickFindText(e.target.value)}
                placeholder={t.shop.quickFindPlaceholder}
                className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white font-semibold text-xs shrink-0 transition-colors"
              >
                {t.shop.askLocalShops}
              </button>
            </form>
          </section>
        )}

        {/* TAB 2: NEARBY STOCK RADAR */}
        {tab === 'radar' && (
          <section className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h1 className="font-headline text-lg font-extrabold text-zinc-950">
                  {t.shop.radarTitle}
                </h1>
                <p className="text-xs text-zinc-500">
                  {t.shop.radarDesc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(reg)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      regionFilter === reg
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {reg === 'All'
                      ? t.common.all
                      : reg === 'Bangalore City'
                        ? t.common.city
                        : t.common.rural}
                  </button>
                ))}
                <div className="relative w-56 hidden lg:block">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t.shop.filterRadarPlaceholder}
                    className="w-full pl-8 pr-3 py-1 rounded-lg bg-white border border-zinc-200 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white border border-zinc-200/90 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-[11px] uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">{t.shop.shopDistanceCol}</th>
                      <th className="px-4 py-2.5 font-semibold">{t.shop.itemCol}</th>
                      <th className="px-4 py-2.5 font-semibold">{t.shop.priceCol}</th>
                      <th className="px-4 py-2.5 font-semibold">{t.shop.stockCol}</th>
                      <th className="px-4 py-2.5 font-semibold text-right">{t.shop.actionCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {radarProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-50/80">
                        <td className="px-4 py-2.5">
                          <p className="font-headline font-bold text-zinc-950">
                            {p.storeName}
                          </p>
                          <p className="text-[11px] text-zinc-500 tabular-nums">
                            {p.distanceKm} km · {p.storeLocality}
                          </p>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-zinc-900">{p.name}</p>
                          <p className="text-[11px] text-zinc-500">
                            {p.variant} · {categoryLabel(p.category)}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 tabular-nums">
                          <span className="font-bold text-zinc-950">₹{p.price}</span>
                          {p.mrp > p.price && (
                            <span className="ml-1.5 text-[11px] text-zinc-400 line-through">
                              ₹{p.mrp}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                              p.isOutOfStock
                                ? 'bg-zinc-100 text-zinc-500'
                                : p.isLowStock
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {p.isOutOfStock
                              ? t.common.out
                              : tf(t.common.leftCount, { count: p.availableStock })}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={p.isOutOfStock || busyProductId === p.id}
                            onClick={() => handleAddToCart(p.id)}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-40"
                          >
                            {p.isOutOfStock ? t.common.out : t.common.add}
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
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <form
              onSubmit={handleCreateFindRequest}
              className="lg:col-span-4 bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm"
            >
              <h2 className="font-headline text-sm font-bold text-zinc-950">
                {t.findIt.title}
              </h2>
              <p className="text-xs text-zinc-500">
                {t.findIt.subtitle}
              </p>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  {t.findIt.itemName}
                </label>
                <input
                  required
                  value={findName}
                  onChange={(e) => setFindName(e.target.value)}
                  placeholder={t.findIt.itemPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  {t.findIt.category}
                </label>
                <select
                  value={findCategory}
                  onChange={(e) => setFindCategory(e.target.value as StoreCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  {t.findIt.notes}
                </label>
                <textarea
                  rows={2}
                  value={findNotes}
                  onChange={(e) => setFindNotes(e.target.value)}
                  placeholder={t.findIt.notesPlaceholder}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-headline font-bold text-xs"
              >
                {t.findIt.submitBtn}
              </button>
            </form>

            <div className="lg:col-span-8 space-y-3">
              <h2 className="font-headline text-base font-bold text-zinc-950">
                {tf(t.findIt.enquiriesTitle, { count: requests.length })}
              </h2>
              {requests.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-xs text-zinc-500">
                  {t.findIt.noEnquiries}
                </div>
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline font-bold text-sm text-zinc-950">
                          {req.itemName}
                        </h3>
                        <p className="text-[11px] text-zinc-500">
                          {categoryLabel(req.category)} · {req.locality}
                          {req.notes ? ` · "${req.notes}"` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          req.status === 'Fulfilled'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {statusLabel(req.status)}
                      </span>
                    </div>

                    {req.replies.length === 0 ? (
                      <p className="text-xs text-zinc-500 bg-zinc-50 px-3 py-2 rounded-lg">
                        {t.findIt.waitingReplies}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {req.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                              rep.selectedByCustomer
                                ? 'bg-emerald-50/70 border-emerald-300'
                                : 'bg-zinc-50/80 border-zinc-200/70'
                            }`}
                          >
                            <div>
                              <p className="font-headline font-bold text-xs text-zinc-950">
                                {rep.storeName}{' '}
                                <span className="text-[11px] font-normal text-zinc-500">
                                  ({rep.distanceKm} km)
                                </span>
                              </p>
                              <p className="text-[11px] text-zinc-600">
                                {rep.message} · {t.findIt.qtyLabel}{' '}
                                <span className="font-semibold text-zinc-900 tabular-nums">
                                  {rep.availableQty}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-headline font-extrabold text-sm text-zinc-950 tabular-nums">
                                ₹{rep.quotedPrice}
                              </span>
                              {rep.selectedByCustomer ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-bold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {t.findIt.selected}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSelectReply(req.id, rep.id)}
                                  className="px-2.5 py-1 rounded-md bg-zinc-950 hover:bg-zinc-800 text-white text-[11px] font-semibold"
                                >
                                  {t.findIt.selectQuote}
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
          <section className="space-y-3.5">
            <h1 className="font-headline text-lg font-extrabold text-zinc-950">
              {tf(t.orders.title, { count: orders.length })}
            </h1>
            {orders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-xs text-zinc-500">
                {t.orders.empty}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-zinc-100">
                        <div className="min-w-0">
                          <h2 className="font-headline font-bold text-sm text-zinc-950 truncate">
                            {order.storeName}
                          </h2>
                          <p className="text-[11px] text-zinc-500 tabular-nums truncate">
                            {order.orderCode} · {order.mode === 'Pickup' ? t.common.pickup : t.common.delivery}
                          </p>
                          <p className="text-[10px] font-semibold text-emerald-700 mt-0.5 tabular-nums">
                            {paymentLabel(order.paymentMethod)} ({paymentLabel(order.paymentStatus)})
                            {order.coinsRedeemed > 0
                              ? tf(t.orders.coinsUsedFormat, {
                                  coins: order.coinsRedeemed,
                                  discount: order.discountAmount,
                                })
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            ORDER_STATUS_BADGE[order.status]
                          }`}
                        >
                          {statusLabel(order.status)}
                        </span>
                      </div>

                      <ul className="space-y-1 text-xs text-zinc-700">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between gap-2">
                            <span className="truncate">
                              <strong className="text-zinc-950">{item.qty}x</strong>{' '}
                              {item.productName} ({item.variant})
                            </span>
                            <span className="font-medium tabular-nums shrink-0">
                              ₹{item.lineTotal}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                      <div>
                        <span className="text-[10px] text-zinc-400">{t.orders.totalPaid}</span>
                        <p className="font-headline text-base font-extrabold text-zinc-950 tabular-nums">
                          ₹{order.total}
                        </p>
                      </div>
                      {order.status === 'Completed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold tabular-nums">
                          <Coins className="w-3 h-3 text-amber-600" />+{order.pointsEarned}
                        </span>
                      )}
                      {order.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order.id)}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold"
                        >
                          {t.orders.cancelBtn}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 5: LOYALTY COINS PASSPORT */}
        {tab === 'loyalty' && loyalty && (
          <section className="space-y-4">
            {voucherBanner && (
              <div className="p-3 rounded-xl bg-emerald-600 text-white font-headline font-bold text-xs flex items-center justify-between">
                <span>{voucherBanner}</span>
                <button
                  type="button"
                  onClick={() => setVoucherBanner(null)}
                  className="underline"
                >
                  {t.common.close}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2 bg-zinc-950 text-white rounded-xl p-4 flex items-center justify-between border border-zinc-800">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                    {t.loyalty.bannerTitle}
                  </p>
                  <p className="font-headline text-2xl sm:text-3xl font-extrabold mt-0.5 tabular-nums">
                    {loyalty.pointsBalance} {t.loyalty.coinsSuffix}{' '}
                    <span className="text-emerald-400">
                      (₹
                      {(loyalty.pointsBalance / 10).toFixed(
                        loyalty.pointsBalance % 10 === 0 ? 0 : 1,
                      )}
                      )
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    {t.loyalty.rulesSummary}
                  </p>
                </div>
                <Award className="w-10 h-10 text-emerald-400 shrink-0" />
              </div>
              <div className="bg-white border border-zinc-200/90 rounded-xl p-4">
                <p className="text-xs text-zinc-500 font-medium">{t.loyalty.completedSpend}</p>
                <p className="font-headline text-2xl font-bold text-zinc-950 mt-1 tabular-nums">
                  ₹{loyalty.completedSpend}
                </p>
              </div>
              <div className="bg-white border border-zinc-200/90 rounded-xl p-4">
                <p className="text-xs text-zinc-500 font-medium">{t.loyalty.earnedRedeemed}</p>
                <p className="font-headline text-2xl font-bold text-zinc-950 mt-1 tabular-nums">
                  {loyalty.totalEarned} / {loyalty.totalRedeemed}
                </p>
              </div>
            </div>

            {/* Send Invite Code & Track Friends */}
            <div className="bg-white border border-zinc-200/90 rounded-xl p-4 space-y-3 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                    <Gift className="w-3 h-3" />
                    <span>{t.loyalty.inviteBadge}</span>
                  </div>
                  <h2 className="font-headline text-sm sm:text-base font-bold text-zinc-950">
                    {t.loyalty.inviteTitle}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {t.loyalty.inviteDescBefore}{' '}
                    <strong>{t.loyalty.inviteDescHighlight}</strong>{' '}
                    {t.loyalty.inviteDescAfter}{' '}
                    <strong>+50 {t.loyalty.coinsSuffix}</strong> (₹5)!
                  </p>
                </div>

                {(loyalty.referralCode || user.referralCode) && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <code className="px-3 py-1.5 rounded-lg bg-zinc-100 border border-zinc-200 font-mono text-xs sm:text-sm font-bold text-zinc-950 tracking-wider">
                      {loyalty.referralCode || user.referralCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('code')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800"
                    >
                      {copiedInvite === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedInvite === 'code' ? t.loyalty.copiedCodeBtn : t.loyalty.copyCodeBtn}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('link')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      {copiedInvite === 'link' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedInvite === 'link' ? t.loyalty.copiedLinkBtn : t.loyalty.sendLinkBtn}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {loyalty.receivedReferral && (
                <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900">
                  {t.loyalty.joinedVia}{' '}
                  <strong>{loyalty.receivedReferral.codeUsed}</strong> ({t.loyalty.fromLabel}{' '}
                  {loyalty.receivedReferral.referrerName}) · {t.loyalty.statusLabel}{' '}
                  <strong className="font-bold">
                    {statusLabel(loyalty.receivedReferral.status)}
                  </strong>
                  {loyalty.receivedReferral.status === 'Awarded'
                    ? tf(t.loyalty.awardedSuffix, {
                        coins: loyalty.receivedReferral.refereeBonusCoins,
                      })
                    : t.loyalty.pendingSuffix}
                </div>
              )}

              {loyalty.invitedReferrals.length > 0 && (
                <div className="border-t border-zinc-100 pt-2.5">
                  <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">
                    {tf(t.loyalty.invitedFriendsTitle, {
                      count: loyalty.invitedReferrals.length,
                    })}
                  </p>
                  <ul className="divide-y divide-zinc-100 text-xs">
                    {loyalty.invitedReferrals.map((ref) => (
                      <li
                        key={ref.id}
                        className="py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-zinc-800">{ref.refereeName}</span>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              ref.status === 'Awarded'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-zinc-100 text-zinc-600'
                            }`}
                          >
                            {statusLabel(ref.status)}
                          </span>
                          <span className="font-bold text-emerald-700">
                            {ref.status === 'Awarded'
                              ? `+${ref.referrerBonusCoins} ${t.loyalty.coinsSuffix}`
                              : t.loyalty.pendingFirstOrder}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div>
              <h2 className="font-headline text-sm font-bold text-zinc-950 mb-2.5">
                {t.loyalty.redeemTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {loyalty.rewards.map((rew) => {
                  const canAfford = loyalty.pointsBalance >= rew.pointsCost;
                  return (
                    <div
                      key={rew.id}
                      className="bg-white border border-zinc-200/90 rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold tabular-nums mb-1.5">
                          {rew.pointsCost} {t.loyalty.coinsSuffix} (₹{rew.discountValue})
                        </span>
                        <h3 className="font-headline font-bold text-sm text-zinc-950">
                          {rew.title}
                        </h3>
                        <p className="text-xs text-zinc-500 mt-0.5">{rew.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleRedeem(rew.id)}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:bg-zinc-100 disabled:text-zinc-400"
                      >
                        {canAfford
                          ? t.loyalty.redeemBtn
                          : tf(t.loyalty.needMoreCoins, {
                              count: rew.pointsCost - loyalty.pointsBalance,
                            })}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-zinc-200/90 rounded-xl p-4">
              <h2 className="font-headline text-sm font-bold text-zinc-950 mb-2">
                {t.loyalty.ledgerTitle}
              </h2>
              {loyalty.ledger.length === 0 ? (
                <p className="text-xs text-zinc-500">No transactions yet.</p>
              ) : (
                <ul className="divide-y divide-zinc-100 text-xs">
                  {loyalty.ledger.map((entry) => (
                    <li
                      key={entry.id}
                      className="py-2 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-zinc-900">{entry.description}</p>
                        <p className="text-[11px] text-zinc-400">
                          {new Date(entry.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`font-bold tabular-nums ${
                          entry.pointsDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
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

        {/* TAB: FEEDBACK */}
        {tab === 'feedback' && (
          <section className="space-y-3">
            <h1 className="font-headline text-lg font-extrabold text-zinc-950">
              {t.feedback.customerTitle}
            </h1>
            <FeedbackSection
              role="customer"
              overview={feedback}
              onUpdated={setFeedback}
              slim
            />
          </section>
        )}
      </main>

      <BrandFooter slim />

      {/* Blinkit/Zepto Sticky Floating Basket Pill */}
      {cart.totalItems > 0 && !cartOpen && (
        <div className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-auto sm:min-w-[21rem] z-30">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl flex items-center justify-between gap-4 transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
              <ShoppingBag className="w-4 h-4" />
              <span>
                {cart.totalItems === 1
                  ? t.shop.basketItemsOne
                  : tf(t.shop.basketItemsMany, { count: cart.totalItems })}
              </span>
              <span className="text-emerald-200">|</span>
              <span>₹{cart.totalPayable}</span>
            </div>
            <span className="font-headline text-xs font-extrabold">
              {t.shop.viewCartPay}
            </span>
          </button>
        </div>
      )}

      {/* Slide-Over Cart & Checkout Drawer */}
      <CustomerCartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        busyProductId={busyProductId}
        onUpdateQty={(pid, qty) => void handleUpdateCartQty(pid, qty)}
        checkoutMode={checkoutMode}
        onChangeMode={setCheckoutMode}
        deliveryAddress={deliveryAddress}
        onChangeDeliveryAddress={setDeliveryAddress}
        availableCoins={availableCoins}
        maxCoinsUsable={maxCoinsUsable}
        useCoins={useCoins}
        onToggleUseCoins={(checked) => {
          setUseCoins(checked);
          setCoinsToUseInput(checked ? maxCoinsUsable : 0);
        }}
        coinsApplied={coinsApplied}
        onChangeCoinsInput={setCoinsToUseInput}
        hasEligibleFirstOrder={loyalty?.hasEligibleFirstOrder ?? false}
        userReferralCode={loyalty?.referralCode ?? user.referralCode ?? null}
        receivedReferral={loyalty?.receivedReferral ?? null}
        checkoutReferralCode={checkoutReferralCode}
        onChangeCheckoutReferralCode={setCheckoutReferralCode}
        paymentMethod={paymentMethod}
        onChangePaymentMethod={setPaymentMethod}
        upiId={upiId}
        onChangeUpiId={setUpiId}
        cardHolder={cardHolder}
        onChangeCardHolder={setCardHolder}
        cardLast4={cardLast4}
        onChangeCardLast4={setCardLast4}
        cardExpiry={cardExpiry}
        onChangeCardExpiry={setCardExpiry}
        deliveryFeeTotal={deliveryFeeTotal}
        netPayable={netPayable}
        projectedEarnedCoins={projectedEarnedCoins}
        placingOrder={placingOrder}
        onPlaceOrder={() => void handlePlaceOrder()}
      />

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
