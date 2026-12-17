import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bot,
  Check,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { isIndianLanguageCode, useI18n } from '../i18n';
import {
  extractTranscriptFromEvent,
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  mergeVoiceTranscript,
  type SpeechRecognitionInstance,
} from '../utils/speech';
import type {
  AuthUser,
  ChatbotProductMatch,
  ChatbotSuggestion,
  Region,
} from '../types';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  suggestions?: ChatbotSuggestion[];
  matchedProducts?: ChatbotProductMatch[];
}

interface ChatbotWidgetProps {
  user: AuthUser | null;
  onCartUpdated?: () => void;
  onOpenCart?: () => void;
}

function renderFormattedText(text: string, isCustomer: boolean) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={lineIdx} className="block">
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong
                key={partIdx}
                className={`font-semibold ${isCustomer ? 'text-zinc-950' : 'text-on-surface'}`}
              >
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={partIdx}>{part}</span>;
        })}
      </span>
    );
  });
}

export function ChatbotWidget({ user, onCartUpdated, onOpenCart }: ChatbotWidgetProps) {
  const { lang, languageMeta, languages, setLang, t, tf, regionLabel } = useI18n();
  const [open, setOpen] = useState(false);
  const [regionScope, setRegionScope] = useState<Region | 'All'>('All');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [addedProductIds, setAddedProductIds] = useState<Record<string, boolean>>({});
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceBaseDraftRef = useRef<string>('');
  const userKeyRef = useRef<string>('');
  const speechSupported = isSpeechRecognitionSupported();

  const stopVoiceCapture = useRef(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors when already stopped
      }
      recognitionRef.current = null;
    }
    setListening(false);
  });

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup abort errors
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open && listening) {
      stopVoiceCapture.current();
    }
  }, [open, listening]);

  useEffect(() => {
    const nextUserKey = `${user?.sub ?? 'guest'}:${user?.role ?? 'guest'}`;
    const isSameUser = userKeyRef.current === nextUserKey;
    userKeyRef.current = nextUserKey;

    const greeting =
      user?.role === 'retailer'
        ? tf(t.chatbot.greetRetailer, { name: user.name })
        : tf(t.chatbot.greetCustomer, { namePart: user ? ` ${user.name}` : '' });

    const retailerSuggestions: ChatbotSuggestion[] = [
      {
        label: t.chatbot.sugNextMonth,
        query:
          lang === 'en-IN'
            ? 'What is my order prediction for next month?'
            : t.chatbot.sugNextMonth,
      },
      {
        label: t.chatbot.sugLowStock,
        query:
          lang === 'en-IN' ? 'Check low stock alerts in my store' : t.chatbot.sugLowStock,
      },
      {
        label: t.chatbot.sugFeedback,
        query:
          lang === 'en-IN' ? 'What is our customer feedback rating?' : t.chatbot.sugFeedback,
      },
      {
        label: t.chatbot.sugCoins,
        query: lang === 'en-IN' ? 'How do Loyalty Coins work?' : t.chatbot.sugCoins,
      },
    ];

    const guestSuggestions: ChatbotSuggestion[] = [
      {
        label: t.chatbot.sugCoins,
        query: lang === 'en-IN' ? 'How do Loyalty Coins work?' : t.chatbot.sugCoins,
      },
      {
        label: t.chatbot.sugPayments,
        query:
          lang === 'en-IN'
            ? 'What payment gateway options are supported?'
            : t.chatbot.sugPayments,
      },
      {
        label: t.chatbot.sugCityRural,
        query:
          lang === 'en-IN'
            ? 'Show stores in Bangalore City and Bengaluru Rural'
            : t.chatbot.sugCityRural,
      },
      {
        label: t.chatbot.sugCoffee,
        query: lang === 'en-IN' ? 'Find coffee in stock' : t.chatbot.sugCoffee,
      },
    ];

    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      sender: 'bot',
      text: greeting,
      suggestions: user?.role === 'retailer' ? retailerSuggestions : guestSuggestions,
    };

    if (!isSameUser) {
      setMessages([welcomeMessage]);
      setAddedProductIds({});
      setCartNotice(null);
    } else {
      setMessages((prev) =>
        prev.length === 0
          ? [welcomeMessage]
          : prev.map((m) => (m.id === 'welcome' ? welcomeMessage : m)),
      );
    }
  }, [user?.sub, user?.role, user?.name, lang, t, tf]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, cartNotice]);

  async function sendQuery(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed || busy) return;

    if (listening) {
      stopVoiceCapture.current();
    }
    setVoiceNotice(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);
    setCartNotice(null);

    try {
      const res = await api.askChatbot({
        message: trimmed,
        region: regionScope,
        language: lang,
      });
      if (res.switchLanguage && isIndianLanguageCode(res.switchLanguage) && res.switchLanguage !== lang) {
        setLang(res.switchLanguage);
      }
      const botMsg: ChatMessage = {
        id: `b-${Date.now()}`,
        sender: 'bot',
        text: res.reply,
        suggestions: res.suggestions,
        matchedProducts: res.matchedProducts,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'bot',
          text:
            err instanceof ApiError
              ? err.message
              : 'Assistant could not reach the live marketplace right now.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleChatAddToCart(item: ChatbotProductMatch) {
    if (!user) {
      setCartNotice(t.chatbot.signInRequired);
      return;
    }
    if (user.role !== 'customer') {
      setCartNotice(t.chatbot.switchCustomer);
      return;
    }
    if (item.stock <= 0 || addingProductId === item.id) return;

    setAddingProductId(item.id);
    setCartNotice(null);
    try {
      await api.addToCart(item.id, 1);
      setAddedProductIds((prev) => ({ ...prev, [item.id]: true }));
      onCartUpdated?.();
      setCartNotice(tf(t.chatbot.addedNotice, { name: item.name }));
    } catch (err) {
      setCartNotice(
        err instanceof ApiError ? err.message : 'Could not add item to your basket.',
      );
    } finally {
      setAddingProductId(null);
    }
  }

  function handleToggleVoice() {
    if (listening) {
      stopVoiceCapture.current();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice(t.chatbot.voiceUnsupported);
      return;
    }
    setVoiceNotice(null);
    voiceBaseDraftRef.current = input;
    try {
      const recognition = new Ctor();
      recognition.lang = languageMeta.speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setListening(true);
      };
      recognition.onresult = (event) => {
        const { transcript } = extractTranscriptFromEvent(event);
        if (transcript) {
          setInput(mergeVoiceTranscript(voiceBaseDraftRef.current, transcript));
        }
      };
      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice(t.chatbot.voiceDenied);
        } else if (event.error === 'no-speech') {
          setVoiceNotice(t.chatbot.voiceNoSpeech);
        }
        setListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setVoiceNotice(t.chatbot.voiceUnsupported);
      setListening(false);
      recognitionRef.current = null;
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuery(input);
  }

  const isCustomer = user?.role === 'customer';
  const showCartActions = user === null || user.role === 'customer';

  return (
    <div
      className={`fixed right-4 sm:right-5 z-40 flex flex-col items-end ${
        isCustomer ? 'bottom-16 sm:bottom-5' : 'bottom-5'
      }`}
    >
      {open && (
        <div
          className={`mb-3 w-[calc(100vw-2rem)] sm:w-96 h-[29rem] rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
            isCustomer
              ? 'bg-white border border-zinc-200'
              : 'bg-surface-container-lowest border border-outline-variant'
          }`}
        >
          <div
            className={`px-4 py-3 text-white flex items-center justify-between ${
              isCustomer ? 'bg-zinc-950' : 'bg-primary-container text-on-primary'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  isCustomer ? 'bg-emerald-600/20 text-emerald-400' : 'bg-on-primary/15'
                }`}
              >
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <p className="font-headline font-bold text-sm leading-tight">
                  {t.chatbot.title}
                </p>
                <p className="text-[11px] opacity-85">{t.chatbot.subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                aria-label={t.common.languageLabel}
                value={lang}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isIndianLanguageCode(next)) {
                    if (listening) stopVoiceCapture.current();
                    setLang(next);
                  }
                }}
                className="px-1.5 py-1 rounded-md text-[10px] font-semibold bg-white/15 text-white border border-white/25 focus:outline-none cursor-pointer"
              >
                {languages.map((opt) => (
                  <option key={opt.code} value={opt.code} className="text-on-surface bg-surface-container-lowest">
                    {opt.nativeName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className={`px-3 py-2 border-b flex items-center justify-between gap-2 text-[11px] ${
              isCustomer
                ? 'bg-zinc-50 border-zinc-200'
                : 'bg-surface-container-low border-outline-variant'
            }`}
          >
            <span className={`font-semibold ${isCustomer ? 'text-zinc-500' : 'text-on-surface-variant'}`}>
              {t.chatbot.regionScope}
            </span>
            <div className="flex items-center gap-1">
              {(['All', 'Bangalore City', 'Bengaluru Rural'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegionScope(r)}
                  className={`px-2 py-0.5 rounded-full font-semibold transition-colors ${
                    regionScope === r
                      ? isCustomer
                        ? 'bg-zinc-950 text-white'
                        : 'bg-primary-container text-on-primary'
                      : isCustomer
                        ? 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-100'
                        : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container'
                  }`}
                >
                  {r === 'All'
                    ? t.chatbot.scopeAll
                    : r === 'Bangalore City'
                      ? t.chatbot.scopeCity
                      : t.chatbot.scopeRural}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={scrollRef}
            className={`flex-1 overflow-y-auto p-3.5 space-y-3 ${
              isCustomer ? 'bg-zinc-50/70' : 'bg-surface/60'
            }`}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? isCustomer
                        ? 'bg-zinc-950 text-white rounded-br-sm'
                        : 'bg-primary-container text-on-primary rounded-br-sm'
                      : isCustomer
                        ? 'bg-white border border-zinc-200 text-zinc-700 rounded-bl-sm shadow-sm'
                        : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.sender === 'user' ? msg.text : renderFormattedText(msg.text, isCustomer)}
                </div>

                {msg.matchedProducts && msg.matchedProducts.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {msg.matchedProducts.map((p) => {
                      const isAdded = Boolean(addedProductIds[p.id]);
                      const isAdding = addingProductId === p.id;
                      const outOfStock = p.stock <= 0;
                      return (
                        <div
                          key={p.id}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-[11px] ${
                            isCustomer
                              ? 'bg-white border-zinc-200'
                              : 'bg-surface-container-lowest border-outline-variant'
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`font-semibold truncate ${
                                isCustomer ? 'text-zinc-950' : 'text-on-surface'
                              }`}
                            >
                              {p.name}
                            </p>
                            <p
                              className={`truncate ${
                                isCustomer ? 'text-zinc-500' : 'text-on-surface-variant'
                              }`}
                            >
                              {p.storeName} · {regionLabel(p.storeRegion)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right tabular-nums">
                              <p
                                className={`font-bold ${
                                  isCustomer ? 'text-zinc-950' : 'text-primary-container'
                                }`}
                              >
                                ₹{p.price}
                              </p>
                              <p
                                className={`text-[10px] font-semibold ${
                                  outOfStock
                                    ? 'text-zinc-400'
                                    : isCustomer
                                      ? 'text-emerald-700'
                                      : 'text-secondary-deep'
                                }`}
                              >
                                {outOfStock
                                  ? t.common.out
                                  : tf(t.common.leftCount, { count: p.stock })}
                              </p>
                            </div>
                            {showCartActions && (
                              <button
                                type="button"
                                disabled={outOfStock || isAdding}
                                onClick={() => void handleChatAddToCart(p)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-45 ${
                                  isAdded
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                              >
                                {isAdded ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>{t.chatbot.added}</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" />
                                    <span>{isAdding ? '...' : t.chatbot.addToCart}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.suggestions.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => void sendQuery(s.query)}
                        disabled={busy}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                          isCustomer
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80'
                            : 'bg-secondary-container/80 hover:bg-secondary-container text-on-secondary-fixed'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs ${
                  isCustomer
                    ? 'bg-white border-zinc-200 text-zinc-500'
                    : 'bg-surface-container-lowest border-outline-variant text-on-surface-variant'
                }`}
              >
                <span>{t.chatbot.checking}</span>
              </div>
            )}
          </div>

          {cartNotice && (
            <div className="px-3 py-1.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-2 text-[11px] text-emerald-800 font-medium">
              <span className="truncate">{cartNotice}</span>
              {isCustomer && onOpenCart && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCart();
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline shrink-0"
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span>{t.chatbot.viewCart}</span>
                </button>
              )}
            </div>
          )}

          {(listening || voiceNotice) && (
            <div
              className={`px-3 py-1.5 border-t flex items-center justify-between gap-2 text-[11px] font-medium ${
                listening
                  ? 'bg-tertiary-fixed text-tertiary border-tertiary-fixed-dim'
                  : 'bg-error-container/60 text-on-error-container border-outline-variant'
              }`}
            >
              <span className="truncate">
                {listening
                  ? tf(t.chatbot.voiceListening, { lang: languageMeta.nativeName })
                  : voiceNotice}
              </span>
              {listening && (
                <button
                  type="button"
                  onClick={() => stopVoiceCapture.current()}
                  className="font-bold underline shrink-0"
                >
                  {t.chatbot.voiceStop}
                </button>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className={`p-2.5 border-t flex items-center gap-1.5 ${
              isCustomer
                ? 'border-zinc-200 bg-white'
                : 'border-outline-variant bg-surface-container-lowest'
            }`}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.chatbot.placeholder}
              className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 ${
                isCustomer
                  ? 'border-zinc-200 bg-zinc-50 focus:bg-white focus:ring-emerald-500'
                  : 'border-outline-variant bg-surface focus:ring-primary-container'
              }`}
            />
            <button
              type="button"
              disabled={!speechSupported || busy}
              onClick={handleToggleVoice}
              title={
                !speechSupported
                  ? t.chatbot.voiceUnsupported
                  : listening
                    ? t.chatbot.voiceStop
                    : t.chatbot.voiceStart
              }
              aria-label={listening ? t.chatbot.voiceStop : t.chatbot.voiceStart}
              className={`p-2 rounded-xl border transition-colors disabled:opacity-45 ${
                listening
                  ? 'bg-error text-on-primary border-error animate-pulse'
                  : isCustomer
                    ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-200'
                    : 'bg-surface-container-low hover:bg-surface-container text-on-surface border-outline-variant'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label={t.chatbot.sendAria}
              className={`p-2 rounded-xl text-white transition-colors disabled:opacity-50 ${
                isCustomer
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-primary-container hover:bg-primary text-on-primary'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full font-headline font-bold text-xs sm:text-sm shadow-lg hover:shadow-xl transition-all ${
          isCustomer
            ? 'bg-zinc-950 hover:bg-zinc-800 text-white border border-zinc-800'
            : 'bg-primary-container hover:bg-primary text-on-primary'
        }`}
      >
        <MessageCircle className={`w-4 h-4 ${isCustomer ? 'text-emerald-400' : ''}`} />
        <span>{open ? t.chatbot.launcherHide : t.chatbot.launcherAsk}</span>
      </button>
    </div>
  );
}
