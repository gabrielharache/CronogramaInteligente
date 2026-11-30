import { EditalStatus, TipoEstudo } from '../types';
import {
  SmartEditalHierarchy,
  SmartSubjectGroup,
  SmartTopicItem,
  parseSmartEditalHierarchy,
  uid
} from './helpers';

const SUBJECT_PALETTE = [
  '#8C1C2C',
  '#1e3a8a',
  '#065f46',
  '#7c2d12',
  '#4c1d95',
  '#164e63',
  '#831843',
  '#374151',
  '#0f766e',
  '#9a3412',
  '#312e81',
  '#3f3f46'
];

export const EDITAL_TEMPLATE_JSON = `{
  "nome": "Concurso TCE-MA 2026",
  "cargo": "Auditor Estadual de Controle Externo",
  "banca": "FGV",
  "dataProva": "2026-11-29",
  "status": "Pretendo fazer",
  "materias": [
    {
      "nome": "Direito Constitucional",
      "cor": "#8C1C2C",
      "topicos": [
        {
          "titulo": "Direitos e Garantias Fundamentais",
          "tipoEstudo": "lei_seca",
          "artigosLei": "Arts. 5º ao 17 da CF/88",
          "jurisprudenciaRef": "Súmula Vinculante 11 e 25",
          "notas": "Atenção especial aos remédios constitucionais e prazos"
        },
        {
          "titulo": "Controle Concentrado e Difuso de Constitucionalidade",
          "tipoEstudo": "jurisprudencia",
          "artigosLei": "Arts. 102 e 103 da CF/88; Lei 9.868/1999",
          "jurisprudenciaRef": "Modulação de efeitos e legitimidade ativa no STF"
        },
        {
          "titulo": "Organização do Estado e Repartição de Competências",
          "tipoEstudo": "doutrina",
          "artigosLei": "Arts. 18 a 31 da CF/88"
        }
      ]
    },
    {
      "nome": "Direito Administrativo",
      "cor": "#1e3a8a",
      "topicos": [
        {
          "titulo": "Nova Lei de Licitações e Contratos Administrativos",
          "tipoEstudo": "lei_seca",
          "artigosLei": "Lei 14.133/2021 (Arts. 1º ao 75)",
          "notas": "Focar em modalidades, critérios de julgamento e dispensa/inexigibilidade"
        },
        {
          "titulo": "Improbidade Administrativa e Dolo Específico",
          "tipoEstudo": "lei_seca",
          "artigosLei": "Lei 8.429/1992 (atualizada pela Lei 14.230/2021)",
          "jurisprudenciaRef": "Tema 1199 do STF"
        },
        {
          "titulo": "Atos Administrativos: requisitos, atributos e extinção",
          "tipoEstudo": "doutrina"
        }
      ]
    },
    {
      "nome": "Controle Externo",
      "cor": "#065f46",
      "topicos": [
        {
          "titulo": "Fiscalização Contábil, Financeira e Orçamentária na CF/88",
          "tipoEstudo": "lei_seca",
          "artigosLei": "Arts. 70 a 75 da CF/88"
        },
        {
          "titulo": "Tomada e Prestação de Contas e Sanções do Tribunal de Contas",
          "tipoEstudo": "doutrina",
          "jurisprudenciaRef": "Tema 899 do STF (prescritibilidade)"
        }
      ]
    }
  ]
}`;

export const EDITAL_TEMPLATE_MD = `# Concurso TCE-MA 2026
**Cargo:** Auditor Estadual de Controle Externo
**Banca:** FGV
**Data da Prova:** 2026-11-29
**Status:** Pretendo fazer

## Direito Constitucional
- Direitos e Garantias Fundamentais: Arts. 5º ao 17 da CF/88 (Lei Seca)
- Controle Concentrado e Difuso de Constitucionalidade - Súmulas e Jurisprudência do STF (Jurisprudência)
- Organização do Estado, Poder Legislativo e Funções Essenciais à Justiça (Doutrina)

## Direito Administrativo
- Nova Lei de Licitações e Contratos - Lei 14.133/2021 (Lei Seca)
- Improbidade Administrativa e Dolo Específico - Lei 8.429/1992 e Tema 1199 do STF (Lei Seca)
- Regime Jurídico Administrativo, Poderes e Atos Administrativos (Doutrina)

## Controle Externo
- Fiscalização Contábil, Financeira e Orçamentária na CF/88 - Arts. 70 a 75 (Lei Seca)
- Lei Orgânica do TCE-MA e Regimento Interno (Lei Seca)`;

export const EDITAL_AI_PROMPT_JSON = `Atue como especialista em concursos públicos e planejamento de estudos.
Leia o edital em PDF anexado e extraia o conteúdo programático verticalizado para o cargo escolhido (se houver mais de um cargo no PDF e eu não especificar qual, extraia o cargo principal ou me avise no campo "cargo").

REGRAS OBRIGATÓRIAS:
1. Retorne APENAS um JSON válido, sem textos, comentários ou explicações antes ou depois do bloco JSON.
2. Quebre blocos grandes e numerados do edital em tópicos de estudo objetivos e equilibrados (ideais para sessões de 1h a 2h), mantendo toda a matéria exigida sem omitir nada relevante.
3. Classifique cada tópico em "tipoEstudo" usando EXATAMENTE um destes valores:
   - "lei_seca" (quando o foco principal for legislação específica, códigos ou artigos da CF/leis)
   - "jurisprudencia" (quando o edital citar súmulas, informativos ou entendimento dos tribunais superiores)
   - "doutrina" (teoria geral, português, raciocínio lógico, contabilidade, administração, etc.)
4. Sempre que o edital mencionar leis, artigos, códigos, decretos ou regimentos, preencha "artigosLei". Quando mencionar súmulas, temas repetitivos ou STF/STJ, preencha "jurisprudenciaRef".
5. Use a data da prova no formato "YYYY-MM-DD" (ou "" se ainda não estiver definida).
6. Para "status", use exatamente um destes: "Pretendo fazer", "Inscrito", "Aguardando edital" ou "Prova realizada".

FORMATO JSON EXATO ESPERADO:
{
  "nome": "Nome do Concurso / Órgão",
  "cargo": "Nome do Cargo / Área",
  "banca": "Nome da Banca (ex: FGV, Cebraspe, FCC)",
  "dataProva": "YYYY-MM-DD",
  "status": "Pretendo fazer",
  "materias": [
    {
      "nome": "Nome da Disciplina",
      "topicos": [
        {
          "titulo": "Título objetivo do tópico verticalizado",
          "tipoEstudo": "doutrina",
          "artigosLei": "Opcional: ex. Arts. 5º ao 17 da CF/88 ou Lei 14.133/2021",
          "jurisprudenciaRef": "Opcional: ex. Súmula Vinculante 11; Tema 899 STF",
          "notas": "Opcional: observação curta ou subitens agrupados"
        }
      ]
    }
  ]
}`;

export const EDITAL_AI_PROMPT_MD = `Atue como especialista em concursos públicos e planejamento de estudos.
Leia o edital em PDF anexado e monte o conteúdo programático verticalizado para o cargo escolhido em Markdown (.md).

REGRAS OBRIGATÓRIAS:
1. Retorne APENAS o conteúdo em Markdown seguindo exatamente a estrutura abaixo (sem comentários antes ou depois).
2. Quebre blocos grandes do edital em tópicos de estudo objetivos (1 por linha com hífen "- "), mantendo todos os assuntos do edital.
3. Indique no final de cada tópico, entre parênteses, o foco principal: (Doutrina), (Lei Seca) ou (Jurisprudência).
4. Cite as leis, artigos ou súmulas diretamente na linha do tópico quando existirem no edital.
5. Use a data da prova no formato YYYY-MM-DD (ou deixe em branco se não houver).

MODELO EXATO:
# Nome do Concurso / Órgão
**Cargo:** Nome do Cargo
**Banca:** Nome da Banca
**Data da Prova:** YYYY-MM-DD
**Status:** Pretendo fazer

## Nome da Disciplina 1
- Tópico verticalizado 1 - Lei X / Arts. Y (Lei Seca)
- Tópico verticalizado 2 - Súmula Z do STF (Jurisprudência)
- Tópico verticalizado 3 (Doutrina)

## Nome da Disciplina 2
- Tópico verticalizado 1 (Doutrina)`;

export interface EditalParseResult {
  hierarchy: SmartEditalHierarchy;
  formatoDetectado: 'json' | 'md';
  avisos: string[];
}

function stripCodeFences(input: string): string {
  let cleaned = input.replace(/^\uFEFF/, '').trim();
  const fenceMatch = cleaned.match(/^```(?:json|markdown|md|txt)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  // Also handle case where AI adds a brief sentence before a ```json block
  const embeddedJsonFence = cleaned.match(/```json\s*\r?\n([\s\S]*?)\r?\n```/i);
  if (embeddedJsonFence) {
    return embeddedJsonFence[1].trim();
  }
  return cleaned;
}

function normalizeDate(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const brMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (brMatch) {
    const [, d, m, y] = brMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
}

function normalizeStatus(raw: unknown): EditalStatus {
  const s = String(raw || '').toLowerCase().trim();
  if (s.includes('inscrito')) return 'Inscrito';
  if (s.includes('aguardando')) return 'Aguardando edital';
  if (s.includes('realizada') || s.includes('feito') || s.includes('conclu')) return 'Prova realizada';
  return 'Pretendo fazer';
}

function normalizeTipoEstudo(raw: unknown, titulo: string, artigos: string, juris: string): TipoEstudo {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'lei_seca' || s.includes('lei') || s.includes('seca') || s.includes('legisl')) {
    return 'lei_seca';
  }
  if (s === 'jurisprudencia' || s.includes('juris') || s.includes('sumula') || s.includes('súmula') || s.includes('informativ')) {
    return 'jurisprudencia';
  }
  if (s === 'doutrina' || s.includes('teoria') || s.includes('pdf') || s.includes('aula')) {
    return 'doutrina';
  }

  // Auto-classify fallback
  const lowerTitle = titulo.toLowerCase();
  if (juris.length > 0 || lowerTitle.includes('súmula') || lowerTitle.includes('sumula') || lowerTitle.includes('jurisprud')) {
    return 'jurisprudencia';
  }
  if (artigos.length > 0 || lowerTitle.includes('lei nº') || lowerTitle.includes('lei n.') || /\blei\s+\d/i.test(lowerTitle) || lowerTitle.includes('art.')) {
    return 'lei_seca';
  }
  return 'doutrina';
}

function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

function extractFallbackLegalRef(text: string): string {
  const matches: string[] = [];
  const patterns = [
    /Lei(?:\s+(?:Federal|Complementar|Estadual|Municipal))?\s+(?:n[ºo°]?\s*)?[\d\.\/]+/gi,
    /CF\/?88|Constituiç[aã]o\s+Federal(?:\s+de\s+1988)?/gi,
    /Art(?:igo)?s?\.?\s*\d+º?(?:\s*(?:ao?|a|e|-)\s*\d+º?)?(?:\s*(?:da|do)\s*[A-Za-z0-9\/\.\-]+)?/gi,
    /Decreto(?:-Lei)?\s+(?:n[ºo°]?\s*)?[\d\.\/]+/gi
  ];
  for (const pat of patterns) {
    const found = text.match(pat);
    if (found) {
      found.forEach((m) => {
        const clean = m.trim();
        if (!matches.includes(clean) && clean.length > 2) matches.push(clean);
      });
    }
  }
  return matches.slice(0, 3).join('; ');
}

function extractFallbackJurisRef(text: string): string {
  const matches: string[] = [];
  const patterns = [
    /Súmula(?:\s+Vinculante)?\s+(?:n[ºo°]?\s*)?\d+/gi,
    /Tema\s+(?:de\s+Repercussão\s+Geral|Repetitivo)?\s*(?:n[ºo°]?\s*)?\d+/gi
  ];
  for (const pat of patterns) {
    const found = text.match(pat);
    if (found) {
      found.forEach((m) => {
        const clean = m.trim();
        if (!matches.includes(clean) && clean.length > 2) matches.push(clean);
      });
    }
  }
  return matches.slice(0, 2).join('; ');
}

export function hierarchyToMarkdown(h: SmartEditalHierarchy): string {
  const lines: string[] = [];
  lines.push(`# ${h.nome || 'Edital'}`);
  if (h.cargo) lines.push(`**Cargo:** ${h.cargo}`);
  if (h.banca) lines.push(`**Banca:** ${h.banca}`);
  if (h.dataProva) lines.push(`**Data da Prova:** ${h.dataProva}`);
  if (h.status) lines.push(`**Status:** ${h.status}`);
  lines.push('');

  h.materias.forEach((mat) => {
    lines.push(`## ${mat.nome}`);
    mat.topicos.forEach((top) => {
      const tipoLabel =
        top.tipoEstudo === 'lei_seca'
          ? 'Lei Seca'
          : top.tipoEstudo === 'jurisprudencia'
            ? 'Jurisprudência'
            : 'Doutrina';
      const extras: string[] = [];
      if (top.artigosLei) extras.push(top.artigosLei);
      if (top.jurisprudenciaRef) extras.push(top.jurisprudenciaRef);
      const extraStr = extras.length > 0 ? ` — ${extras.join(' | ')}` : '';
      lines.push(`- ${top.titulo}${extraStr} (${tipoLabel})`);
    });
    lines.push('');
  });

  return lines.join('\n').trim();
}

function buildTopicItem(rawTopic: any, subjectName: string): SmartTopicItem | null {
  if (typeof rawTopic === 'string') {
    const titulo = rawTopic.trim();
    if (!titulo) return null;
    const artigosLei = extractFallbackLegalRef(titulo);
    const jurisprudenciaRef = extractFallbackJurisRef(titulo);
    return {
      id: uid() + Math.random().toString(36).slice(2, 6),
      titulo,
      materia: subjectName,
      tipoEstudo: normalizeTipoEstudo(undefined, titulo, artigosLei, jurisprudenciaRef),
      artigosLei,
      jurisprudenciaRef,
      notas: '',
      selected: true
    };
  }

  if (rawTopic && typeof rawTopic === 'object') {
    const titulo = String(
      rawTopic.titulo || rawTopic.nome || rawTopic.assunto || rawTopic.topico || rawTopic.title || ''
    ).trim();
    if (!titulo) return null;

    const artigosRaw = String(
      rawTopic.artigosLei || rawTopic.artigos_lei || rawTopic.artigos || rawTopic.lei || rawTopic.legislacao || ''
    ).trim();
    const jurisRaw = String(
      rawTopic.jurisprudenciaRef || rawTopic.jurisprudencia_ref || rawTopic.jurisprudencia || rawTopic.sumulas || ''
    ).trim();
    const notas = String(
      rawTopic.notas || rawTopic.observacoes || rawTopic.obs || rawTopic.descricao || ''
    ).trim();

    const artigosLei = artigosRaw || extractFallbackLegalRef(titulo);
    const jurisprudenciaRef = jurisRaw || extractFallbackJurisRef(titulo);
    const tipoEstudo = normalizeTipoEstudo(
      rawTopic.tipoEstudo || rawTopic.tipo_estudo || rawTopic.tipo || rawTopic.foco,
      titulo,
      artigosLei,
      jurisprudenciaRef
    );

    return {
      id: uid() + Math.random().toString(36).slice(2, 6),
      titulo,
      materia: subjectName,
      tipoEstudo,
      artigosLei,
      jurisprudenciaRef,
      notas,
      selected: true
    };
  }

  return null;
}

function parseEditalJson(cleanedText: string, defaultFileName?: string): EditalParseResult {
  let data: any;
  try {
    data = JSON.parse(cleanedText);
  } catch (err: any) {
    throw new Error(
      `JSON inválido: verifique vírgulas, aspas ou chaves não fechadas (${err?.message || 'erro de sintaxe'}).`
    );
  }

  const avisos: string[] = [];
  const fallbackName = defaultFileName
    ? defaultFileName.replace(/\.(json|md|txt|markdown)$/i, '').replace(/[-_]/g, ' ')
    : 'Novo Edital';

  let nome = fallbackName;
  let cargo = '';
  let banca = '';
  let dataProva = '';
  let status: EditalStatus = 'Pretendo fazer';
  const materias: SmartSubjectGroup[] = [];

  // Case A: Root is a flat array of topics or subject objects
  if (Array.isArray(data)) {
    const looksLikeSubjects = data.some((item) => item && typeof item === 'object' && (Array.isArray(item.topicos) || Array.isArray(item.assuntos) || Array.isArray(item.pontos)));
    if (looksLikeSubjects) {
      data.forEach((rawSubj, idx) => {
        if (!rawSubj || typeof rawSubj !== 'object') return;
        const subjName = String(rawSubj.nome || rawSubj.materia || rawSubj.disciplina || rawSubj.titulo || `Matéria ${idx + 1}`).trim();
        const rawList = rawSubj.topicos || rawSubj.assuntos || rawSubj.pontos || rawSubj.itens || [];
        if (!Array.isArray(rawList)) return;
        const topicos = rawList
          .map((t: any) => buildTopicItem(t, subjName))
          .filter((t: SmartTopicItem | null): t is SmartTopicItem => t !== null);
        if (topicos.length > 0) {
          materias.push({
            id: uid() + Math.random().toString(36).slice(2, 6),
            nome: subjName,
            cor: isValidHexColor(rawSubj.cor) ? rawSubj.cor.trim() : SUBJECT_PALETTE[materias.length % SUBJECT_PALETTE.length],
            selected: true,
            topicos
          });
        }
      });
    } else {
      // Flat array of topics with `materia` field
      const grouped = new Map<string, SmartTopicItem[]>();
      data.forEach((rawItem) => {
        if (!rawItem || typeof rawItem !== 'object') return;
        const subjName = String(rawItem.materia || rawItem.disciplina || 'Conhecimentos Gerais').trim();
        const item = buildTopicItem(rawItem, subjName);
        if (item) {
          if (!grouped.has(subjName)) grouped.set(subjName, []);
          grouped.get(subjName)!.push(item);
        }
      });
      grouped.forEach((topicos, subjName) => {
        materias.push({
          id: uid() + Math.random().toString(36).slice(2, 6),
          nome: subjName,
          cor: SUBJECT_PALETTE[materias.length % SUBJECT_PALETTE.length],
          selected: true,
          topicos
        });
      });
    }
  } else if (data && typeof data === 'object') {
    nome = String(data.nome || data.concurso || data.orgao || data.titulo || data.edital || fallbackName).trim();
    cargo = String(data.cargo || data.area || data.especialidade || '').trim();
    banca = String(data.banca || data.organizadora || '').trim();
    dataProva = normalizeDate(data.dataProva || data.data_prova || data.data || data.dataExame);
    status = normalizeStatus(data.status || data.situacao);

    const rawSubjects = data.materias || data.disciplinas || data.subjects || data.areas;
    const rawFlatTopics = data.topicos || data.pontos || data.assuntos;

    if (Array.isArray(rawSubjects)) {
      rawSubjects.forEach((rawSubj: any, idx: number) => {
        if (!rawSubj || typeof rawSubj !== 'object') return;
        const subjName = String(
          rawSubj.nome || rawSubj.materia || rawSubj.disciplina || rawSubj.titulo || `Matéria ${idx + 1}`
        ).trim();
        const rawList = rawSubj.topicos || rawSubj.assuntos || rawSubj.pontos || rawSubj.itens || [];
        if (!Array.isArray(rawList)) {
          avisos.push(`Matéria "${subjName}" não possui lista de tópicos válida e foi ignorada.`);
          return;
        }
        const topicos = rawList
          .map((t: any) => buildTopicItem(t, subjName))
          .filter((t: SmartTopicItem | null): t is SmartTopicItem => t !== null);

        if (topicos.length === 0) {
          avisos.push(`Matéria "${subjName}" estava vazia e foi ignorada.`);
          return;
        }

        materias.push({
          id: uid() + Math.random().toString(36).slice(2, 6),
          nome: subjName,
          cor: isValidHexColor(rawSubj.cor) ? rawSubj.cor.trim() : SUBJECT_PALETTE[materias.length % SUBJECT_PALETTE.length],
          selected: true,
          topicos
        });
      });
    } else if (Array.isArray(rawFlatTopics)) {
      const grouped = new Map<string, SmartTopicItem[]>();
      rawFlatTopics.forEach((rawItem: any) => {
        const subjName = String(rawItem?.materia || rawItem?.disciplina || 'Conhecimentos Gerais').trim();
        const item = buildTopicItem(rawItem, subjName);
        if (item) {
          if (!grouped.has(subjName)) grouped.set(subjName, []);
          grouped.get(subjName)!.push(item);
        }
      });
      grouped.forEach((topicos, subjName) => {
        materias.push({
          id: uid() + Math.random().toString(36).slice(2, 6),
          nome: subjName,
          cor: SUBJECT_PALETTE[materias.length % SUBJECT_PALETTE.length],
          selected: true,
          topicos
        });
      });
    } else {
      throw new Error(
        'Estrutura JSON não reconhecida: inclua o campo "materias" (lista de disciplinas com "topicos").'
      );
    }
  } else {
    throw new Error('O conteúdo JSON precisa ser um objeto { ... } ou uma lista [ ... ].');
  }

  const totalTopicos = materias.reduce((acc, m) => acc + m.topicos.length, 0);
  if (totalTopicos === 0) {
    throw new Error('Nenhum tópico válido foi encontrado no JSON. Verifique se cada matéria contém "topicos".');
  }

  const hierarchy: SmartEditalHierarchy = {
    nome,
    cargo,
    banca,
    dataProva,
    status,
    rawText: '',
    materias,
    totalTopicos
  };
  hierarchy.rawText = hierarchyToMarkdown(hierarchy);

  return {
    hierarchy,
    formatoDetectado: 'json',
    avisos
  };
}

export function parseEditalAuto(rawInput: string, defaultFileName?: string): EditalParseResult {
  const cleaned = stripCodeFences(rawInput);
  if (!cleaned) {
    throw new Error('Cole o conteúdo do edital (JSON ou Markdown) ou carregue um arquivo.');
  }

  const isJsonLike = cleaned.startsWith('{') || cleaned.startsWith('[');
  if (isJsonLike) {
    return parseEditalJson(cleaned, defaultFileName);
  }

  const hierarchy = parseSmartEditalHierarchy(cleaned, defaultFileName);
  if (hierarchy.totalTopicos === 0) {
    throw new Error(
      'Nenhum tópico foi identificado no texto. Use títulos com "## Matéria" e itens com "- Tópico" ou cole um JSON no modelo.'
    );
  }

  const avisos: string[] = [];
  if (hierarchy.materias.length === 1 && hierarchy.materias[0].nome === 'Conhecimentos Gerais') {
    avisos.push('Nenhuma disciplina com "## Nome da Matéria" foi detectada; os tópicos foram agrupados em "Conhecimentos Gerais".');
  }

  return {
    hierarchy,
    formatoDetectado: 'md',
    avisos
  };
}

export function parseEditalContentSafe(rawInput: string, defaultFileName?: string): SmartEditalHierarchy {
  try {
    return parseEditalAuto(rawInput, defaultFileName).hierarchy;
  } catch {
    return parseSmartEditalHierarchy(rawInput, defaultFileName);
  }
}
