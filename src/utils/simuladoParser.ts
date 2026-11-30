import {
  AlternativaSimulado,
  ModeloCorrecaoSimulado,
  QuestaoSimulado,
  Simulado
} from '../types';
import { hojeStr, uid } from './helpers';

export interface ParsedSimuladoResult {
  titulo: string;
  banca: string;
  data: string;
  modeloCorrecao: ModeloCorrecaoSimulado;
  notaCorteAlvo: number;
  tempoLimiteMinutos: number;
  questoes: QuestaoSimulado[];
  avisos: string[];
  formatoDetectado: 'json' | 'markdown';
}

export interface SimuladoResultadoResumo {
  total: number;
  respondidas: number;
  acertos: number;
  erros: number;
  emBranco: number;
  notaLiquida: number;
  notaMaxima: number;
  pctLiquido: number;
  pctAcertos: number;
  aprovadoCorte: boolean | null;
  porMateria: Array<{
    materia: string;
    total: number;
    acertos: number;
    erros: number;
    emBranco: number;
    notaLiquida: number;
    pct: number;
  }>;
}

export function normalizarGabarito(raw: string | undefined | null): string {
  if (!raw) return '';
  const cleaned = String(raw)
    .trim()
    .toUpperCase()
    .replace(/^(LETRA|ALTERNATIVA|GABARITO|RESPOSTA)[:\s-]*/i, '')
    .replace(/[.)\]]+$/, '')
    .trim();

  if (cleaned === 'C' || cleaned === 'CERTO' || cleaned === 'V' || cleaned === 'VERDADEIRO') {
    return 'CERTO';
  }
  if (cleaned === 'E' || cleaned === 'ERRADO' || cleaned === 'F' || cleaned === 'FALSO') {
    // Only return ERRADO if clearly written out or single E when there are no multiple choice alternatives
    if (cleaned === 'ERRADO' || cleaned === 'F' || cleaned === 'FALSO') return 'ERRADO';
    return 'E';
  }
  const letterMatch = cleaned.match(/^([A-E])\b/);
  if (letterMatch) return letterMatch[1];
  return cleaned;
}

export function isQuestaoCertoErrado(q: QuestaoSimulado): boolean {
  if (!q.alternativas || q.alternativas.length === 0) return true;
  if (
    q.alternativas.length === 2 &&
    q.alternativas.every((a) =>
      ['C', 'E', 'CERTO', 'ERRADO'].includes(a.letra.toUpperCase())
    )
  ) {
    return true;
  }
  return false;
}

export function normalizarGabaritoParaQuestao(
  raw: string | undefined | null,
  alternativas?: AlternativaSimulado[]
): string {
  const isCE = !alternativas || alternativas.length === 0;
  if (!raw) return '';
  const cleaned = String(raw)
    .trim()
    .toUpperCase()
    .replace(/^(LETRA|ALTERNATIVA|GABARITO|RESPOSTA)[:\s-]*/i, '')
    .replace(/[.)\]]+$/, '')
    .trim();

  if (isCE) {
    if (cleaned === 'C' || cleaned === 'CERTO' || cleaned === 'V' || cleaned === 'VERDADEIRO') {
      return 'CERTO';
    }
    if (cleaned === 'E' || cleaned === 'ERRADO' || cleaned === 'F' || cleaned === 'FALSO') {
      return 'ERRADO';
    }
  }

  const letterMatch = cleaned.match(/^([A-E])\b/);
  if (letterMatch) return letterMatch[1];
  if (cleaned === 'CERTO' || cleaned === 'ERRADO') return cleaned;
  return cleaned;
}

export function calcularResultadoSimulado(simulado: Simulado): SimuladoResultadoResumo {
  const total = simulado.questoes.length;
  let acertos = 0;
  let erros = 0;
  let emBranco = 0;

  const mapMateria = new Map<
    string,
    { total: number; acertos: number; erros: number; emBranco: number }
  >();

  simulado.questoes.forEach((q) => {
    const mat = q.materia || 'Geral';
    if (!mapMateria.has(mat)) {
      mapMateria.set(mat, { total: 0, acertos: 0, erros: 0, emBranco: 0 });
    }
    const bucket = mapMateria.get(mat)!;
    bucket.total += 1;

    const resp = q.respostaUsuario?.trim().toUpperCase() || '';
    const gab = normalizarGabaritoParaQuestao(q.gabarito, q.alternativas);

    if (!resp) {
      emBranco += 1;
      bucket.emBranco += 1;
    } else if (resp === gab) {
      acertos += 1;
      bucket.acertos += 1;
    } else {
      erros += 1;
      bucket.erros += 1;
    }
  });

  const notaLiquida =
    simulado.modeloCorrecao === 'cebraspe_liquida'
      ? Math.max(0, acertos - erros)
      : acertos;

  const pctLiquido = total > 0 ? Math.round((notaLiquida / total) * 100) : 0;
  const pctAcertos = total > 0 ? Math.round((acertos / total) * 100) : 0;
  const aprovadoCorte =
    typeof simulado.notaCorteAlvo === 'number' && simulado.notaCorteAlvo > 0
      ? pctLiquido >= simulado.notaCorteAlvo
      : null;

  const porMateria = Array.from(mapMateria.entries())
    .map(([materia, stats]) => {
      const liq =
        simulado.modeloCorrecao === 'cebraspe_liquida'
          ? Math.max(0, stats.acertos - stats.erros)
          : stats.acertos;
      return {
        materia,
        ...stats,
        notaLiquida: liq,
        pct: stats.total > 0 ? Math.round((liq / stats.total) * 100) : 0
      };
    })
    .sort((a, b) => a.pct - b.pct);

  return {
    total,
    respondidas: acertos + erros,
    acertos,
    erros,
    emBranco,
    notaLiquida,
    notaMaxima: total,
    pctLiquido,
    pctAcertos,
    aprovadoCorte,
    porMateria
  };
}

function parseAlternativasFromAny(rawAlt: any): AlternativaSimulado[] | undefined {
  if (!rawAlt) return undefined;

  if (Array.isArray(rawAlt)) {
    const parsed: AlternativaSimulado[] = [];
    rawAlt.forEach((item, idx) => {
      if (typeof item === 'string') {
        const match = item.trim().match(/^([A-Ea-e])[).:\-\s]+(.+)$/s);
        if (match) {
          parsed.push({ letra: match[1].toUpperCase(), texto: match[2].trim() });
        } else {
          const letra = String.fromCharCode(65 + idx);
          parsed.push({ letra, texto: item.trim() });
        }
      } else if (item && typeof item === 'object') {
        const letra = String(item.letra || item.key || item.opcao || String.fromCharCode(65 + idx))
          .trim()
          .toUpperCase();
        const texto = String(item.texto || item.text || item.descricao || item.label || '').trim();
        if (texto) parsed.push({ letra, texto });
      }
    });
    return parsed.length > 0 ? parsed : undefined;
  }

  if (typeof rawAlt === 'object') {
    const parsed: AlternativaSimulado[] = Object.entries(rawAlt)
      .map(([k, v]) => ({
        letra: k.trim().toUpperCase(),
        texto: String(v || '').trim()
      }))
      .filter((a) => a.texto);
    return parsed.length > 0 ? parsed : undefined;
  }

  return undefined;
}

export function parseSimuladoJson(rawText: string, fileName?: string): ParsedSimuladoResult {
  const obj = JSON.parse(rawText);
  const avisos: string[] = [];

  const isArray = Array.isArray(obj);
  const rawQuestions = isArray
    ? obj
    : Array.isArray(obj.questoes)
      ? obj.questoes
      : Array.isArray(obj.questions)
        ? obj.questions
        : Array.isArray(obj.itens)
          ? obj.itens
          : [];

  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new Error('Nenhuma questão encontrada no JSON. Use um array ou a chave "questoes".');
  }

  const tituloFallback = fileName
    ? fileName.replace(/\.(json|md|txt)$/i, '').replace(/[_-]+/g, ' ')
    : 'Simulado Importado';

  const titulo = !isArray && (obj.titulo || obj.nome || obj.title)
    ? String(obj.titulo || obj.nome || obj.title).trim()
    : tituloFallback;

  const banca = !isArray && obj.banca ? String(obj.banca).trim() : '';
  const data = !isArray && obj.data && /^\d{4}-\d{2}-\d{2}$/.test(String(obj.data))
    ? String(obj.data)
    : hojeStr();

  const rawModelo = !isArray ? String(obj.modeloCorrecao || obj.modelo || '').toLowerCase() : '';
  let modeloCorrecao: ModeloCorrecaoSimulado =
    rawModelo.includes('cebraspe') || rawModelo.includes('cespe') || rawModelo.includes('liquida')
      ? 'cebraspe_liquida'
      : 'padrao';

  const notaCorteAlvo = !isArray && Number(obj.notaCorteAlvo || obj.notaCorte || obj.corte) > 0
    ? Number(obj.notaCorteAlvo || obj.notaCorte || obj.corte)
    : 75;

  const tempoLimiteMinutos = !isArray && Number(obj.tempoLimiteMinutos || obj.tempoMinutos) > 0
    ? Number(obj.tempoLimiteMinutos || obj.tempoMinutos)
    : Math.max(30, rawQuestions.length * 3);

  const questoes: QuestaoSimulado[] = rawQuestions.map((q: any, idx: number) => {
    const alternativas = parseAlternativasFromAny(q.alternativas || q.opcoes || q.options);
    const rawGab = q.gabarito ?? q.resposta ?? q.correta ?? q.answer ?? '';
    const gabarito = normalizarGabaritoParaQuestao(rawGab, alternativas);

    if (!gabarito) {
      avisos.push(`Questão ${idx + 1}: gabarito não identificado.`);
    }

    const enunciado = String(q.enunciado || q.pergunta || q.texto || q.question || '').trim();
    if (!enunciado) {
      avisos.push(`Questão ${idx + 1}: enunciado vazio.`);
    }

    return {
      id: q.id || `q-${uid()}-${idx + 1}`,
      numero: typeof q.numero === 'number' ? q.numero : idx + 1,
      materia: String(q.materia || q.disciplina || q.subject || 'Geral').trim() || 'Geral',
      topico: q.topico || q.assunto || q.topic ? String(q.topico || q.assunto || q.topic).trim() : undefined,
      enunciado: enunciado || `Questão ${idx + 1}`,
      alternativas,
      gabarito,
      resolucao: String(
        q.resolucao || q.comentario || q.explicacao || q.fundamentacao || q.justificativa || ''
      ).trim() || undefined,
      fonte: String(q.fonte || q.artigo || q.referencia || '').trim() || undefined,
      respostaUsuario: q.respostaUsuario ?? null,
      enviadoCadernoErros: Boolean(q.enviadoCadernoErros)
    };
  });

  // Auto-detect Cebraspe style if banca mentions Cebraspe/Cespe and questions are Certo/Errado
  if (
    !rawModelo &&
    /cebraspe|cespe/i.test(banca) &&
    questoes.every((q) => isQuestaoCertoErrado(q))
  ) {
    modeloCorrecao = 'cebraspe_liquida';
  }

  return {
    titulo,
    banca,
    data,
    modeloCorrecao,
    notaCorteAlvo,
    tempoLimiteMinutos,
    questoes,
    avisos,
    formatoDetectado: 'json'
  };
}

export function parseSimuladoMarkdown(rawText: string, fileName?: string): ParsedSimuladoResult {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const avisos: string[] = [];

  let titulo = fileName
    ? fileName.replace(/\.(md|markdown|txt)$/i, '').replace(/[_-]+/g, ' ')
    : 'Simulado Markdown';
  let banca = '';
  let data = hojeStr();
  let modeloCorrecao: ModeloCorrecaoSimulado = 'padrao';
  let notaCorteAlvo = 75;
  let tempoLimiteMinutos = 0;

  let currentMateria = 'Geral';
  const questoes: QuestaoSimulado[] = [];

  interface DraftQuestao {
    numero: number;
    materia: string;
    topico?: string;
    enunciadoLines: string[];
    alternativas: AlternativaSimulado[];
    gabarito: string;
    resolucaoLines: string[];
    fonte?: string;
    mode: 'enunciado' | 'alternativa' | 'resolucao';
  }

  let current: DraftQuestao | null = null;

  const flushCurrent = () => {
    if (!current) return;
    const enunciado = current.enunciadoLines.join('\n').trim();
    const resolucao = current.resolucaoLines.join('\n').trim();
    const alternativas = current.alternativas.length > 0 ? current.alternativas : undefined;
    const gabarito = normalizarGabaritoParaQuestao(current.gabarito, alternativas);

    if (enunciado || alternativas) {
      if (!gabarito) {
        avisos.push(`Questão ${current.numero}: gabarito não encontrado.`);
      }
      questoes.push({
        id: `q-${uid()}-${current.numero}`,
        numero: current.numero,
        materia: current.materia || 'Geral',
        topico: current.topico,
        enunciado: enunciado || `Questão ${current.numero}`,
        alternativas,
        gabarito,
        resolucao: resolucao || undefined,
        fonte: current.fonte,
        respostaUsuario: null,
        enviadoCadernoErros: false
      });
    }
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    // H1 -> Simulado Title
    if (/^#\s+/.test(line) && !/^##/.test(line)) {
      if (questoes.length === 0 && !current) {
        titulo = line.replace(/^#\s+/, '').trim();
        continue;
      }
    }

    // Top-level metadata before first question
    if (!current && questoes.length === 0) {
      const metaBanca = line.match(/^(?:\*\*)?banca(?:\*\*)?[:\s]+(.+)$/i);
      if (metaBanca) {
        banca = metaBanca[1].replace(/\*\*/g, '').trim();
        continue;
      }
      const metaData = line.match(/^(?:\*\*)?data(?:\*\*)?[:\s]+(\d{4}-\d{2}-\d{2})$/i);
      if (metaData) {
        data = metaData[1].trim();
        continue;
      }
      const metaModelo = line.match(/^(?:\*\*)?(?:modelo|corre[cç][aã]o)(?:\*\*)?[:\s]+(.+)$/i);
      if (metaModelo) {
        const val = metaModelo[1].toLowerCase();
        modeloCorrecao =
          val.includes('cebraspe') || val.includes('cespe') || val.includes('liquida') || val.includes('líquida')
            ? 'cebraspe_liquida'
            : 'padrao';
        continue;
      }
      const metaCorte = line.match(/^(?:\*\*)?(?:nota\s*de\s*corte|corte|meta)(?:\*\*)?[:\s]+(\d+)/i);
      if (metaCorte) {
        notaCorteAlvo = Math.min(100, Math.max(1, parseInt(metaCorte[1], 10)));
        continue;
      }
      const metaTempo = line.match(/^(?:\*\*)?(?:tempo|dura[cç][aã]o)(?:\*\*)?[:\s]+(\d+)/i);
      if (metaTempo) {
        tempoLimiteMinutos = parseInt(metaTempo[1], 10);
        continue;
      }
    }

    // H2 -> Subject header (unless it says Questão)
    if (/^##\s+/.test(line) && !/^###/.test(line) && !/^##\s*(?:quest[aã]o|q)\s*\d+/i.test(line)) {
      flushCurrent();
      currentMateria = line.replace(/^##\s+/, '').replace(/\*\*/g, '').trim();
      continue;
    }

    // Horizontal rule separates questions cleanly if needed
    if (/^---+$/.test(line)) {
      continue;
    }

    // Question header: ### Questão 1 — Tópico OR **Questão 1** OR Q1: ...
    const qHeaderMatch = line.match(
      /^(?:#{2,4}\s*|\*\*\s*)?(?:quest[aã]o|item|q)\s*\.?\s*(\d+)(?:\s*\*\*)?(?:\s*[-—–:|]\s*(.+))?$/i
    );
    if (qHeaderMatch) {
      flushCurrent();
      const numero = parseInt(qHeaderMatch[1], 10) || questoes.length + 1;
      let rest = (qHeaderMatch[2] || '').replace(/\*\*/g, '').trim();
      let qMateria = currentMateria;
      let qTopico: string | undefined = undefined;

      // Support "Matéria | Tópico" or "[Matéria] Tópico" in header
      const bracketMat = rest.match(/^\[([^\]]+)\]\s*(.*)$/);
      if (bracketMat) {
        qMateria = bracketMat[1].trim();
        qTopico = bracketMat[2].trim() || undefined;
      } else if (rest.includes('|')) {
        const parts = rest.split('|').map((s) => s.trim());
        if (parts[0]) qMateria = parts[0];
        if (parts[1]) qTopico = parts[1];
      } else if (rest) {
        qTopico = rest;
      }

      current = {
        numero,
        materia: qMateria,
        topico: qTopico,
        enunciadoLines: [],
        alternativas: [],
        gabarito: '',
        resolucaoLines: [],
        mode: 'enunciado'
      };
      continue;
    }

    if (!current) continue;

    // Inline question metadata fields
    const matField = line.match(/^(?:\*\*)?(?:mat[eé]ria|disciplina)(?:\*\*)?[:\s]+(.+)$/i);
    if (matField && current.enunciadoLines.length === 0) {
      current.materia = matField[1].replace(/\*\*/g, '').trim();
      continue;
    }

    const topicoField = line.match(/^(?:\*\*)?(?:t[oó]pico|assunto)(?:\*\*)?[:\s]+(.+)$/i);
    if (topicoField && current.enunciadoLines.length === 0) {
      current.topico = topicoField[1].replace(/\*\*/g, '').trim();
      continue;
    }

    const gabField = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:gabarito|resposta(?:\s+correta)?)(?:\*\*)?[:\s]+(.+)$/i);
    if (gabField) {
      current.gabarito = gabField[1].replace(/\*\*/g, '').trim();
      current.mode = 'resolucao';
      continue;
    }

    const fonteField = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:fonte|refer[eê]ncia|artigo|fundamento)(?:\*\*)?[:\s]+(.+)$/i);
    if (fonteField) {
      current.fonte = fonteField[1].replace(/\*\*/g, '').trim();
      continue;
    }

    const resField = line.match(
      /^(?:[-*]\s*)?(?:\*\*)?(?:resolu[cç][aã]o|coment[aá]rio|explica[cç][aã]o|justificativa)(?:\*\*)?[:\s]*(.*)$/i
    );
    if (resField) {
      current.mode = 'resolucao';
      const content = resField[1].replace(/^\*\*\s*/, '').trim();
      if (content) current.resolucaoLines.push(content);
      continue;
    }

    // Alternative line: A) ... or (A) ... or - A) ...
    const altMatch = line.match(/^(?:[-*]\s*)?(?:\()?([A-Ea-e])[).]\s+(.+)$/);
    if (altMatch && current.mode !== 'resolucao') {
      current.mode = 'alternativa';
      current.alternativas.push({
        letra: altMatch[1].toUpperCase(),
        texto: altMatch[2].trim()
      });
      continue;
    }

    // Continuation lines
    if (current.mode === 'resolucao') {
      if (line || current.resolucaoLines.length > 0) {
        current.resolucaoLines.push(rawLine.trim());
      }
    } else if (current.mode === 'alternativa' && current.alternativas.length > 0) {
      if (line) {
        current.alternativas[current.alternativas.length - 1].texto += ' ' + line;
      }
    } else {
      if (line || current.enunciadoLines.length > 0) {
        current.enunciadoLines.push(rawLine.trim());
      }
    }
  }

  flushCurrent();

  if (questoes.length === 0) {
    throw new Error(
      'Nenhuma questão identificada no Markdown. Use cabeçalhos como "### Questão 1 — Tópico", alternativas "A) ..." e "Gabarito: B".'
    );
  }

  if (
    modeloCorrecao === 'padrao' &&
    /cebraspe|cespe/i.test(banca) &&
    questoes.every((q) => isQuestaoCertoErrado(q))
  ) {
    modeloCorrecao = 'cebraspe_liquida';
  }

  return {
    titulo,
    banca,
    data,
    modeloCorrecao,
    notaCorteAlvo,
    tempoLimiteMinutos: tempoLimiteMinutos || Math.max(30, questoes.length * 3),
    questoes,
    avisos,
    formatoDetectado: 'markdown'
  };
}

export function parseSimuladoAuto(rawText: string, fileName?: string): ParsedSimuladoResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Cole o conteúdo do simulado em JSON ou Markdown ou selecione um arquivo.');
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseSimuladoJson(trimmed, fileName);
  }

  return parseSimuladoMarkdown(trimmed, fileName);
}

export const SIMULADO_TEMPLATE_JSON = `{
  "titulo": "Simulado Direito Público #01",
  "banca": "FGV",
  "modeloCorrecao": "padrao",
  "notaCorteAlvo": 75,
  "tempoLimiteMinutos": 60,
  "questoes": [
    {
      "numero": 1,
      "materia": "Constitucional",
      "topico": "Processo Legislativo",
      "enunciado": "Sobre o veto presidencial no processo legislativo federal (CF/88), assinale a alternativa correta:",
      "alternativas": [
        { "letra": "A", "texto": "O Presidente da República tem o prazo de 15 dias corridos para vetar o projeto." },
        { "letra": "B", "texto": "O veto será apreciado em sessão conjunta, dentro de trinta dias a contar de seu recebimento, só podendo ser rejeitado pelo voto da maioria absoluta dos Deputados e Senadores." },
        { "letra": "C", "texto": "O veto parcial pode abranger apenas palavras isoladas de um artigo." },
        { "letra": "D", "texto": "A comunicação dos motivos do veto ao Presidente do Senado deve ocorrer em até 72 horas." }
      ],
      "gabarito": "B",
      "resolucao": "Art. 66, § 4º, CF/88: o veto será apreciado em sessão conjunta em 30 dias e só pode ser rejeitado por maioria absoluta. O prazo para vetar é de 15 dias ÚTEIS (§ 1º), a comunicação é em 48 horas (§ 1º) e o veto parcial só abrange texto integral de artigo, parágrafo, inciso ou alínea (§ 2º).",
      "fonte": "Art. 66, §§ 1º, 2º e 4º, CF/88"
    },
    {
      "numero": 2,
      "materia": "Administrativo",
      "topico": "Licitações (Lei 14.133/2021)",
      "enunciado": "Na Nova Lei de Licitações (Lei 14.133/2021), qual modalidade foi introduzida para contratações que envolvam inovação tecnológica ou soluções que a Administração não consiga definir previamente com precisão?",
      "alternativas": [
        { "letra": "A", "texto": "Tomada de Preços" },
        { "letra": "B", "texto": "Convite" },
        { "letra": "C", "texto": "Diálogo Competitivo" },
        { "letra": "D", "texto": "Pregão Especial" }
      ],
      "gabarito": "C",
      "resolucao": "O Diálogo Competitivo (Art. 28, V e Art. 32 da Lei 14.133/2021) é a nova modalidade voltada a inovações tecnológicas ou soluções complexas. Tomada de Preços e Convite foram extintas pela nova lei.",
      "fonte": "Art. 28, V e Art. 32, Lei 14.133/2021"
    }
  ]
}`;

export const SIMULADO_TEMPLATE_MD = `# Simulado Revisão Semanal #01
Banca: Cebraspe
Modelo: cebraspe_liquida
Nota de Corte: 75

## Constitucional
### Questão 1 — Direitos Fundamentais (Art. 5º)
O brasileiro naturalizado pode ser extraditado em caso de crime comum praticado antes da naturalização, ou de comprovado envolvimento em tráfico ilícito de entorpecentes e drogas afins, na forma da lei.
Gabarito: Certo
Resolução: Literalidade do Art. 5º, inciso LI, da Constituição Federal. O brasileiro nato nunca será extraditado; o naturalizado pode ser nas duas hipóteses citadas.
Fonte: Art. 5º, LI, CF/88

## Administrativo
### Questão 2 — Atos Administrativos
A administração pública pode revogar seus próprios atos, quando eivados de vícios que os tornam ilegais, porque deles não se originam direitos.
Gabarito: Errado
Resolução: Atos ilegais são ANULADOS (e não revogados). A revogação ocorre por motivo de conveniência ou oportunidade sobre atos válidos, respeitados os direitos adquiridos (Súmula 473 do STF).
Fonte: Súmula 473, STF

## Processo Civil
### Questão 3 — Normas Fundamentais
A respeito do princípio da cooperação no CPC/2015, assinale a alternativa correta:
A) Aplica-se exclusivamente às partes, não vinculando o magistrado.
B) Todos os sujeitos do processo devem cooperar entre si para que se obtenha, em tempo razoável, decisão de mérito justa e efetiva.
C) Permite ao juiz decidir questão de ordem pública sem oitiva prévia das partes.
D) Dispensa o contraditório nas tutelas de evidência.
Gabarito: B
Resolução: Reprodução fiel do Art. 6º do CPC/2015. O juiz também é sujeito do processo e se vincula ao dever de cooperação e à vedação à decisão surpresa (Art. 10, CPC).
Fonte: Art. 6º e Art. 10, CPC/2015
`;
