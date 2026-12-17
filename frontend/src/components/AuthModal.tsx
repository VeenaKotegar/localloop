import { useEffect, useState, type FormEvent } from 'react';
import { Gift, ShieldCheck, ShoppingBasket, Store, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import type {
  AuthResponse,
  PaymentMethod,
  ReferralValidationView,
  Region,
  StoreCategory,
  SubscriptionPlan,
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
  const { t, tf, regionLabel, categoryLabel } = useI18n();
  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(
    initialRole === 'developer' ? 'login' : initialMode,
  );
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
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState('free-starter');
  const [planPayMethod, setPlanPayMethod] =
    useState<Extract<PaymentMethod, 'UPI' | 'Credit Card' | 'Debit Card'>>('UPI');
  const [upiId, setUpiId] = useState('shopowner@okicici');
  const [cardLast4, setCardLast4] = useState('4242');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'retailer' || mode !== 'register' || plans.length > 0) {
      return;
    }
    let cancelled = false;
    api
      .listSubscriptionPlans()
      .then((list) => {
        if (!cancelled) setPlans(list);
      })
      .catch(() => {
        // fallback remains free-starter
      });
    return () => {
      cancelled = true;
    };
  }, [role, mode, plans.length]);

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
        const chosenPlan = plans.find((p) => p.code === selectedPlanCode);
        const isPaidPlan = Boolean(chosenPlan && chosenPlan.price > 0);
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
          planCode: selectedPlanCode,
          paymentMethod: isPaidPlan ? planPayMethod : undefined,
          paymentDetails: isPaidPlan
            ? planPayMethod === 'UPI'
              ? { upiId: upiId.trim() }
              : {
                  cardHolder: cardHolder.trim() || name.trim(),
                  cardLast4: cardLast4.trim(),
                  expiry: cardExpiry.trim(),
                }
            : undefined,
        });
      }
      onSuccess(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to authenticate');
    } finally {
      setBusy(false);
    }
  }

  const chosenPlan = plans.find((p) => p.code === selectedPlanCode);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl overflow-hidden my-6">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-variant bg-surface-container-low">
          <div className="flex items-center gap-2">
            {role === 'customer' ? (
              <ShoppingBasket className="w-5 h-5 text-primary-container" />
            ) : role === 'developer' ? (
              <ShieldCheck className="w-5 h-5 text-primary-container" />
            ) : (
              <Store className="w-5 h-5 text-tertiary-container" />
            )}
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {role === 'developer'
                ? t.devSub.landingSignInBtn
                : mode === 'login'
                  ? role === 'customer'
                    ? t.auth.customerSignIn
                    : t.auth.retailerSignIn
                  : role === 'customer'
                    ? t.auth.customerSignUp
                    : t.auth.retailerSignUp}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Role switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-surface-container">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                role === 'customer'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.feedback.customerRole}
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
              {t.feedback.shopOwnerRole}
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('developer');
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                role === 'developer'
                  ? 'bg-primary-container text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.devSub.roleLabel}
            </button>
          </div>

          {/* Mode switch */}
          {role !== 'developer' && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">
                {mode === 'login' ? t.auth.signInTab : t.auth.registerTab}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError(null);
                }}
                className="font-semibold text-primary-container hover:underline"
              >
                {mode === 'login' ? t.auth.registerTab : t.auth.signInTab}
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t.auth.fullName}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ananya Ramesh"
                className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                {t.auth.phone}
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
                {t.auth.pinLabel}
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
                  {t.auth.region}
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
                      {regionLabel(r)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                    {t.auth.pincode}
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
                    {t.auth.locality}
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
                    <span>{t.auth.inviteCodeLabel}</span>
                  </label>
                  <input
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder={t.auth.invitePlaceholder}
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
                        {t.auth.shopName}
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
                        {t.auth.category}
                      </label>
                      <select
                        value={storeCategory}
                        onChange={(e) => setStoreCategory(e.target.value as StoreCategory)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {categoryLabel(c)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                      {t.retailer.offerBannerLabel}
                    </label>
                    <input
                      value={offer}
                      onChange={(e) => setOffer(e.target.value)}
                      placeholder="5% off"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:ring-2 focus:ring-primary-container"
                    />
                  </div>

                  {plans.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant space-y-2.5">
                      <div>
                        <p className="text-xs font-bold text-on-surface">
                          {t.devSub.signupPlanTitle}
                        </p>
                        <p className="text-[11px] text-on-surface-variant">
                          {t.devSub.signupPlanHint}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                        {plans.map((p) => {
                          const isSelected = selectedPlanCode === p.code;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedPlanCode(p.code)}
                              className={`text-left p-2.5 rounded-lg border transition-colors ${
                                isSelected
                                  ? 'border-primary-container bg-secondary-container/60'
                                  : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-primary-container uppercase">
                                  {p.durationYears >= 1
                                    ? tf(t.devSub.yearsLabel, { count: p.durationYears })
                                    : p.billingPeriod}
                                </span>
                                {p.discountPercent > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-tertiary-fixed text-tertiary text-[10px] font-bold">
                                    {tf(t.devSub.saveBadge, { pct: p.discountPercent })}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-on-surface mt-0.5 truncate">
                                {p.name}
                              </p>
                              <p className="text-xs font-extrabold text-primary tabular-nums">
                                ₹{p.price.toLocaleString('en-IN')}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {chosenPlan && chosenPlan.price > 0 && (
                        <div className="pt-2 border-t border-outline-variant/70 space-y-2">
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['UPI', 'Credit Card', 'Debit Card'] as const).map((pm) => (
                              <button
                                key={pm}
                                type="button"
                                onClick={() => setPlanPayMethod(pm)}
                                className={`py-1.5 rounded-md text-[11px] font-semibold ${
                                  planPayMethod === pm
                                    ? 'bg-primary-container text-on-primary'
                                    : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant'
                                }`}
                              >
                                {pm}
                              </button>
                            ))}
                          </div>
                          {planPayMethod === 'UPI' ? (
                            <input
                              required
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              placeholder="retailer@okicici"
                              className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs"
                            />
                          ) : (
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                required
                                value={cardHolder}
                                onChange={(e) => setCardHolder(e.target.value)}
                                placeholder={t.auth.fullName}
                                className="px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs"
                              />
                              <input
                                required
                                maxLength={4}
                                value={cardLast4}
                                onChange={(e) => setCardLast4(e.target.value)}
                                placeholder="4242"
                                className="px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs tabular-nums"
                              />
                              <input
                                required
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                placeholder="12/28"
                                className="px-2.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs tabular-nums"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {mode === 'login' && (
            <p className="text-[11px] text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-lg">
              {t.auth.demoHint}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-primary-container hover:bg-primary text-on-primary font-headline font-bold text-sm transition-colors disabled:opacity-60"
          >
            {busy
              ? t.auth.submittingBtn
              : mode === 'login'
              ? t.auth.signInBtn
              : role === 'customer'
              ? t.auth.createCustomerBtn
              : t.auth.createShopBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
