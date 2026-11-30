"use client";

import { useState } from "react";
import {
  Sparkles,
  X,
  Loader2,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Wand2,
  FileText,
  Sliders,
  Layers,
  HelpCircle,
  Hash,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { sound } from "@/lib/sound";
import { triggerConfetti } from "@/lib/confetti";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface AiGenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: any[];
  defaultDeckId?: string | null;
}

export default function AiGenerateModal({
  isOpen,
  onClose,
  decks = [],
  defaultDeckId = null,
}: AiGenerateModalProps) {
  const router = useRouter();

  const [text, setText] = useState("");
  const [targetDeckId, setTargetDeckId] = useState<string>(defaultDeckId || "new");
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [cardType, setCardType] = useState<"mixed" | "basic" | "cloze">("mixed");
  const [quantity, setQuantity] = useState<number>(10);
  const [model, setModel] = useState<string>("google/gemini-2.5-flash");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    deckId: string;
    deckTitle: string;
    cardsCount: number;
    cards: any[];
  } | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || text.trim().length < 10) {
      setError("Por favor, cole um texto com pelo menos 10 caracteres.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/generate-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          targetDeckId: targetDeckId === "new" ? null : targetDeckId,
          newDeckTitle: newDeckTitle.trim() || undefined,
          cardType,
          quantity,
          model,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao gerar flashcards com IA.");
      }

      setResult(data);
      sound.playSuccess(4);
      triggerConfetti({ count: 70 });
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Erro desconhecido ao processar requisição.");
      sound.playError();
    } finally {
      setLoading(false);
    }
  };

  const resetModal = () => {
    setText("");
    setResult(null);
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4"
        onClick={resetModal}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          className="card-saas p-5 sm:p-6 w-full max-w-2xl shadow-2xl max-h-[92vh] overflow-y-auto flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                <Sparkles size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  Gerador de Flashcards com IA
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-semibold uppercase">
                    OpenRouter
                  </span>
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Transforme resumos, apostilas, artigos ou leis em cards de alta retenção
                </p>
              </div>
            </div>
            <button
              onClick={resetModal}
              className="p-1.5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body Content */}
          <div className="py-4 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                {error}
              </div>
            )}

            {result ? (
              /* Success State */
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      {result.cardsCount} Flashcards Gerados com Sucesso!
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Adicionados ao baralho: <strong className="text-foreground">{result.deckTitle}</strong>
                    </p>
                  </div>
                </div>

                {/* Previews */}
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Prévia dos cards sintetizados:
                  </div>
                  {result.cards.slice(0, 4).map((c: any, i: number) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg border border-border bg-surface text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-muted-foreground">#{i + 1}</span>
                        <span>{c.front}</span>
                      </div>
                      <div className="text-muted-foreground pl-4 border-l border-emerald-500/40">
                        {c.back}
                      </div>
                      {c.extra && (
                        <div className="text-[10px] font-mono text-muted-foreground/80 pl-4">
                          {c.extra}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2.5 pt-2">
                  <Link
                    href={`/study/${result.deckId}`}
                    onClick={onClose}
                    className="btn-saas-primary flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <span>Estudar Agora</span>
                    <ArrowRight size={14} />
                  </Link>
                  <button
                    onClick={() => {
                      setResult(null);
                      setText("");
                    }}
                    className="btn-saas-secondary py-2 px-3 text-xs font-semibold"
                  >
                    Gerar Outro
                  </button>
                  <button
                    onClick={resetModal}
                    className="btn-saas-secondary py-2 px-3 text-xs font-semibold"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              /* Input Form */
              <form onSubmit={handleGenerate} className="space-y-4">
                {/* Text Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <FileText size={13} className="text-emerald-500" />
                      <span>Cole o Texto ou Matéria</span>
                    </label>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {text.length} caracteres
                    </span>
                  </div>
                  <textarea
                    rows={6}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Cole aqui seu capítulo, anotações de aula, artigo científico, resumo ou lei para a IA analisar..."
                    className="w-full p-3 rounded-lg border border-border bg-surface text-foreground text-xs leading-relaxed focus:border-primary outline-none transition-colors resize-y font-sans"
                    disabled={loading}
                    required
                  />
                </div>

                {/* Configuration Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Destino do Baralho */}
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                      Baralho de Destino
                    </label>
                    <select
                      value={targetDeckId}
                      onChange={(e) => setTargetDeckId(e.target.value)}
                      disabled={loading}
                      className="w-full p-2 rounded-lg border border-border bg-surface text-foreground text-xs focus:border-primary outline-none"
                    >
                      <option value="new">➕ Criar Novo Baralho Automaticamente</option>
                      {decks.map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.icon} {d.title} ({d.totalCards || 0} cards)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Nome do novo baralho se selecionou "new" */}
                  {targetDeckId === "new" ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                        Título do Baralho (Opcional)
                      </label>
                      <input
                        type="text"
                        value={newDeckTitle}
                        onChange={(e) => setNewDeckTitle(e.target.value)}
                        placeholder="Deixe em branco para a IA sugerir"
                        disabled={loading}
                        className="w-full p-2 rounded-lg border border-border bg-surface text-foreground text-xs focus:border-primary outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                        Modelo de IA
                      </label>
                      <select
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        disabled={loading}
                        className="w-full p-2 rounded-lg border border-border bg-surface text-foreground text-xs focus:border-primary outline-none font-mono text-[11px]"
                      >
                        <option value="google/gemini-2.5-flash">Gemini 2.5 Flash (Ultra-rápido)</option>
                        <option value="openai/gpt-4o-mini">OpenAI GPT-4o Mini</option>
                        <option value="deepseek/deepseek-chat">DeepSeek Chat</option>
                        <option value="meta-llama/llama-3.3-70b-instruct">Meta Llama 3.3 70B</option>
                      </select>
                    </div>
                  )}
                </div>

                {targetDeckId === "new" && (
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                      Modelo de IA
                    </label>
                    <select
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      disabled={loading}
                      className="w-full p-2 rounded-lg border border-border bg-surface text-foreground text-xs focus:border-primary outline-none font-mono text-[11px]"
                    >
                      <option value="google/gemini-2.5-flash">Gemini 2.5 Flash (Ultra-rápido)</option>
                      <option value="openai/gpt-4o-mini">OpenAI GPT-4o Mini</option>
                      <option value="deepseek/deepseek-chat">DeepSeek Chat</option>
                      <option value="meta-llama/llama-3.3-70b-instruct">Meta Llama 3.3 70B</option>
                    </select>
                  </div>
                )}

                {/* Estilo e Quantidade */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Estilo de Card */}
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1.5">
                      Estilo Pedagógico
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 bg-muted/10 p-1 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => setCardType("mixed")}
                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-all ${
                          cardType === "mixed"
                            ? "bg-surface text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Misto
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardType("basic")}
                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-all ${
                          cardType === "basic"
                            ? "bg-surface text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        P & R
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardType("cloze")}
                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-all ${
                          cardType === "cloze"
                            ? "bg-surface text-foreground shadow-xs font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Cloze [...]
                      </button>
                    </div>
                  </div>

                  {/* Quantidade */}
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1.5">
                      Quantidade de Flashcards
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[5, 10, 15, 20, 25].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setQuantity(q)}
                          className={`flex-1 py-1.5 rounded-lg border text-xs font-mono font-medium transition-all ${
                            quantity === q
                              ? "bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs"
                              : "bg-surface border-border text-muted-foreground hover:text-foreground hover:border-emerald-500/40"
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Submit Action */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading || text.trim().length < 10}
                    className="w-full btn-saas-primary bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-sm"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>Sintetizando e Gerando Flashcards com IA...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 size={15} />
                        <span>Gerar {quantity} Flashcards Automaticamente</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
