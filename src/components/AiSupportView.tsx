import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, RefreshCw, Send, Trash2, User } from 'lucide-react';
import { AiBotProfile, SiteConfig } from '../types/siteConfig';

interface AiSupportViewProps {
  aiBotsConfig: SiteConfig['aiBots'];
  onBack: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  botName: string;
}

const LAST_BOT_SESSION_KEY = 'funup_last_ai_bot_name_v1';

const QUICK_PROMPTS = [
  'Selam, naber?',
  'Resmi Coin Bayileri neler?',
  '1M Elmas kaç USD?',
  'Ajans şartları neler?',
];

function pickNextRandomBot(bots: AiBotProfile[], excludeName?: string | null): AiBotProfile {
  if (bots.length === 0) {
    return {
      id: 'leo',
      name: 'LEO',
      role: 'FUNUP Asistanı',
      specialty: 'Tüm Konular',
      greeting: 'Merhaba!',
      accentHex: '#2dd4bf',
      badgeText: 'Asistan',
    };
  }

  let prevName = excludeName || null;
  if (!prevName) {
    try {
      prevName = sessionStorage.getItem(LAST_BOT_SESSION_KEY);
    } catch {
      prevName = null;
    }
  }

  const pool =
    bots.length > 1 && prevName
      ? bots.filter((b) => b.name.toUpperCase() !== prevName.toUpperCase())
      : bots;
  const chosen = pool[Math.floor(Math.random() * pool.length)] || bots[0];

  try {
    sessionStorage.setItem(LAST_BOT_SESSION_KEY, chosen.name);
  } catch {
    // ignore storage restriction
  }
  return chosen;
}

export function AiSupportView({ aiBotsConfig, onBack }: AiSupportViewProps) {
  const bots = aiBotsConfig.bots;

  const [activeBot, setActiveBot] = useState<AiBotProfile>(() => pickNextRandomBot(bots));
  const [userName, setUserName] = useState<string>('');
  const [nameDraft, setNameDraft] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Track mobile software keyboard height via visualViewport so input & messages never hide under keyboard
  const [viewportMetrics, setViewportMetrics] = useState<{
    height: number | null;
    offsetTop: number;
  }>({ height: null, offsetTop: 0 });

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const updateViewport = () => {
      setViewportMetrics({
        height: Math.round(vv.height),
        offsetTop: Math.round(vv.offsetTop),
      });
    };

    updateViewport();
    vv.addEventListener('resize', updateViewport);
    vv.addEventListener('scroll', updateViewport);
    return () => {
      vv.removeEventListener('resize', updateViewport);
      vv.removeEventListener('scroll', updateViewport);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending, userName, viewportMetrics.height]);

  const handleConfirmName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 40);
    if (!cleaned) return;
    setUserName(cleaned);
    setNameDraft('');
    setErrorMsg(null);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'model',
        botName: activeBot.name,
        text: `Merhaba ${cleaned}! Ben ${activeBot.name}. Nasılsın? Aklına takılan her konuda yardımcı olabilirim.`,
      },
    ]);
  };

  const handleSwitchRepresentative = () => {
    const nextBot = pickNextRandomBot(bots, activeBot.name);
    setActiveBot(nextBot);
    setErrorMsg(null);
    if (userName) {
      setMessages((prev) => [
        ...prev,
        {
          id: `switch_${Date.now()}`,
          role: 'model',
          botName: nextBot.name,
          text: `Selam ${userName}, şimdi seninle ${nextBot.name} devam ediyor! Nasıl yardımcı olayım?`,
        },
      ]);
    }
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending || !userName) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      botName: activeBot.name,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setSending(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botName: activeBot.name,
          userName,
          message: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Yanıt alınamadı, lütfen tekrar dene.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: data.reply!,
          botName: activeBot.name,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bağlantı hatası oluştu.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(inputText);
  };

  const handleResetSession = () => {
    const nextBot = pickNextRandomBot(bots, activeBot.name);
    setActiveBot(nextBot);
    setUserName('');
    setMessages([]);
    setErrorMsg(null);
  };

  return (
    <section
      style={
        viewportMetrics.height
          ? { height: `${viewportMetrics.height}px`, top: `${viewportMetrics.offsetTop}px` }
          : undefined
      }
      className="fixed inset-x-0 top-0 h-[100dvh] z-50 flex flex-col bg-[#040814]/96 backdrop-blur-md overflow-hidden"
    >
      {/* Compact Top Full-Screen Bar */}
      <header className="shrink-0 h-14 px-3 sm:px-5 border-b border-white/12 bg-[#060d20]/95 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-2.5 rounded-xl border border-white/14 bg-white/5 text-xs font-bold text-slate-200 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri</span>
          </button>

          <div
            className="w-8 h-8 rounded-full flex items-center justify-center font-display font-extrabold text-xs text-slate-950 shrink-0 shadow"
            style={{ backgroundColor: activeBot.accentHex }}
          >
            {activeBot.name.slice(0, 2)}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-extrabold text-white truncate">{activeBot.name}</div>
            <div className="text-[11px] text-emerald-300 truncate">
              {userName ? `${userName} · Çevrimiçi` : 'FUNUP Destek'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {userName && (
            <button
              type="button"
              onClick={handleResetSession}
              title="İsim Değiştir"
              className="h-9 px-2.5 rounded-xl border border-white/12 bg-white/5 text-xs font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{userName}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSwitchRepresentative}
            title="Asistan Değiştir"
            className="h-9 px-2.5 rounded-xl border border-teal-300/30 bg-teal-400/10 text-xs font-semibold text-teal-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Değiştir</span>
          </button>
          {userName && messages.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: `welcome_${Date.now()}`,
                    role: 'model',
                    botName: activeBot.name,
                    text: `Sohbet temizlendi ${userName}! Nereden devam edelim?`,
                  },
                ])
              }
              aria-label="Sohbeti temizle"
              className="h-9 w-9 rounded-xl border border-white/12 bg-white/5 text-slate-300 hover:text-rose-300 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {!userName ? (
        /* Step 1: Compact Name Entry Centered */
        <div className="flex-1 min-h-0 overflow-y-auto flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmName}
            className="w-full max-w-sm rounded-2xl border border-amber-300/30 bg-[#071024]/95 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center font-display font-extrabold text-sm text-slate-950 shrink-0"
                style={{ backgroundColor: activeBot.accentHex }}
              >
                {activeBot.name.slice(0, 2)}
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Merhaba, ben {activeBot.name}</h2>
                <p className="text-xs text-slate-400">Başlamadan önce ismini yazar mısın?</p>
              </div>
            </div>

            <input
              type="text"
              required
              autoFocus
              maxLength={40}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="İsmin..."
              className="w-full h-11 rounded-xl border border-white/15 bg-[#040814] px-3.5 text-base text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!nameDraft.trim()}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>Sohbete Başla</span>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* Step 2: Full-Screen Scrollable Chat + Always-Visible Keyboard Input Bar */
        <>
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 space-y-3 max-w-4xl w-full mx-auto">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'model' && (
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-slate-950 shrink-0 mt-0.5"
                    style={{ backgroundColor: activeBot.accentHex }}
                  >
                    {activeBot.name.slice(0, 2)}
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'rounded-tr-sm bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950 font-medium'
                      : 'rounded-tl-sm border border-white/12 bg-[#0b162c] text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2.5">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-slate-950 shrink-0 animate-pulse"
                  style={{ backgroundColor: activeBot.accentHex }}
                >
                  {activeBot.name.slice(0, 2)}
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-white/12 bg-[#0b162c] px-3.5 py-2 text-xs text-teal-200 inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  <span>{activeBot.name} yazıyor...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-950/85 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200"
              >
                {errorMsg}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Chips (compact single scrollable row above input when starting) */}
          {messages.length <= 2 && (
            <div className="shrink-0 max-w-4xl w-full mx-auto px-3 pb-1.5 flex items-center gap-1.5 overflow-x-auto">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendQuestion(q)}
                  className="shrink-0 rounded-full border border-white/14 bg-[#081226] px-3 py-1 text-xs text-slate-200 hover:border-teal-300/50 hover:text-white cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Pinned Input Bar Always Above Mobile Keyboard */}
          <form
            onSubmit={handleSubmit}
            className="shrink-0 border-t border-white/12 bg-[#060d20]/98 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-4xl mx-auto flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`${activeBot.name}'a yaz...`}
                maxLength={1500}
                className="flex-1 h-11 rounded-xl border border-white/15 bg-[#040814] px-3.5 text-base text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                aria-label="Gönder"
                className="h-11 px-4 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Gönder</span>
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
