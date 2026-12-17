import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { api, ApiError } from '../api/client';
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
}

const INITIAL_SUGGESTIONS_GUEST: ChatbotSuggestion[] = [
  { label: 'Loyalty coins rule', query: 'How do Loyalty Coins work?' },
  { label: 'Payment options', query: 'What payment gateway options are supported?' },
  { label: 'Bangalore City & Rural', query: 'Show stores in Bangalore City and Bengaluru Rural' },
  { label: 'Find coffee in stock', query: 'Find coffee in stock' },
];

const INITIAL_SUGGESTIONS_RETAILER: ChatbotSuggestion[] = [
  { label: 'Next month prediction', query: 'What is my order prediction for next month?' },
  { label: 'Low stock alert', query: 'Check low stock alerts in my store' },
  { label: 'Feedback rating', query: 'What is our customer feedback rating?' },
  { label: 'Loyalty coins info', query: 'How do Loyalty Coins work?' },
];

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={lineIdx} className="block">
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-semibold text-on-surface">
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

export function ChatbotWidget({ user }: ChatbotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [regionScope, setRegionScope] = useState<Region | 'All'>('All');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const greeting =
      user?.role === 'retailer'
        ? `Hello ${user.name}! Ask me for your **next-month order prediction**, low-stock alerts, store orders, or feedback rating.`
        : `Hello${user ? ` ${user.name}` : ''}! Ask me about **Bangalore City & Bengaluru Rural** shops, live shelf stock, **Payment Gateway** methods, or **Loyalty Coins** (₹50 = 1 Coin = ₹1; ₹15,000+ gives +100 Bonus).`;

    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        text: greeting,
        suggestions:
          user?.role === 'retailer'
            ? INITIAL_SUGGESTIONS_RETAILER
            : INITIAL_SUGGESTIONS_GUEST,
      },
    ]);
  }, [user?.sub, user?.role, user?.name]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  async function sendQuery(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed || busy) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const res = await api.askChatbot({ message: trimmed, region: regionScope });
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

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuery(input);
  }

  const isCustomer = user?.role === 'customer';

  return (
    <div
      className={`fixed right-4 sm:right-5 z-40 flex flex-col items-end ${
        isCustomer ? 'bottom-16 sm:bottom-5' : 'bottom-5'
      }`}
    >
      {open && (
        <div
          className={`mb-3 w-[calc(100vw-2rem)] sm:w-96 h-[28rem] rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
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
              <div className="w-8 h-8 rounded-lg bg-on-primary/15 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <p className="font-headline font-bold text-sm leading-tight">
                  LOCALLOOP Assistant
                </p>
                <p className="text-[11px] opacity-85">
                  Live stock · Payments · Loyalty · Forecasts
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chatbot"
              className="p-1.5 rounded-lg hover:bg-on-primary/15 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3 py-2 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-on-surface-variant">Region scope:</span>
            <div className="flex items-center gap-1">
              {(['All', 'Bangalore City', 'Bengaluru Rural'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegionScope(r)}
                  className={`px-2 py-0.5 rounded-full font-semibold transition-colors ${
                    regionScope === r
                      ? 'bg-primary-container text-on-primary'
                      : 'bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container'
                  }`}
                >
                  {r === 'All' ? 'All' : r === 'Bangalore City' ? 'City' : 'Rural'}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface/60"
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
                      ? 'bg-primary-container text-on-primary rounded-br-sm'
                      : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.sender === 'user' ? msg.text : renderFormattedText(msg.text)}
                </div>

                {msg.matchedProducts && msg.matchedProducts.length > 0 && (
                  <div className="mt-2 w-full space-y-1.5">
                    {msg.matchedProducts.map((p) => (
                      <div
                        key={p.id}
                        className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-on-surface truncate">{p.name}</p>
                          <p className="text-on-surface-variant truncate">
                            {p.storeName} · {p.storeRegion}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-primary-container tabular-nums">
                            ₹{p.price}
                          </p>
                          <p className="text-[10px] text-secondary-deep font-semibold">
                            {p.stock > 0 ? `${p.stock} left` : 'Out'}
                          </p>
                        </div>
                      </div>
                    ))}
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container/80 hover:bg-secondary-container text-on-secondary-fixed text-[11px] font-semibold transition-colors"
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
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-xs text-on-surface-variant">
                <span>Checking live store data...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t border-outline-variant bg-surface-container-lowest flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask stock, coins, payment, prediction..."
              className="flex-1 px-3 py-2 rounded-xl border border-outline-variant bg-surface text-xs focus:outline-none focus:ring-2 focus:ring-primary-container"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="p-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary transition-colors disabled:opacity-50"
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
        <span>{open ? 'Hide Assistant' : 'Ask LOCALLOOP'}</span>
      </button>
    </div>
  );
}
