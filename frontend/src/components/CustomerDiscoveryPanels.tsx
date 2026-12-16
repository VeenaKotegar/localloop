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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-primary-container" />
            <div>
              <h2 className="font-headline font-bold text-lg text-on-surface">
                Compare Neighbourhood Offers
              </h2>
              <p className="text-xs text-on-surface-variant">
                Live API prices &amp; shelf stock with exact variant labelling
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-container"
            aria-label="Close comparison"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-outline-variant flex flex-wrap items-center gap-3 bg-surface/50">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Compare item (e.g. Rice, Oil, Coffee)..."
            className="flex-1 min-w-[12rem] px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs"
          />
          <select
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as 'lowest_price' | 'nearest' | 'highest_stock' | 'rating')
            }
            className="px-3 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-medium"
          >
            <option value="lowest_price">Sort: Lowest Price</option>
            <option value="nearest">Sort: Nearest Store</option>
            <option value="highest_stock">Sort: Highest Stock</option>
            <option value="rating">Sort: Store Rating</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={includeOutOfStock}
              onChange={(e) => setIncludeOutOfStock(e.target.checked)}
              className="rounded border-outline-variant text-primary-container"
            />
            <span>Include Out-of-Stock</span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-on-surface-variant">Comparing live store inventory...</p>
          ) : error ? (
            <p className="text-sm text-error">{error}</p>
          ) : !data || data.items.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No matching store offers found. Try a broader item keyword or include out-of-stock listings.
            </p>
          ) : (
            <div className="space-y-3">
              {data.items.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-outline-variant bg-surface-container-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-headline font-bold text-sm text-on-surface">
                        {item.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          item.isExactVariantMatch
                            ? 'bg-secondary-container text-primary-container'
                            : 'bg-amber-soft text-tertiary'
                        }`}
                      >
                        {item.variantLabel}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-on-surface">
                        <Store className="w-3.5 h-3.5 text-primary-container" />
                        {item.storeName}
                      </span>
                      <span>· {item.storeLocality} ({item.distanceKm} km)</span>
                      <span className="inline-flex items-center gap-0.5 text-amber font-bold">
                        <Star className="w-3 h-3 fill-amber" />
                        {item.storeRating.toFixed(1)}
                      </span>
                    </p>
                    <p className="text-[11px] text-on-surface-variant tabular-nums">
                      {item.isOutOfStock ? 'OUT OF STOCK' : `${item.availableStock} available`} ·
                      Pickup &amp; Delivery · Updated{' '}
                      {new Date(item.updatedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right tabular-nums">
                      <p className="font-headline text-lg font-extrabold text-primary">
                        ₹{item.price}
                      </p>
                      {item.mrp > item.price && (
                        <p className="text-[11px] text-on-surface-variant line-through">
                          MRP ₹{item.mrp}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={item.isOutOfStock}
                      onClick={() => onAddToCart(item.id)}
                      className="px-3.5 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold disabled:bg-surface-container disabled:text-on-surface-variant"
                    >
                      {item.isOutOfStock ? 'Unavailable' : '+ Add'}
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
}

export function ReverseSearchPanel({
  regionFilter,
  localityFilter,
  onAddToCart,
  onFallbackToFindIt,
}: ReverseSearchPanelProps) {
  const [open, setOpen] = useState(false);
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
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-primary-container transition-colors"
      >
        <Camera className="w-4 h-4" />
        <span>Search by Photo</span>
      </button>
    );
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-primary-container" />
          <h3 className="font-headline font-bold text-sm text-on-surface">
            Reverse Search / Photo Lookup
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-semibold text-on-surface-variant hover:underline"
        >
          Close
        </button>
      </div>

      <p className="text-xs text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-lg">
        Local Metadata Adapter (no external AI Vision key configured): matches uploaded photo filenames/keywords safely and lets you confirm exact store stock or fall back to Find It For Me.
      </p>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleFileChange}
          className="text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-secondary-container file:text-primary-container file:font-semibold"
        />
        <input
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Optional hint/barcode (e.g. coffee, rice, 500ml)"
          className="px-3 py-2 rounded-xl border border-outline-variant bg-surface text-xs"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold disabled:opacity-60"
        >
          {busy ? 'Matching...' : 'Find Matching Local Items'}
        </button>
      </form>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {result && (
        <div className="space-y-3 pt-2 border-t border-outline-variant/60">
          <p className="text-xs font-medium text-on-surface">{result.message}</p>
          {result.uploadedImageUrl && (
            <img
              src={resolveMediaUrl(result.uploadedImageUrl)}
              alt="Uploaded lookup reference"
              className="w-20 h-20 object-cover rounded-lg border border-outline-variant"
            />
          )}
          {result.candidates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {result.candidates.map((cand) => (
                <div
                  key={cand.id}
                  className="p-3 rounded-xl border border-outline-variant bg-surface-container-low/50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-secondary-container text-primary-container text-[10px] font-bold mb-1">
                      {cand.confidenceLabel}
                    </span>
                    <p className="font-semibold text-xs text-on-surface truncate">
                      {cand.name} ({cand.variant})
                    </p>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {cand.storeName} · ₹{cand.price}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cand.isOutOfStock}
                    onClick={() => onAddToCart(cand.id)}
                    className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-bold disabled:opacity-50"
                  >
                    + Add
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
              className="px-3.5 py-2 rounded-xl bg-tertiary-container text-on-tertiary text-xs font-bold"
            >
              Broadcast via Find It For Me →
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-primary-container" />
            <h3 className="font-headline font-bold text-base text-on-surface">
              Call {product.storeName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-container"
            aria-label="Close call dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {product.storePhone ? (
            <div className="p-4 rounded-xl bg-secondary-container/60 border border-secondary-fixed-dim flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  Verified Store Phone
                </p>
                <p className="font-headline text-lg font-extrabold text-primary-container tabular-nums">
                  {product.storePhone}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-secondary-deep" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <a
                  href={`tel:${product.storePhone}`}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-primary-container text-on-primary text-xs font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Dial</span>
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-on-surface-variant">
              This shop has not listed a public phone number. Use Callback Request or Find It For Me below.
            </p>
          )}

          <form onSubmit={handleRequestCallback} className="space-y-3 pt-2 border-t border-outline-variant/50">
            <label className="block text-xs font-semibold text-on-surface-variant">
              Prefer the store to call you back?
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-outline-variant bg-surface text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-xs font-bold disabled:opacity-60"
            >
              {busy ? 'Sending...' : 'Request Store Callback'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
