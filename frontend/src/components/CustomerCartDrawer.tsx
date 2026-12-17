import { useState } from 'react';
import {
  Banknote,
  Coins,
  CreditCard,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import type {
  CartSummary,
  OrderMode,
  PaymentMethod,
  ReceivedReferralView,
  ReferralValidationView,
} from '../types';

const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'COD',
];

interface CustomerCartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartSummary;
  busyProductId: string | null;
  onUpdateQty: (productId: string, nextQty: number) => void;
  checkoutMode: OrderMode;
  onChangeMode: (mode: OrderMode) => void;
  deliveryAddress: string;
  onChangeDeliveryAddress: (val: string) => void;
  availableCoins: number;
  maxCoinsUsable: number;
  useCoins: boolean;
  onToggleUseCoins: (checked: boolean) => void;
  coinsApplied: number;
  onChangeCoinsInput: (val: number) => void;
  hasEligibleFirstOrder: boolean;
  userReferralCode: string | null;
  receivedReferral: ReceivedReferralView | null;
  checkoutReferralCode: string;
  onChangeCheckoutReferralCode: (val: string) => void;
  paymentMethod: PaymentMethod;
  onChangePaymentMethod: (pm: PaymentMethod) => void;
  upiId: string;
  onChangeUpiId: (val: string) => void;
  cardHolder: string;
  onChangeCardHolder: (val: string) => void;
  cardLast4: string;
  onChangeCardLast4: (val: string) => void;
  cardExpiry: string;
  onChangeCardExpiry: (val: string) => void;
  deliveryFeeTotal: number;
  netPayable: number;
  projectedEarnedCoins: number;
  placingOrder: boolean;
  onPlaceOrder: () => void;
}

export function CustomerCartDrawer({
  open,
  onClose,
  cart,
  busyProductId,
  onUpdateQty,
  checkoutMode,
  onChangeMode,
  deliveryAddress,
  onChangeDeliveryAddress,
  availableCoins,
  maxCoinsUsable,
  useCoins,
  onToggleUseCoins,
  coinsApplied,
  onChangeCoinsInput,
  hasEligibleFirstOrder,
  userReferralCode,
  receivedReferral,
  checkoutReferralCode,
  onChangeCheckoutReferralCode,
  paymentMethod,
  onChangePaymentMethod,
  upiId,
  onChangeUpiId,
  cardHolder,
  onChangeCardHolder,
  cardLast4,
  onChangeCardLast4,
  cardExpiry,
  onChangeCardExpiry,
  deliveryFeeTotal,
  netPayable,
  projectedEarnedCoins,
  placingOrder,
  onPlaceOrder,
}: CustomerCartDrawerProps) {
  const { t, tf, paymentLabel } = useI18n();
  const [referralCheck, setReferralCheck] = useState<ReferralValidationView | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);

  if (!open) return null;

  const estimatedInviteCoins =
    netPayable >= 200 ? 200 : Math.max(0, Math.floor(netPayable));
  const estimatedInviteValue = (estimatedInviteCoins / 10).toFixed(
    estimatedInviteCoins % 10 === 0 ? 0 : 1,
  );
  const coinsDiscount = coinsApplied / 10;
  const hasLinkedInvite = Boolean(
    receivedReferral && receivedReferral.status === 'Registered',
  );
  const hasAppliedInvite =
    hasLinkedInvite || (referralCheck?.valid && checkoutReferralCode.trim().length > 0);

  async function handleCheckInvite() {
    const clean = checkoutReferralCode.trim().toUpperCase();
    if (!clean) {
      setReferralCheck(null);
      return;
    }
    if (userReferralCode && clean === userReferralCode.toUpperCase()) {
      setReferralCheck({
        valid: false,
        code: clean,
        referrerName: null,
        maxBonusCoins: 200,
        message: t.cart.ownCodeError,
      });
      return;
    }
    setCheckingCode(true);
    try {
      const res = await api.validateReferralCode(clean);
      setReferralCheck(res);
      if (res.valid) {
        onChangeCheckoutReferralCode(res.code);
      }
    } catch (err) {
      setReferralCheck({
        valid: false,
        code: clean,
        referrerName: null,
        maxBonusCoins: 200,
        message: err instanceof ApiError ? err.message : 'Unable to check invite code',
      });
    } finally {
      setCheckingCode(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Split-Store Cart Drawer"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-zinc-200 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-4 py-3 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-headline font-bold text-sm text-zinc-950">
                {t.cart.title}
              </h2>
              <p className="text-[11px] text-zinc-500 tabular-nums">
                {cart.totalItems === 1
                  ? t.shop.basketItemsOne
                  : tf(t.shop.basketItemsMany, { count: cart.totalItems })}{' '}
                · {cart.stores.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-950"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {cart.stores.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-zinc-100 text-zinc-400 mx-auto flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <p className="font-headline font-bold text-sm text-zinc-900">
                {t.cart.emptyTitle}
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                {t.cart.emptyDesc}
              </p>
            </div>
          ) : (
            <>
              {/* Store-Grouped Line Items */}
              <div className="space-y-2.5">
                {cart.stores.map((group) => (
                  <div
                    key={group.storeId}
                    className="p-3 rounded-xl bg-zinc-50/80 border border-zinc-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-zinc-200/60 pb-1.5">
                      <span className="font-headline font-bold text-xs text-zinc-900">
                        {group.storeName}
                      </span>
                      <span className="font-bold text-xs text-zinc-950 tabular-nums">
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
                            <p className="font-medium text-zinc-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-zinc-500 tabular-nums">
                              ₹{item.price} each
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={busyProductId === item.productId}
                              onClick={() => onUpdateQty(item.productId, item.qty - 1)}
                              className="w-6 h-6 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 hover:bg-zinc-100"
                              aria-label="Decrease cart item"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-bold text-zinc-950 tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              disabled={
                                busyProductId === item.productId ||
                                item.qty >= item.availableStock
                              }
                              onClick={() => onUpdateQty(item.productId, item.qty + 1)}
                              className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center hover:bg-emerald-700 disabled:opacity-40"
                              aria-label="Increase cart item"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, 0)}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded-md ml-0.5"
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
              </div>

              {/* Fulfillment Mode */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-zinc-100 border border-zinc-200/70">
                  {(['Pickup', 'Delivery'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeMode(m)}
                      className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        checkoutMode === m
                          ? 'bg-white text-zinc-950 shadow-sm border border-zinc-200/70'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {m === 'Pickup' ? t.common.pickup : `${t.common.delivery} (+₹25)`}
                    </button>
                  ))}
                </div>

                {checkoutMode === 'Delivery' && (
                  <input
                    value={deliveryAddress}
                    onChange={(e) => onChangeDeliveryAddress(e.target.value)}
                    placeholder={t.cart.addressPlaceholder}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
              </div>

              {/* 1st-Order Invite Code Bonus (Up to 200 Coins) */}
              {hasEligibleFirstOrder && (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                      <Gift className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t.cart.inviteTitle}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold tabular-nums">
                      {t.cart.inviteUpTo}
                    </span>
                  </div>

                  {hasLinkedInvite && receivedReferral ? (
                    <p className="text-[11px] font-semibold text-emerald-800">
                      {t.loyalty.joinedVia}{' '}
                      <code className="font-bold">{receivedReferral.codeUsed}</code> (
                      {receivedReferral.referrerName}) —{' '}
                      <strong>
                        +{estimatedInviteCoins} {t.loyalty.coinsSuffix} (₹{estimatedInviteValue})
                      </strong>
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={checkoutReferralCode}
                          onChange={(e) => {
                            onChangeCheckoutReferralCode(e.target.value.toUpperCase());
                            setReferralCheck(null);
                          }}
                          placeholder={t.cart.invitePlaceholder}
                          maxLength={32}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <button
                          type="button"
                          disabled={checkingCode || !checkoutReferralCode.trim()}
                          onClick={() => void handleCheckInvite()}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                          {checkingCode ? t.cart.checking : t.common.apply}
                        </button>
                      </div>
                      {referralCheck && (
                        <p
                          className={`text-[11px] font-medium ${
                            referralCheck.valid ? 'text-emerald-800' : 'text-rose-600'
                          }`}
                        >
                          {referralCheck.valid
                            ? `${referralCheck.code} — +${estimatedInviteCoins} ${t.loyalty.coinsSuffix} (₹${estimatedInviteValue})`
                            : referralCheck.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Loyalty Coins Redemption */}
              {availableCoins > 0 && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCoins}
                        disabled={maxCoinsUsable < 10}
                        onChange={(e) => onToggleUseCoins(e.target.checked)}
                        className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-40"
                      />
                      <Coins className="w-3.5 h-3.5 text-amber-600" />
                      <span>{t.cart.useCoinsLabel}</span>
                    </label>
                    <span className="text-[11px] font-bold text-amber-800 tabular-nums">
                      {tf(t.cart.availFormat, { count: availableCoins })}
                    </span>
                  </div>
                  {maxCoinsUsable < 10 ? (
                    <p className="text-[11px] text-amber-800">
                      {availableCoins < 10
                        ? tf(t.cart.collectMoreCoins, { count: 10 - availableCoins })
                        : t.cart.addMinItemCoins}
                    </p>
                  ) : (
                    useCoins && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-zinc-600 tabular-nums">
                          <span>{t.cart.applyCoinsStep}</span>
                          <span className="font-bold text-emerald-700">
                            {tf(t.cart.coinsDiscountFormat, {
                              coins: coinsApplied,
                              discount: coinsDiscount,
                            })}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={maxCoinsUsable}
                          step={10}
                          value={coinsApplied}
                          onChange={(e) => onChangeCoinsInput(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Payment Gateway */}
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  {t.cart.paymentMethodLabel}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const Icon =
                      pm === 'UPI' ? Wallet : pm === 'COD' ? Banknote : CreditCard;
                    return (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => onChangePaymentMethod(pm)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition-colors ${
                          paymentMethod === pm
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{paymentLabel(pm)}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'UPI' && (
                  <input
                    value={upiId}
                    onChange={(e) => onChangeUpiId(e.target.value)}
                    placeholder={t.cart.upiPlaceholder}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}

                {(paymentMethod === 'Credit Card' ||
                  paymentMethod === 'Debit Card') && (
                  <div className="space-y-2">
                    <input
                      value={cardHolder}
                      onChange={(e) => onChangeCardHolder(e.target.value)}
                      placeholder={t.cart.cardHolderPlaceholder}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={cardLast4}
                        onChange={(e) =>
                          onChangeCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder={t.cart.cardLast4Placeholder}
                        maxLength={4}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        value={cardExpiry}
                        onChange={(e) => onChangeCardExpiry(e.target.value.slice(0, 5))}
                        placeholder={t.cart.cardExpiryPlaceholder}
                        maxLength={5}
                        className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'COD' && (
                  <p className="text-[11px] text-zinc-500 bg-zinc-50 border border-zinc-200/70 px-3 py-2 rounded-lg">
                    Pay cash or scan QR at counter pickup or doorstep delivery.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Bill Summary & Checkout CTA */}
        {cart.stores.length > 0 && (
          <div className="p-4 border-t border-zinc-200 bg-zinc-50/90 space-y-2.5">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-zinc-600 tabular-nums">
                <span>{t.cart.itemsTotal}</span>
                <span>₹{cart.totalPayable}</span>
              </div>
              {deliveryFeeTotal > 0 && (
                <div className="flex justify-between text-zinc-600 tabular-nums">
                  <span>{tf(t.cart.deliveryFee, { count: cart.stores.length })}</span>
                  <span>+₹{deliveryFeeTotal}</span>
                </div>
              )}
              {coinsApplied > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold tabular-nums">
                  <span>{tf(t.cart.loyaltyDiscount, { count: coinsApplied })}</span>
                  <span>-₹{coinsDiscount}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 border-t border-zinc-200/80">
                <span className="font-semibold text-zinc-900">
                  {tf(t.cart.netPayable, { method: paymentLabel(paymentMethod) })}
                </span>
                <span className="font-headline text-lg font-extrabold text-zinc-950 tabular-nums">
                  ₹{netPayable}
                </span>
              </div>
              <p className="text-[11px] text-amber-700 font-medium tabular-nums">
                {projectedEarnedCoins > 0
                  ? `${tf(t.cart.earnSummary, { coins: projectedEarnedCoins })}${
                      netPayable >= 15000 ? t.cart.bonusTag : ''
                    }`
                  : t.cart.spendMinToEarn}
                {hasAppliedInvite && estimatedInviteCoins > 0
                  ? tf(t.cart.inviteBonusSuffix, { coins: estimatedInviteCoins })
                  : ''}
              </p>
            </div>

            <button
              type="button"
              disabled={placingOrder}
              onClick={onPlaceOrder}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-headline font-bold text-sm transition-colors disabled:opacity-60"
            >
              {placingOrder
                ? tf(t.cart.authorizing, { method: paymentLabel(paymentMethod) })
                : paymentMethod === 'COD'
                  ? tf(t.cart.placeCodBtn, { amount: netPayable })
                  : tf(t.cart.payViaBtn, {
                      amount: netPayable,
                      method: paymentLabel(paymentMethod),
                    })}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
