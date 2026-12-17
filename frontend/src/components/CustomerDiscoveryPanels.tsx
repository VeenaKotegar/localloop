import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Check,
  Copy,
  Phone,
  Scale,
  Star,
  Store,
  X,
} from 'lucide-react';
import { api, ApiError, resolveMediaUrl } from '../api/client';
import { useI18n } from '../i18n';
import type {
  Product,
  ProductComparisonView,
  Region,
  ReverseSearchView,
} from '../types';

interface CompareModalProps {
  initialQuery: string;
  anchorProductId?: string;
  regionFilter: Region | 'All';
  localityFilter: string;
  onClose: () => void;
  onAddToCart: (productId: string) => void;
}

export function CompareModal({
  initialQuery,
  anchorProductId,
  regionFilter,
  localityFilter,
  onClose,
  onAddToCart,
}: CompareModalProps) {
  const { t, tf } = useI18n();
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState<'lowest_price' | 'nearest' | 'highest_stock' | 'rating'>(
    'lowest_price',
  );
  const [includeOutOfStock, setIncludeOutOfStock] = useState(false);
  const [data, setData] = useState<ProductComparisonView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .compareProducts({
        search: query.trim() || undefined,
        productId: anchorProductId,
        region: regionFilter,
        locality: localityFilter,
        includeOutOfStock,
        sort,
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Unable to compare products');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, anchorProductId, regionFilter, localityFilter, includeOutOfStock, sort]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[86vh] bg-white border border-zinc-200 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-headline font-bold text-sm text-zinc-950">
                {t.discovery.compareTitle}
              </h2>
              <p className="text-[11px] text-zinc-500">
                {t.discovery.compareSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-zinc-200 flex flex-wrap items-center gap-2 bg-white">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.discovery.comparePlaceholder}
            className="flex-1 min-w-[11rem] px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <select
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as 'lowest_price' | 'nearest' | 'highest_stock' | 'rating')
            }
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700"
          >
            <option value="lowest_price">{t.discovery.sortLowest}</option>
            <option value="nearest">{t.discovery.sortNearest}</option>
            <option value="highest_stock">{t.discovery.sortStock}</option>
            <option value="rating">{t.discovery.sortRating}</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeOutOfStock}
              onChange={(e) => setIncludeOutOfStock(e.target.checked)}
              className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>{t.discovery.showOutOfStock}</span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 bg-zinc-50/50">
          {loading ? (
            <p className="text-xs text-zinc-500 py-4 text-center">{t.discovery.comparingWait}</p>
          ) : error ? (
            <p className="text-xs text-rose-600 font-medium">{error}</p>
          ) : !data || data.items.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">
              {t.discovery.compareEmpty}
            </p>
          ) : (
            <div className="space-y-2">
              {data.items.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-zinc-200/90 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="font-headline font-bold text-xs sm:text-sm text-zinc-950">
                        {item.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                          item.isExactVariantMatch
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                        }`}
                      >
                        {item.variantLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-zinc-800">
                        <Store className="w-3 h-3 text-emerald-600" />
                        {item.storeName}
                      </span>
                      <span>· {item.storeLocality} ({item.distanceKm} km)</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        {item.storeRating.toFixed(1)}
                      </span>
                    </p>
                    <p className="text-[10px] text-zinc-400 tabular-nums">
                      {item.isOutOfStock
                        ? t.common.outOfStock
                        : tf(t.common.leftCount, { count: item.availableStock })}{' '}
                      · {t.common.pickup} &amp; {t.common.delivery}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right tabular-nums">
                      <p className="font-headline text-sm font-extrabold text-zinc-950">
                        ₹{item.price}
                      </p>
                      {item.mrp > item.price && (
                        <p className="text-[10px] text-zinc-400 line-through">
                          MRP ₹{item.mrp}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={item.isOutOfStock}
                      onClick={() => onAddToCart(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:bg-zinc-100 disabled:text-zinc-400 transition-colors"
                    >
                      {item.isOutOfStock ? t.common.out : t.common.add}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ReverseSearchPanelProps {
  regionFilter: Region | 'All';
  localityFilter: string;
  onAddToCart: (productId: string) => void;
  onFallbackToFindIt: (keyword: string) => void;
  isOpen?: boolean;
  onToggleOpen?: (nextOpen: boolean) => void;
}

export function ReverseSearchPanel({
  regionFilter,
  localityFilter,
  onAddToCart,
  onFallbackToFindIt,
  isOpen,
  onToggleOpen,
}: ReverseSearchPanelProps) {
  const { t } = useI18n();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isOpen !== undefined ? isOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onToggleOpen) onToggleOpen(next);
    else setInternalOpen(next);
  };

  const [file, setFile] = useState<File | undefined>(undefined);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReverseSearchView | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setFile(f);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file && !hint.trim()) {
      setError('Upload a photo or enter a product keyword/barcode hint.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.reverseSearch({
        file,
        hint: hint.trim() || undefined,
        region: regionFilter,
        locality: localityFilter,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Photo search failed');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    if (isOpen !== undefined) return null;
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 transition-colors"
      >
        <Camera className="w-3.5 h-3.5 text-emerald-600" />
        <span>{t.shop.photoSearchAria}</span>
      </button>
    );
  }

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-3.5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-emerald-600" />
          <h3 className="font-headline font-bold text-xs sm:text-sm text-zinc-950">
            {t.discovery.photoTitle}
          </h3>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-zinc-100 text-[10px] font-medium text-zinc-500">
            {t.discovery.localAdapter}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-semibold text-zinc-500 hover:text-zinc-900"
        >
          {t.common.close}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleFileChange}
          className="text-xs text-zinc-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border file:border-zinc-200 file:bg-zinc-50 file:text-zinc-800 file:font-semibold"
        />
        <input
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder={t.discovery.hintPlaceholder}
          className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
        >
          {busy ? t.discovery.matchingBtn : t.discovery.matchBtn}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

      {result && (
        <div className="space-y-2.5 pt-2 border-t border-zinc-100">
          <div className="flex items-center gap-3">
            {result.uploadedImageUrl && (
              <img
                src={resolveMediaUrl(result.uploadedImageUrl)}
                alt="Uploaded lookup reference"
                className="w-12 h-12 object-cover rounded-lg border border-zinc-200 shrink-0"
              />
            )}
            <p className="text-xs font-medium text-zinc-700">{result.message}</p>
          </div>
          {result.candidates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {result.candidates.map((cand) => (
                <div
                  key={cand.id}
                  className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold mb-0.5">
                      {cand.confidenceLabel}
                    </span>
                    <p className="font-semibold text-xs text-zinc-900 truncate">
                      {cand.name} ({cand.variant})
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate tabular-nums">
                      {cand.storeName} · ₹{cand.price}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cand.isOutOfStock}
                    onClick={() => onAddToCart(cand.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-40"
                  >
                    {t.common.add}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                onFallbackToFindIt(result.extractedKeywords.join(' ') || hint.trim())
              }
              className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-bold"
            >
              {t.discovery.askViaFindIt}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface CallStoreModalProps {
  product: Product;
  onClose: () => void;
  onCallbackSent: (msg: string) => void;
}

export function CallStoreModal({
  product,
  onClose,
  onCallbackSent,
}: CallStoreModalProps) {
  const { t, tf } = useI18n();
  const [notes, setNotes] = useState(`Enquiring about ${product.name} (${product.variant})`);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleCopy() {
    if (!product.storePhone) return;
    try {
      await navigator.clipboard.writeText(product.storePhone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback ignored cleanly
    }
  }

  async function handleRequestCallback(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.requestPhoneCallback({
        storeId: product.storeId,
        notes: notes.trim(),
      });
      onCallbackSent(`Callback requested from ${product.storeName}!`);
      onClose();
    } catch {
      onCallbackSent('Could not submit callback request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-600" />
            <h3 className="font-headline font-bold text-sm text-zinc-950">
              {tf(t.discovery.callPrefix, { store: product.storeName })}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-200/60"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {product.storePhone ? (
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                  {t.discovery.verifiedPhone}
                </p>
                <p className="font-headline text-base font-extrabold text-zinc-950 tabular-nums">
                  {product.storePhone}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? t.common.copied : t.common.copy}</span>
                </button>
                <a
                  href={`tel:${product.storePhone}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t.common.dial}</span>
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              {t.discovery.noPublicPhone}
            </p>
          )}

          <form onSubmit={handleRequestCallback} className="space-y-2.5 pt-2 border-t border-zinc-100">
            <label className="block text-xs font-semibold text-zinc-700">
              {t.discovery.callbackLabel}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold disabled:opacity-60"
            >
              {busy ? t.discovery.sendingBtn : t.discovery.requestCallbackBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
