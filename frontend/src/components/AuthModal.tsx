import { useEffect, useState, type FormEvent } from 'react';
import { Gift, ShoppingBasket, Store, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type {
  AuthResponse,
  ReferralValidationView,
  Region,
  StoreCategory,
  UserRole,
} from '../types';

interface AuthModalProps {
  initialRole: UserRole;
  initialMode: 'login' | 'register';
  initialInviteCode?: string;
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}

const CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

const REGIONS: readonly Region[] = ['Bangalore City', 'Bengaluru Rural'];

export function AuthModal({
  initialRole,
  initialMode,
  initialInviteCode,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [region, setRegion] = useState<Region>('Bangalore City');
  const [pincode, setPincode] = useState('560038');
  const [locality, setLocality] = useState('Indiranagar, Bangalore City');
  const [pin, setPin] = useState('');
  const [referralCode, setReferralCode] = useState(initialInviteCode ?? '');
  const [referralCheck, setReferralCheck] = useState<ReferralValidationView | null>(null);
  const [storeName, setStoreName] = useState('');
  const [storeCategory, setStoreCategory] = useState<StoreCategory>('Grocery');
  const [offer, setOffer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const clean = referralCode.trim();
    if (mode !== 'register' || role !== 'customer' || clean.length < 4) {
      setReferralCheck(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .validateReferralCode(clean)
        .then((res) => {
          if (!cancelled) setReferralCheck(res);
        })
        .catch(() => {
          if (!cancelled) setReferralCheck(null);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [referralCode, mode, role]);

  function handleRegionSelect(next: Region) {
    setRegion(next);
    if (next === 'Bengaluru Rural') {
      if (pincode === '560038') setPincode('562110');
      if (locality === 'Indiranagar, Bangalore City') {
        setLocality('Devanahalli, Bengaluru Rural');
      }
    } else {
      if (pincode === '562110') setPincode('560038');
      if (locality === 'Devanahalli, Bengaluru Rural') {
        setLocality('Indiranagar, Bangalore City');
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let res: AuthResponse;
      if (mode === 'login') {
        res = await api.login({ phone: phone.trim(), pin: pin.trim(), role });
      } else if (role === 'customer') {
        res = await api.registerCustomer({
          name: name.trim(),
          phone: phone.trim(),
          pincode: pincode.trim(),
          locality: locality.trim(),
          region,
          pin: pin.trim(),
          referralCode: referralCode.trim() || undefined,
        });
      } else {
        res = await api.registerRetailer({
          name: name.trim(),
          phone: phone.trim(),
          pincode: pincode.trim(),
          locality: locality.trim(),
          region,
          pin: pin.trim(),
          storeName: storeName.trim(),
          storeCategory,
          offer: offer.trim() || undefined,
        });
      }
      onSuccess(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-variant bg-surface-container-low">
          <div className="flex items-center gap-2">
            {role === 'customer' ? (
              <ShoppingBasket className="w-5 h-5 text-primary-container" />
            ) : (
              <Store className="w-5 h-5 text-tertiary-container" />
            )}
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {mode === 'login' ? 'Sign In' : role === 'customer' ? 'Create Customer Account' : 'Register Neighbourhood Shop'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Role switch */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-surface-container">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                role === 'customer'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => setRole('retailer')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                role === 'retailer'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Shop Owner
            </button>
          </div>

          {/* Mode switch */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">
              {mode === 'login' ? 'New to LOCALLOOP?' : 'Already registered?'}
            </span>
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
              }}
              className="font-semibold text-primary-container hover:underline"
            >
              {mode === 'login' ? 'Create an account' : 'Sign in instead'}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Full Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya Ramesh"
                className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                10-Digit Phone
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876500001"
                pattern="[0-9]{10}"
                className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                4-12 Digit PIN
              </label>
              <input
                required
                type="password"
                minLength={4}
                maxLength={12}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="1234"
                className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                  Bengaluru Service Region
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {REGIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRegionSelect(r)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                        region === r
                          ? 'border-primary-container bg-secondary-container text-primary-container'
                          : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Postal Pincode
                  </label>
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    pattern="[0-9]{6}"
                    placeholder="560038"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    Neighbourhood / Locality
                  </label>
                  <input
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Indiranagar, Bangalore City"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                </div>
              </div>

              {role === 'customer' && (
                <div className="p-3 rounded-lg bg-secondary-container/40 border border-secondary-fixed-dim space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Gift className="w-3.5 h-3.5 text-tertiary" />
                    <span>Invite / Referral Code (optional — get up to 200 Coins on 1st order)</span>
                  </label>
                  <input
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder="e.g. LOOP-KARTHIK"
                    maxLength={32}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-mono uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-primary-container"
                  />
                  {referralCheck && (
                    <p
                      className={`text-[11px] font-medium ${
                        referralCheck.valid ? 'text-secondary-deep' : 'text-error'
                      }`}
                    >
                      {referralCheck.message}
                    </p>
                  )}
                </div>
              )}

              {role === 'retailer' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                        Shop Name
                      </label>
                      <input
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="Annai Grocery & Co."
                        className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                        Category
                      </label>
                      <select
                        value={storeCategory}
                        onChange={(e) => setStoreCategory(e.target.value as StoreCategory)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      Welcome Offer (optional)
                    </label>
                    <input
                      value={offer}
                      onChange={(e) => setOffer(e.target.value)}
                      placeholder="e.g. 5% off morning staples"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {mode === 'login' && (
            <p className="text-[11px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-lg">
              Demo credentials: Customer <code className="font-semibold">9876500001</code> / PIN{' '}
              <code className="font-semibold">1234</code> • Retailer{' '}
              <code className="font-semibold">9876500002</code> / PIN{' '}
              <code className="font-semibold">1234</code>
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm transition-colors disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
              ? `Sign In as ${role === 'customer' ? 'Customer' : 'Shop Owner'}`
              : role === 'customer'
              ? 'Register & Start Shopping'
              : 'Register Shop & Open Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
