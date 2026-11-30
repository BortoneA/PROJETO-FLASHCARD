import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface GeneratedCard {
  front: string;
  back: string;
  extra?: string;
  tags?: string[];
}

interface GenerateResponse {
  deckTitle?: string;
  deckDescription?: string;
  deckIcon?: string;
  cards: GeneratedCard[];
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Chave OPENROUTER_API_KEY não configurada no servidor." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      text,
      targetDeckId,
      newDeckTitle,
      cardType = "mixed", // "mixed" | "basic" | "cloze"
      quantity = 10,
      model = "google/gemini-2.5-flash",
    } = body;

    if (!text || typeof text !== "string" || text.trim().length < 10) {
      return NextResponse.json(
        { error: "Por favor, forneça um texto ou matéria com no mínimo 10 caracteres." },
        { status: 400 }
      );
    }

    const cardCount = Math.min(35, Math.max(3, Number(quantity) || 10));

    // Define diretrizes de estilo de acordo com a escolha do usuário
    let styleInstructions = "";
    if (cardType === "basic") {
      styleInstructions = `Gere exclusivamente flashcards de Pergunta e Resposta (Basic).
- "front": Uma pergunta clara, instigante e objetiva que teste a lembrança ativa (Active Recall).
- "back": A resposta exata, concisa e direta ao ponto (1 ideia por card). Evite respostas excessivamente longas.`;
    } else if (cardType === "cloze") {
      styleInstructions = `Gere exclusivamente flashcards com omissão de palavras no padrão Anki (Cloze Deletions).
- "front": Use a sintaxe {{c1::termo ocultado}} ou {{c1::termo::dica}} para ocultar palavras-chave essenciais, fórmulas, prazos ou definições.
- "back": A palavra ou termo omitido destacado em negrito com uma breve justificativa explicativa.`;
    } else {
      styleInstructions = `Gere um mix balanceado entre:
1. Perguntas e Respostas diretas para conceitos, causas, efeitos e definições.
2. Omissões de palavras (Cloze) no padrão {{c1::termo ocultado}} para termos técnicos, datas, fórmulas ou listas curtas.`;
    }

    const systemPrompt = `Você é o Kortex AI, um especialista de elite em neurociência da aprendizagem, repetição espaçada (SRS/Anki) e síntese do conhecimento.
Sua missão é ler e analisar o texto fornecido pelo estudante e transformá-lo em exatamente ${cardCount} flashcards de altíssimo impacto cognitivo.

REGRAS DE OURO DA MEMORIZAÇÃO ATÔMICA:
1. Princípio da Informação Mínima: Cada flashcard deve testar apenas UM único fato ou conceito atômico. Nunca faça perguntas com múltiplas respostas longas.
2. Evite ambiguidade: O estudante deve saber exatamente o que está sendo perguntado.
3. Use o campo "extra" para fornecer contexto, macetes mnemônicos, exemplos práticos ou explicações curtas.
4. Inclua 2 a 4 tags (#medicina, #direito, #anatomia, etc) por card ou baralho.
5. Se for criar um novo baralho, sugira um título profissional, um emoji adequado como ícone e uma descrição sintetizada.

${styleInstructions}

FORMATO DE SAÍDA OBRIGATÓRIO:
Você DEVE responder EXCLUSIVAMENTE um objeto JSON válido, sem texto antes ou depois, sem crases markdown ou explicações fora do JSON.
Estrutura:
{
  "deckTitle": "Título do Baralho Sintético e Profissional",
  "deckDescription": "Breve resumo do conteúdo abordado com tags #tag1 #tag2",
  "deckIcon": "📚",
  "cards": [
    {
      "front": "Pergunta ou texto cloze com {{c1::palavra}}",
      "back": "Resposta direta e precisa",
      "extra": "Dica, contexto ou mnemônico (opcional)",
      "tags": ["#tag1", "#tag2"]
    }
  ]
}`;

    const openRouterRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://kortex-flashcards.local",
        "X-Title": "Kortex Spaced Repetition",
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Gere exatamente ${cardCount} flashcards a partir deste texto/matéria:\n\n${text}` },
        ],
        temperature: 0.4,
        max_tokens: 3500,
      }),
    });

    if (!openRouterRes.ok) {
      const errData = await openRouterRes.json().catch(() => ({}));
      const msg = errData?.error?.message || `Erro na API do OpenRouter (${openRouterRes.status})`;
      return NextResponse.json({ error: msg }, { status: 502 });
    }

    const openRouterJson = await openRouterRes.json();
    const rawContent = openRouterJson?.choices?.[0]?.message?.content || "";

    if (!rawContent) {
      return NextResponse.json(
        { error: "A inteligência artificial não retornou conteúdo. Tente novamente." },
        { status: 502 }
      );
    }

    // Extrai o bloco JSON com segurança mesmo se a IA envolver em ```json ... ```
    let parsed: GenerateResponse;
    try {
      let jsonStr = rawContent.trim();
      const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (match) {
        jsonStr = match[1].trim();
      }
      parsed = JSON.parse(jsonStr);
    } catch {
      // Fallback para tentar localizar { ... }
      const firstBrace = rawContent.indexOf("{");
      const lastBrace = rawContent.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(rawContent.substring(firstBrace, lastBrace + 1));
        } catch (e: any) {
          return NextResponse.json(
            { error: "Falha ao processar a resposta JSON gerada pela IA: " + e.message },
            { status: 502 }
          );
        }
      } else {
        return NextResponse.json(
          { error: "A IA não retornou um formato estruturado válido. Tente novamente com outro modelo ou reduza o texto." },
          { status: 502 }
        );
      }
    }

    if (!parsed || !Array.isArray(parsed.cards) || parsed.cards.length === 0) {
      return NextResponse.json(
        { error: "Nenhum card foi estruturado pela IA a partir do texto enviado." },
        { status: 422 }
      );
    }

    // ── PERSISTÊNCIA NO BANCO DE DADOS ──
    let finalDeckId = targetDeckId;
    let finalDeckTitle = newDeckTitle || parsed.deckTitle || "Baralho Gerado por IA";

    // Se o usuário optou por criar um novo baralho ou nenhum foi selecionado
    if (!finalDeckId || finalDeckId === "new") {
      const createdDeck = await db.deck.create({
        data: {
          title: newDeckTitle?.trim() || parsed.deckTitle || "Baralho Gerado por IA",
          description: parsed.deckDescription || `Gerado automaticamente por IA com ${parsed.cards.length} cards.`,
          icon: parsed.deckIcon || "✨",
          color: "#10b981",
        },
      });
      finalDeckId = createdDeck.id;
      finalDeckTitle = createdDeck.title;
    } else {
      // Se baralho existente foi selecionado, busca o título atual
      const existingDeck = await db.deck.findUnique({ where: { id: finalDeckId } });
      if (existingDeck) {
        finalDeckTitle = existingDeck.title;
      }
    }

    // Prepara os cards para inserção em lote
    const cardsToInsert = parsed.cards.map((c) => {
      let extra = c.extra || "";
      if (c.tags && Array.isArray(c.tags) && c.tags.length > 0) {
        const tagLine = c.tags
          .map((t) => (t.startsWith("#") ? t : `#${t}`))
          .join(" ");
        extra = extra ? `${extra}\n\n${tagLine}` : tagLine;
      }

      return {
        deckId: finalDeckId,
        front: c.front.trim(),
        back: c.back.trim(),
        extra: extra.trim(),
        imageUrl: null,
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        lapses: 0,
        status: "NEW",
        nextReviewDate: new Date(),
      };
    });

    await db.card.createMany({
      data: cardsToInsert,
    });

    return NextResponse.json({
      success: true,
      deckId: finalDeckId,
      deckTitle: finalDeckTitle,
      cardsCount: cardsToInsert.length,
      cards: cardsToInsert,
    });
  } catch (error: any) {
    console.error("Erro interno ao gerar cards com IA:", error);
    return NextResponse.json(
      { error: "Erro interno no servidor ao processar geração com IA: " + (error?.message || error) },
      { status: 500 }
    );
  }
}
