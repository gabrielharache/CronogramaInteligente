import {
  AppState,
  BateriaQuestoes,
  Cronograma,
  Dificuldade,
  PontoEstudo,
  RevisaoAgendada,
  SubTopico,
  TipoEstudo,
  TipoRevisaoEspacada
} from '../types';
import { calcularDificuldadeAutomatica, calcularPercentualAcerto, uid } from './helpers';
import { validateAndParseBackup } from './storage';

export type TipoEstudoLabel = 'Doutrina' | 'Lei Seca' | 'Jurisprudência';

export interface SimpleQuestoesJSON {
  feitas: boolean;
  acertos: number;
  total: number;
  dificuldade?: 'facil' | 'medio' | 'dificil' | null;
  historico?: Array<{
    data: string;
    acertos: number;
    total: number;
    tipo?: string;
    notas?: string;
  }>;
}

export interface SimpleChecklistItemJSON {
  titulo: string;
  concluido: boolean;
}

export interface SimpleRevisaoJSON {
  tipo: TipoRevisaoEspacada;
  data: string;
  concluida: boolean;
  concluidaEm?: string;
  notas?: string;
}

export interface SimpleCardJSON {
  ordem?: number;
  data: string;
  datas?: string[];
  materia: string;
  nome: string;
  tipo: TipoEstudoLabel;
  concluido: boolean;
  questoes: SimpleQuestoesJSON;
  artigosLei?: string;
  jurisprudencia?: string;
  notas?: string;
  checklist?: SimpleChecklistItemJSON[];
  revisoes?: SimpleRevisaoJSON[];
}

export interface SimpleScheduleJSON {
  formato: 'cronograma-cards-v1';
  exportadoEm: string;
  cronograma: {
    nome: string;
    descricao?: string;
    dataProva?: string;
    cor?: string;
  };
  materiasCores?: Record<string, string>;
  cards: SimpleCardJSON[];
}

export interface CronogramaImportMeta {
  nome?: string;
  descricao?: string;
  dataProva?: string;
  cor?: string;
}

export type DetectedImportFormat =
  | 'simple_json'
  | 'simple_markdown'
  | 'markdown_table'
  | 'quick_list'
  | 'full_backup'
  | 'unknown';

export interface ParsedScheduleImport {
  format: DetectedImportFormat;
  formatLabel: string;
  cronogramaMeta?: CronogramaImportMeta;
  materiasCores?: Record<string, string>;
  cards: PontoEstudo[];
  fullBackup?: AppState;
  warnings: string[];
}

// ============================================================================
// Normalization Helpers
// ============================================================================

export function tipoEstudoToLabel(tipo?: TipoEstudo): TipoEstudoLabel {
  if (tipo === 'lei_seca') return 'Lei Seca';
  if (tipo === 'jurisprudencia') return 'Jurisprudência';
  return 'Doutrina';
}

export function normalizeTipoEstudo(raw: unknown): TipoEstudo {
  if (!raw) return 'doutrina';
  const str = String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    str === 'lei_seca' ||
    str === 'lei seca' ||
    str === 'leiseca' ||
    str.includes('lei seca') ||
    str.includes('letra de lei') ||
    str === 'lei' ||
    str === 'legislacao' ||
    str === 'artigos'
  ) {
    return 'lei_seca';
  }

  if (
    str === 'jurisprudencia' ||
    str === 'juris' ||
    str.includes('juris') ||
    str.includes('sumula') ||
    str.includes('informativo') ||
    str.includes('tese')
  ) {
    return 'jurisprudencia';
  }

  return 'doutrina';
}

export function isExplicitTipoToken(raw: string): boolean {
  const str = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return [
    'doutrina',
    'teoria',
    'lei seca',
    'lei_seca',
    'leiseca',
    'lei',
    'jurisprudencia',
    'juris',
    'sumulas',
    'sumula'
  ].includes(str);
}

export function normalizeDate(raw: unknown): string {
  if (!raw) return '';
  const s = String(raw).trim();
  if (!s || s === '-' || s === '—' || s.toLowerCase() === 'sem data' || s.toLowerCase() === 'a definir') {
    return '';
  }

  // ISO: YYYY-MM-DD (or ISO timestamp)
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // BR: DD/MM/YYYY or DD-MM-YYYY
  const br4Match = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (br4Match) {
    const [, d, m, y] = br4Match;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // BR short: DD/MM/YY
  const br2Match = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (br2Match) {
    const [, d, m, y2] = br2Match;
    const year = parseInt(y2, 10) >= 70 ? `19${y2}` : `20${y2}`;
    return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  return '';
}

export function parseMultipleDatesString(raw: string): { data: string; datas?: string[] } {
  const tokens = raw
    .split(/[,;]+/)
    .map(t => normalizeDate(t))
    .filter(Boolean);

  if (tokens.length === 0) return { data: '' };
  if (tokens.length === 1) return { data: tokens[0] };
  const unique = Array.from(new Set(tokens));
  return { data: unique[0], datas: unique.length > 1 ? unique : undefined };
}

export function normalizeDificuldade(raw: unknown): Dificuldade {
  if (!raw) return null;
  const s = String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (s === 'facil' || s === 'easy') return 'facil';
  if (s === 'medio' || s === 'media' || s === 'medium') return 'medio';
  if (s === 'dificil' || s === 'hard') return 'dificil';
  return null;
}

export function dificuldadeToLabel(dif: Dificuldade): string {
  if (dif === 'facil') return 'Fácil';
  if (dif === 'medio') return 'Médio';
  if (dif === 'dificil') return 'Difícil';
  return '';
}

export function normalizeTipoRevisao(raw: unknown): TipoRevisaoEspacada {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^r/i, '');
  if (s === '24h' || s === '1d') return '24h';
  if (s === '7d') return '7d';
  if (s === '30d') return '30d';
  if (s === '60d') return '60d';
  return 'personalizada';
}

export function parseBoolean(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  if (!raw) return false;
  const s = String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return ['true', 'sim', 's', 'yes', 'y', '1', 'x', 'ok', 'concluido', 'estudado', 'lido', 'feito', '✓', '✔'].includes(s);
}

export function parseQuestoesString(raw: string): {
  qFeitas: boolean;
  qAcertos: number | '';
  qTotal: number | '';
  dif: Dificuldade;
} {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed.toLowerCase() === 'pendente' || trimmed.toLowerCase() === 'nenhuma') {
    return { qFeitas: false, qAcertos: '', qTotal: '', dif: null };
  }

  // Matches "30/40", "30 / 40", "30 de 40", with optional trailing "(75% - Fácil)"
  const ratioMatch = trimmed.match(/(\d+)\s*(?:\/|de)\s*(\d+)/i);
  if (ratioMatch) {
    const acertos = parseInt(ratioMatch[1], 10);
    const total = parseInt(ratioMatch[2], 10);
    if (total <= 0) {
      return { qFeitas: false, qAcertos: '', qTotal: '', dif: null };
    }
    const clampedAcertos = Math.min(acertos, total);
    const dif = calcularDificuldadeAutomatica({ qAcertos: clampedAcertos, qTotal: total });
    return {
      qFeitas: true,
      qAcertos: clampedAcertos,
      qTotal: total,
      dif
    };
  }

  return { qFeitas: false, qAcertos: '', qTotal: '', dif: null };
}

function slugifyFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'cronograma';
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// Templates (Clean, Complete, Ready-to-Use)
// ============================================================================

export const SIMPLE_MARKDOWN_TEMPLATE = `# Cronograma: Concurso Exemplo 2026
> Prova: 2026-11-29
> Descrição: Ciclo de estudos com Doutrina, Lei Seca e Jurisprudência

## Direito Constitucional

### [x] Teoria Geral dos Direitos Fundamentais
- **Data:** 2026-09-01
- **Tipo:** Doutrina
- **Questões:** 30/40
- **Lei Seca:** Art. 5º da CF/88
- **Jurisprudência:** ADI 5766 STF
- **Notas:** Focar em eficácia horizontal e gerações de direitos.
- **Checklist:**
  - [x] Ler PDF da aula 01
  - [ ] Revisar grifos principais
- **Revisões:**
  - [x] 24h | 2026-09-02
  - [ ] 7d | 2026-09-08

### [ ] Art. 5º da CF/88 (Incisos I a XXX)
- **Data:** 2026-09-02
- **Tipo:** Lei Seca
- **Questões:** —
- **Lei Seca:** CF/88, Art. 5º, incisos I a XXX
- **Notas:** Leitura atenta dos prazos e exceções constitucionais.

## Direito Administrativo

### [ ] Improbidade Administrativa e Dolo Específico
- **Data:** 2026-09-03
- **Tipo:** Jurisprudência
- **Questões:** 16/20
- **Lei Seca:** Lei 8.429/92 (atualizada pela Lei 14.230/21)
- **Jurisprudência:** Tema 1199 STF
- **Notas:** Retroatividade da exigência de dolo específico.
`;

export const SIMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    formato: 'cronograma-cards-v1',
    cronograma: {
      nome: 'Concurso Exemplo 2026',
      descricao: 'Ciclo de estudos com Doutrina, Lei Seca e Jurisprudência',
      dataProva: '2026-11-29',
      cor: '#8C1C2C'
    },
    cards: [
      {
        ordem: 1,
        data: '2026-09-01',
        materia: 'Direito Constitucional',
        nome: 'Teoria Geral dos Direitos Fundamentais',
        tipo: 'Doutrina',
        concluido: true,
        questoes: {
          feitas: true,
          acertos: 30,
          total: 40
        },
        artigosLei: 'Art. 5º da CF/88',
        jurisprudencia: 'ADI 5766 STF',
        notas: 'Focar em eficácia horizontal e gerações de direitos.',
        checklist: [
          { titulo: 'Ler PDF da aula 01', concluido: true },
          { titulo: 'Revisar grifos principais', concluido: false }
        ],
        revisoes: [
          { tipo: '24h', data: '2026-09-02', concluida: true },
          { tipo: '7d', data: '2026-09-08', concluida: false }
        ]
      },
      {
        ordem: 2,
        data: '2026-09-02',
        materia: 'Direito Constitucional',
        nome: 'Art. 5º da CF/88 (Incisos I a XXX)',
        tipo: 'Lei Seca',
        concluido: false,
        questoes: {
          feitas: false,
          acertos: 0,
          total: 0
        },
        artigosLei: 'CF/88, Art. 5º, incisos I a XXX',
        notas: 'Leitura atenta dos prazos e exceções constitucionais.'
      },
      {
        ordem: 1,
        data: '2026-09-03',
        materia: 'Direito Administrativo',
        nome: 'Improbidade Administrativa e Dolo Específico',
        tipo: 'Jurisprudência',
        concluido: false,
        questoes: {
          feitas: true,
          acertos: 16,
          total: 20
        },
        artigosLei: 'Lei 8.429/92 (Lei 14.230/21)',
        jurisprudencia: 'Tema 1199 STF',
        notas: 'Retroatividade da exigência de dolo específico.'
      }
    ]
  },
  null,
  2
);

// ============================================================================
// Exporters (Clean JSON & Clean Markdown)
// ============================================================================

function pontoToSimpleCardJSON(p: PontoEstudo): SimpleCardJSON {
  const qTotalNum = typeof p.qTotal === 'number' ? p.qTotal : parseInt(String(p.qTotal), 10) || 0;
  const qAcertosNum = typeof p.qAcertos === 'number' ? p.qAcertos : parseInt(String(p.qAcertos), 10) || 0;
  const hasQuestions = Boolean(p.qFeitas) && qTotalNum > 0;
  const difAuto = calcularDificuldadeAutomatica(p);

  const questoes: SimpleQuestoesJSON = {
    feitas: hasQuestions,
    acertos: hasQuestions ? Math.min(qAcertosNum, qTotalNum) : 0,
    total: hasQuestions ? qTotalNum : 0
  };

  if (difAuto) {
    questoes.dificuldade = difAuto;
  }

  if (p.historicoQuestoes && p.historicoQuestoes.length > 0) {
    questoes.historico = p.historicoQuestoes.map(b => ({
      data: b.data,
      acertos: b.qAcertos,
      total: b.qTotal,
      ...(b.tipo ? { tipo: b.tipo } : {}),
      ...(b.notas ? { notas: b.notas } : {})
    }));
  }

  const card: SimpleCardJSON = {
    ...(typeof p.ordem === 'number' ? { ordem: p.ordem } : {}),
    data: p.data || '',
    ...(p.datas && p.datas.length > 1 ? { datas: p.datas } : {}),
    materia: p.materia || 'Geral',
    nome: p.titulo || 'Sem título',
    tipo: tipoEstudoToLabel(p.tipoEstudo),
    concluido: Boolean(p.lido),
    questoes
  };

  if (p.artigosLei?.trim()) card.artigosLei = p.artigosLei.trim();
  if (p.jurisprudenciaRef?.trim()) card.jurisprudencia = p.jurisprudenciaRef.trim();
  if (p.notas?.trim()) card.notas = p.notas.trim();

  if (p.subTopicos && p.subTopicos.length > 0) {
    card.checklist = p.subTopicos.map(st => ({
      titulo: st.titulo,
      concluido: Boolean(st.concluido)
    }));
  }

  if (p.revisoesEspacadas && p.revisoesEspacadas.length > 0) {
    card.revisoes = p.revisoesEspacadas.map(r => ({
      tipo: r.tipo,
      data: r.dataPrevista,
      concluida: Boolean(r.concluida),
      ...(r.concluidaEm ? { concluidaEm: r.concluidaEm } : {}),
      ...(r.notas ? { notas: r.notas } : {})
    }));
  }

  return card;
}

export function serializeScheduleToSimpleJSON(
  pontos: PontoEstudo[],
  cronograma?: Cronograma | null,
  materiasCores?: Record<string, string>
): string {
  const sorted = [...pontos].sort((a, b) => {
    if (a.data && b.data && a.data !== b.data) return a.data.localeCompare(b.data);
    if (a.data && !b.data) return -1;
    if (!a.data && b.data) return 1;
    const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
    const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
    if (oA !== oB) return oA - oB;
    return a.materia.localeCompare(b.materia, 'pt');
  });

  // Include only colors of subjects present in the exported cards
  const usedColors: Record<string, string> = {};
  if (materiasCores) {
    const usedSubjects = new Set(sorted.map(p => p.materia));
    usedSubjects.forEach(mat => {
      if (materiasCores[mat]) {
        usedColors[mat] = materiasCores[mat];
      }
    });
  }

  const payload: SimpleScheduleJSON = {
    formato: 'cronograma-cards-v1',
    exportadoEm: new Date().toISOString().slice(0, 10),
    cronograma: {
      nome: cronograma?.nome || 'Meu Cronograma',
      ...(cronograma?.descricao ? { descricao: cronograma.descricao } : {}),
      ...(cronograma?.dataProva ? { dataProva: cronograma.dataProva } : {}),
      ...(cronograma?.cor ? { cor: cronograma.cor } : {})
    },
    ...(Object.keys(usedColors).length > 0 ? { materiasCores: usedColors } : {}),
    cards: sorted.map(pontoToSimpleCardJSON)
  };

  return JSON.stringify(payload, null, 2);
}

export function serializeScheduleToMarkdown(
  pontos: PontoEstudo[],
  cronograma?: Cronograma | null,
  materiaOrder?: string[]
): string {
  const lines: string[] = [];

  lines.push(`# Cronograma: ${cronograma?.nome || 'Meu Cronograma'}`);
  if (cronograma?.dataProva) {
    lines.push(`> Prova: ${cronograma.dataProva}`);
  }
  if (cronograma?.descricao) {
    lines.push(`> Descrição: ${cronograma.descricao}`);
  }
  if (cronograma?.cor) {
    lines.push(`> Cor: ${cronograma.cor}`);
  }
  lines.push('');

  // Group cards by subject
  const grouped = new Map<string, PontoEstudo[]>();
  pontos.forEach(p => {
    const mat = p.materia || 'Geral';
    if (!grouped.has(mat)) grouped.set(mat, []);
    grouped.get(mat)!.push(p);
  });

  // Sort subjects respecting custom order if provided
  const subjects = Array.from(grouped.keys()).sort((a, b) => {
    if (materiaOrder && materiaOrder.length > 0) {
      const idxA = materiaOrder.indexOf(a);
      const idxB = materiaOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
    }
    return a.localeCompare(b, 'pt');
  });

  subjects.forEach(materia => {
    lines.push(`## ${materia}`);
    lines.push('');

    const subjectCards = [...(grouped.get(materia) || [])].sort((a, b) => {
      const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (oA !== oB) return oA - oB;
      if (a.data && b.data) return a.data.localeCompare(b.data);
      if (a.data) return -1;
      if (b.data) return 1;
      return a.titulo.localeCompare(b.titulo, 'pt');
    });

    subjectCards.forEach(p => {
      const checkMark = p.lido ? 'x' : ' ';
      lines.push(`### [${checkMark}] ${p.titulo}`);

      // Date(s)
      const dateStr =
        p.datas && p.datas.length > 1
          ? p.datas.join(', ')
          : p.data || 'Sem data';
      lines.push(`- **Data:** ${dateStr}`);

      // Type
      lines.push(`- **Tipo:** ${tipoEstudoToLabel(p.tipoEstudo)}`);

      // Logical order (only if set)
      if (typeof p.ordem === 'number') {
        lines.push(`- **Ordem:** ${p.ordem}`);
      }

      // Questions
      const qTotalNum = typeof p.qTotal === 'number' ? p.qTotal : parseInt(String(p.qTotal), 10) || 0;
      const qAcertosNum = typeof p.qAcertos === 'number' ? p.qAcertos : parseInt(String(p.qAcertos), 10) || 0;
      const difAuto = calcularDificuldadeAutomatica(p);
      if (p.qFeitas && qTotalNum > 0) {
        const pct = calcularPercentualAcerto(p);
        const difLabel = difAuto ? ` — ${dificuldadeToLabel(difAuto)}` : '';
        lines.push(`- **Questões:** ${Math.min(qAcertosNum, qTotalNum)}/${qTotalNum} (${pct ?? 0}%${difLabel})`);
      } else {
        lines.push(`- **Questões:** —`);
        if (difAuto) {
          lines.push(`- **Dificuldade:** ${dificuldadeToLabel(difAuto)}`);
        }
      }

      // Legal articles & Jurisprudence
      if (p.artigosLei?.trim()) {
        lines.push(`- **Lei Seca:** ${p.artigosLei.trim()}`);
      }
      if (p.jurisprudenciaRef?.trim()) {
        lines.push(`- **Jurisprudência:** ${p.jurisprudenciaRef.trim()}`);
      }

      // Notes
      if (p.notas?.trim()) {
        const noteLines = p.notas.trim().split(/\r?\n/);
        lines.push(`- **Notas:** ${noteLines[0]}`);
        for (let i = 1; i < noteLines.length; i++) {
          lines.push(`  ${noteLines[i]}`);
        }
      }

      // Checklist / Sub-topics
      if (p.subTopicos && p.subTopicos.length > 0) {
        lines.push(`- **Checklist:**`);
        p.subTopicos.forEach(st => {
          lines.push(`  - [${st.concluido ? 'x' : ' '}] ${st.titulo}`);
        });
      }

      // Spaced revisions
      if (p.revisoesEspacadas && p.revisoesEspacadas.length > 0) {
        lines.push(`- **Revisões:**`);
        p.revisoesEspacadas.forEach(rev => {
          const extras: string[] = [rev.tipo, rev.dataPrevista || 'Sem data'];
          if (rev.concluidaEm) extras.push(`concluída em ${rev.concluidaEm}`);
          if (rev.notas?.trim()) extras.push(rev.notas.trim());
          lines.push(`  - [${rev.concluida ? 'x' : ' '}] ${extras.join(' | ')}`);
        });
      }

      // Question history (only when multiple attempts or detailed history exists)
      if (p.historicoQuestoes && p.historicoQuestoes.length > 1) {
        lines.push(`- **Histórico Questões:**`);
        p.historicoQuestoes.forEach(b => {
          const parts = [b.data || 'Sem data', `${b.qAcertos}/${b.qTotal}`];
          if (b.tipo) parts.push(b.tipo);
          if (b.notas) parts.push(b.notas);
          lines.push(`  - ${parts.join(' | ')}`);
        });
      }

      lines.push('');
    });
  });

  return lines.join('\n').trim() + '\n';
}

export function downloadScheduleAsJSON(
  pontos: PontoEstudo[],
  cronograma?: Cronograma | null,
  materiasCores?: Record<string, string>
): void {
  const content = serializeScheduleToSimpleJSON(pontos, cronograma, materiasCores);
  const slug = slugifyFileName(cronograma?.nome || 'cronograma');
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerFileDownload(content, `${slug}-${dateStr}.json`, 'application/json');
}

export function downloadScheduleAsMarkdown(
  pontos: PontoEstudo[],
  cronograma?: Cronograma | null,
  materiaOrder?: string[]
): void {
  const content = serializeScheduleToMarkdown(pontos, cronograma, materiaOrder);
  const slug = slugifyFileName(cronograma?.nome || 'cronograma');
  const dateStr = new Date().toISOString().slice(0, 10);
  triggerFileDownload(content, `${slug}-${dateStr}.md`, 'text/markdown');
}

export function downloadTemplateFile(format: 'md' | 'json'): void {
  if (format === 'json') {
    triggerFileDownload(SIMPLE_JSON_TEMPLATE, 'modelo-cronograma.json', 'application/json');
  } else {
    triggerFileDownload(SIMPLE_MARKDOWN_TEMPLATE, 'modelo-cronograma.md', 'text/markdown');
  }
}

// ============================================================================
// Parsers / Importers (JSON + Markdown Card Blocks + Tables + Quick Lists)
// ============================================================================

function hydrateCardFromRawObject(item: Record<string, any>, idx: number): PontoEstudo {
  const now = Date.now();
  const titulo = String(
    item.nome ?? item.titulo ?? item.title ?? item.topic ?? item.assunto ?? 'Tópico de Estudo'
  ).trim();
  const materia = String(
    item.materia ?? item.disciplina ?? item.subject ?? 'Geral'
  ).trim() || 'Geral';

  const tipoEstudo = normalizeTipoEstudo(item.tipo ?? item.tipoEstudo ?? item.type);

  // Dates (primary + optional split dates)
  let data = '';
  let datas: string[] | undefined;

  if (Array.isArray(item.datas) && item.datas.length > 0) {
    const cleanDates = item.datas.map((d: unknown) => normalizeDate(d)).filter(Boolean);
    if (cleanDates.length > 0) {
      data = normalizeDate(item.data ?? item.date) || cleanDates[0];
      if (cleanDates.length > 1) {
        datas = Array.from(new Set(cleanDates));
      }
    }
  } else if (Array.isArray(item.datasExtras) && item.datasExtras.length > 0) {
    const primary = normalizeDate(item.data ?? item.date);
    const extras = item.datasExtras.map((d: unknown) => normalizeDate(d)).filter(Boolean);
    const all = Array.from(new Set([primary, ...extras].filter(Boolean)));
    data = all[0] || '';
    if (all.length > 1) datas = all;
  } else {
    const rawDateStr = String(item.data ?? item.date ?? '');
    if (rawDateStr.includes(',') || rawDateStr.includes(';')) {
      const parsedMulti = parseMultipleDatesString(rawDateStr);
      data = parsedMulti.data;
      datas = parsedMulti.datas;
    } else {
      data = normalizeDate(rawDateStr);
    }
  }

  // Concluido / Lido
  const lido = parseBoolean(item.concluido ?? item.lido ?? item.estudado ?? item.feito ?? item.done);

  // Questões (supports nested object, "30/40" string, or flat fields)
  let qFeitas = false;
  let qAcertos: number | '' = '';
  let qTotal: number | '' = '';
  let dif: Dificuldade = normalizeDificuldade(item.dificuldade ?? item.dif);
  let historicoQuestoes: BateriaQuestoes[] | undefined;

  if (typeof item.questoes === 'string') {
    const parsedQ = parseQuestoesString(item.questoes);
    qFeitas = parsedQ.qFeitas;
    qAcertos = parsedQ.qAcertos;
    qTotal = parsedQ.qTotal;
    if (!dif) dif = parsedQ.dif;
  } else if (typeof item.questoes === 'number' && item.questoes > 0) {
    qFeitas = true;
    qTotal = item.questoes;
    qAcertos = '';
  } else if (item.questoes && typeof item.questoes === 'object') {
    const qObj = item.questoes;
    const rawTotal = qObj.total ?? qObj.qTotal;
    const rawAcertos = qObj.acertos ?? qObj.qAcertos;
    const totalNum = rawTotal !== undefined && rawTotal !== '' && rawTotal !== null ? Number(rawTotal) : 0;
    const acertosNum = rawAcertos !== undefined && rawAcertos !== '' && rawAcertos !== null ? Number(rawAcertos) : 0;

    if (totalNum > 0) {
      qFeitas = qObj.feitas !== undefined ? parseBoolean(qObj.feitas) : true;
      qTotal = totalNum;
      qAcertos = Math.min(Math.max(0, acertosNum), totalNum);
    } else if (parseBoolean(qObj.feitas)) {
      qFeitas = true;
    }

    if (qObj.dificuldade || qObj.dif) {
      dif = normalizeDificuldade(qObj.dificuldade ?? qObj.dif);
    }

    if (Array.isArray(qObj.historico) && qObj.historico.length > 0) {
      historicoQuestoes = qObj.historico
        .map((h: any, hIdx: number): BateriaQuestoes | null => {
          const hTotal = Number(h.total ?? h.qTotal ?? 0);
          const hAcertos = Math.min(Math.max(0, Number(h.acertos ?? h.qAcertos ?? 0)), hTotal);
          if (hTotal <= 0) return null;
          const pct = Math.round((hAcertos / hTotal) * 100);
          return {
            id: h.id || uid() + hIdx,
            data: normalizeDate(h.data) || data,
            qAcertos: hAcertos,
            qTotal: hTotal,
            pct,
            dif: normalizeDificuldade(h.dificuldade ?? h.dif) || calcularDificuldadeAutomatica({ qAcertos: hAcertos, qTotal: hTotal }),
            tipo: h.tipo ? String(h.tipo) : `Bateria #${hIdx + 1}`,
            notas: h.notas ? String(h.notas) : undefined,
            createdAt: typeof h.createdAt === 'number' ? h.createdAt : now + hIdx
          };
        })
        .filter((x: BateriaQuestoes | null): x is BateriaQuestoes => x !== null);
    }
  } else {
    // Flat fields fallback (e.g. PontoEstudo format or custom JSON)
    const rawTotal = item.qTotal ?? item.totalQuestoes;
    const rawAcertos = item.qAcertos ?? item.acertos;
    const totalNum = rawTotal !== undefined && rawTotal !== '' && rawTotal !== null ? Number(rawTotal) : 0;
    const acertosNum = rawAcertos !== undefined && rawAcertos !== '' && rawAcertos !== null ? Number(rawAcertos) : 0;

    if (totalNum > 0) {
      qFeitas = item.qFeitas !== undefined ? parseBoolean(item.qFeitas) : true;
      qTotal = totalNum;
      qAcertos = Math.min(Math.max(0, acertosNum), totalNum);
    } else if (parseBoolean(item.qFeitas)) {
      qFeitas = true;
    }
  }

  // Top-level historicoQuestoes fallback
  if (!historicoQuestoes && Array.isArray(item.historicoQuestoes) && item.historicoQuestoes.length > 0) {
    historicoQuestoes = item.historicoQuestoes
      .map((h: any, hIdx: number): BateriaQuestoes | null => {
        const hTotal = Number(h.total ?? h.qTotal ?? 0);
        const hAcertos = Math.min(Math.max(0, Number(h.acertos ?? h.qAcertos ?? 0)), hTotal);
        if (hTotal <= 0) return null;
        const pct = Math.round((hAcertos / hTotal) * 100);
        return {
          id: h.id || uid() + hIdx,
          data: normalizeDate(h.data) || data,
          qAcertos: hAcertos,
          qTotal: hTotal,
          pct,
          dif: normalizeDificuldade(h.dificuldade ?? h.dif) || calcularDificuldadeAutomatica({ qAcertos: hAcertos, qTotal: hTotal }),
          tipo: h.tipo ? String(h.tipo) : `Bateria #${hIdx + 1}`,
          notas: h.notas ? String(h.notas) : undefined,
          createdAt: typeof h.createdAt === 'number' ? h.createdAt : now + hIdx
        };
      })
      .filter((x: BateriaQuestoes | null): x is BateriaQuestoes => x !== null);
  }

  // Auto-calculate difficulty if questions are filled
  if (!dif && qTotal !== '' && Number(qTotal) > 0) {
    dif = calcularDificuldadeAutomatica({ qAcertos, qTotal });
  }

  // Legal references, jurisprudence, notes
  const artigosLei = String(item.artigosLei ?? item.leiSeca ?? item.lei ?? item.artigos ?? item.law ?? '').trim();
  const jurisprudenciaRef = String(item.jurisprudencia ?? item.jurisprudenciaRef ?? item.juris ?? item.sumulas ?? '').trim();
  const notas = String(item.notas ?? item.anotacoes ?? item.observacoes ?? item.notes ?? '').trim();

  // Checklist / SubTopicos
  const rawChecklist = item.checklist ?? item.subTopicos ?? item.subtopicos;
  let subTopicos: SubTopico[] | undefined;
  if (Array.isArray(rawChecklist) && rawChecklist.length > 0) {
    subTopicos = rawChecklist
      .map((st: any, stIdx: number): SubTopico | null => {
        if (typeof st === 'string') {
          const checkM = st.trim().match(/^\[([ xX✓✔])\]\s*(.+)$/);
          if (checkM) {
            return {
              id: uid() + stIdx,
              titulo: checkM[2].trim(),
              concluido: checkM[1].trim() !== ''
            };
          }
          return st.trim() ? { id: uid() + stIdx, titulo: st.trim(), concluido: false } : null;
        }
        if (st && typeof st === 'object') {
          const stTitle = String(st.titulo ?? st.nome ?? st.title ?? '').trim();
          if (!stTitle) return null;
          return {
            id: st.id || uid() + stIdx,
            titulo: stTitle,
            concluido: parseBoolean(st.concluido ?? st.done ?? st.feito)
          };
        }
        return null;
      })
      .filter((x: SubTopico | null): x is SubTopico => x !== null);
  }

  // Revisoes Espacadas
  const rawRevisoes = item.revisoes ?? item.revisoesEspacadas;
  let revisoesEspacadas: RevisaoAgendada[] | undefined;
  if (Array.isArray(rawRevisoes) && rawRevisoes.length > 0) {
    revisoesEspacadas = rawRevisoes
      .map((r: any, rIdx: number): RevisaoAgendada | null => {
        if (!r || typeof r !== 'object') return null;
        const dataPrevista = normalizeDate(r.data ?? r.dataPrevista);
        const concluida = parseBoolean(r.concluida ?? r.concluido ?? r.done);
        const concluidaEm = normalizeDate(r.concluidaEm);
        return {
          id: r.id || uid() + rIdx,
          tipo: normalizeTipoRevisao(r.tipo),
          dataPrevista,
          concluida,
          ...(concluidaEm ? { concluidaEm } : {}),
          ...(r.notas ? { notas: String(r.notas).trim() } : {}),
          createdAt: typeof r.createdAt === 'number' ? r.createdAt : now + rIdx
        };
      })
      .filter((x: RevisaoAgendada | null): x is RevisaoAgendada => x !== null);
  }

  const ordem = typeof item.ordem === 'number' && !isNaN(item.ordem)
    ? item.ordem
    : (typeof item.ordem === 'string' && /^\d+$/.test(item.ordem.trim()) ? parseInt(item.ordem.trim(), 10) : undefined);

  return {
    id: uid() + '-' + idx,
    data,
    ...(datas ? { datas } : {}),
    materia,
    titulo,
    tipoEstudo,
    artigosLei,
    jurisprudenciaRef,
    notas,
    lido,
    qFeitas,
    qTotal,
    qAcertos,
    dif,
    ...(historicoQuestoes && historicoQuestoes.length > 0 ? { historicoQuestoes } : {}),
    ...(revisoesEspacadas && revisoesEspacadas.length > 0 ? { revisoesEspacadas } : {}),
    ...(subTopicos && subTopicos.length > 0 ? { subTopicos } : {}),
    ...(ordem !== undefined ? { ordem } : {}),
    showNotes: Boolean(notas),
    createdAt: now + idx,
    updatedAt: now + idx
  };
}

// Parse structured Card-Block Markdown (### [x] Card Title + bullet fields)
function parseStructuredCardMarkdown(text: string): {
  cronogramaMeta: CronogramaImportMeta;
  cards: PontoEstudo[];
} {
  const lines = text.split(/\r?\n/);
  const cronogramaMeta: CronogramaImportMeta = {};
  const rawCards: Array<Record<string, any>> = [];

  let currentSubject = 'Geral';
  let currentCard: Record<string, any> | null = null;
  let activeSubSection: 'checklist' | 'revisoes' | 'historico' | 'notas' | null = null;

  const flushCard = () => {
    if (currentCard && currentCard.nome) {
      rawCards.push(currentCard);
    }
    currentCard = null;
    activeSubSection = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      if (activeSubSection === 'notas' && currentCard) {
        // Keep paragraph separation only if more note lines follow; ignore trailing blanks
      }
      continue;
    }

    // Horizontal rule separator
    if (/^[-*_]{3,}$/.test(trimmed)) {
      continue;
    }

    // H1: Schedule title (# Cronograma: Nome or # Nome)
    const h1Match = trimmed.match(/^#\s+(.+)$/);
    if (h1Match && !trimmed.startsWith('##')) {
      const titleText = h1Match[1].replace(/\*\*/g, '').trim();
      const stripped = titleText.replace(/^cronograma\s*:\s*/i, '').trim();
      if (!cronogramaMeta.nome && stripped) {
        cronogramaMeta.nome = stripped;
      }
      continue;
    }

    // Blockquote metadata at top (> Prova: ..., > Descrição: ..., > Cor: ...)
    const quoteMatch = trimmed.match(/^>\s*(.+)$/);
    if (quoteMatch && !currentCard) {
      const qContent = quoteMatch[1].replace(/\*\*/g, '').trim();
      const kv = qContent.match(/^([^:]+):\s*(.+)$/);
      if (kv) {
        const key = kv[1].trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const val = kv[2].trim();
        if (key.includes('prova') || key === 'data') {
          cronogramaMeta.dataProva = normalizeDate(val) || val;
        } else if (key.includes('desc')) {
          cronogramaMeta.descricao = val;
        } else if (key === 'cor' || key === 'color') {
          cronogramaMeta.cor = val;
        } else if (key === 'nome' || key === 'cronograma') {
          cronogramaMeta.nome = val;
        }
      }
      continue;
    }

    // H2: Subject (## Direito Constitucional)
    const h2Match = trimmed.match(/^##\s+(.+)$/);
    if (h2Match && !trimmed.startsWith('###')) {
      flushCard();
      currentSubject = h2Match[1].replace(/\*\*/g, '').replace(/^mat[eé]ria\s*:\s*/i, '').trim() || currentSubject;
      continue;
    }

    // H3: Card Header (### [x] Nome do Card or ### Nome do Card)
    const h3Match = trimmed.match(/^###\s+(.+)$/);
    if (h3Match) {
      flushCard();
      let headerBody = h3Match[1].trim();
      let concluido = false;

      const cbMatch = headerBody.match(/^\[([ xX✓✔])\]\s*(.+)$/);
      if (cbMatch) {
        concluido = cbMatch[1].trim() !== '';
        headerBody = cbMatch[2].trim();
      }

      currentCard = {
        materia: currentSubject,
        nome: headerBody.replace(/\*\*/g, '').trim(),
        concluido,
        checklist: [],
        revisoes: [],
        historicoQuestoes: []
      };
      activeSubSection = null;
      continue;
    }

    // Inside a card: check indented sub-items first
    if (currentCard) {
      const isIndented = /^\s{2,}/.test(rawLine) || rawLine.startsWith('\t');

      if (isIndented && activeSubSection) {
        if (activeSubSection === 'checklist') {
          const itemM = trimmed.match(/^[-*+]\s*(?:\[([ xX✓✔])\]\s*)?(.+)$/);
          if (itemM) {
            currentCard.checklist.push({
              titulo: itemM[2].trim(),
              concluido: Boolean(itemM[1] && itemM[1].trim() !== '')
            });
            continue;
          }
        } else if (activeSubSection === 'revisoes') {
          const revM = trimmed.match(/^[-*+]\s*(?:\[([ xX✓✔])\]\s*)?(.+)$/);
          if (revM) {
            const concluida = Boolean(revM[1] && revM[1].trim() !== '');
            const parts = revM[2].split('|').map(p => p.trim());
            const tipo = normalizeTipoRevisao(parts[0]);
            const dataPrevista = normalizeDate(parts[1] || '');
            let concluidaEm = '';
            let notasRev = '';
            for (let pIdx = 2; pIdx < parts.length; pIdx++) {
              const part = parts[pIdx];
              const concMatch = part.match(/conclu[ií]da(?:\s+em)?\s*:?\s*(.+)/i);
              if (concMatch) {
                concluidaEm = normalizeDate(concMatch[1]);
              } else {
                notasRev = notasRev ? `${notasRev} | ${part}` : part;
              }
            }
            currentCard.revisoes.push({
              tipo,
              data: dataPrevista,
              concluida,
              ...(concluidaEm ? { concluidaEm } : {}),
              ...(notasRev ? { notas: notasRev } : {})
            });
            continue;
          }
        } else if (activeSubSection === 'historico') {
          const histM = trimmed.match(/^[-*+]\s*(.+)$/);
          if (histM) {
            const parts = histM[1].split('|').map(p => p.trim());
            // Expected: data | acertos/total | tipo? | notas?
            let hData = '';
            let hQ = { qFeitas: false, qAcertos: '' as number | '', qTotal: '' as number | '' };
            let hTipo = '';
            let hNotas = '';

            parts.forEach((part) => {
              if (!hData && normalizeDate(part)) {
                hData = normalizeDate(part);
              } else if (!hQ.qFeitas && /\d+\s*(?:\/|de)\s*\d+/.test(part)) {
                hQ = parseQuestoesString(part);
              } else if (!hTipo) {
                hTipo = part;
              } else {
                hNotas = hNotas ? `${hNotas} | ${part}` : part;
              }
            });

            if (hQ.qTotal && Number(hQ.qTotal) > 0) {
              currentCard.historicoQuestoes.push({
                data: hData,
                acertos: Number(hQ.qAcertos) || 0,
                total: Number(hQ.qTotal),
                ...(hTipo ? { tipo: hTipo } : {}),
                ...(hNotas ? { notas: hNotas } : {})
              });
            }
            continue;
          }
        } else if (activeSubSection === 'notas') {
          currentCard.notas = currentCard.notas ? `${currentCard.notas}\n${trimmed}` : trimmed;
          continue;
        }
      }

      // Field line: `- **Campo:** Valor` or `- Campo: Valor` or `**Campo:** Valor`
      const fieldMatch = trimmed.match(/^(?:[-*+]\s+)?\*{0,2}([^*:]{2,32}?)\*{0,2}\s*:\*{0,2}\s*(.*)$/);
      if (fieldMatch) {
        const rawKey = fieldMatch[1]
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        const val = fieldMatch[2].trim();

        if (rawKey === 'data' || rawKey === 'datas' || rawKey === 'date') {
          activeSubSection = null;
          const multi = parseMultipleDatesString(val);
          currentCard.data = multi.data;
          if (multi.datas) currentCard.datas = multi.datas;
          continue;
        }
        if (rawKey === 'materia' || rawKey === 'disciplina' || rawKey === 'subject') {
          activeSubSection = null;
          if (val) currentCard.materia = val;
          continue;
        }
        if (rawKey === 'nome' || rawKey === 'titulo' || rawKey === 'topico' || rawKey === 'assunto') {
          activeSubSection = null;
          if (val) currentCard.nome = val;
          continue;
        }
        if (rawKey === 'tipo' || rawKey === 'tipo de estudo' || rawKey === 'categoria' || rawKey === 'foco') {
          activeSubSection = null;
          currentCard.tipo = val;
          continue;
        }
        if (rawKey === 'ordem' || rawKey === 'sequencia') {
          activeSubSection = null;
          const n = parseInt(val.replace('#', ''), 10);
          if (!isNaN(n)) currentCard.ordem = n;
          continue;
        }
        if (rawKey === 'concluido' || rawKey === 'estudado' || rawKey === 'lido' || rawKey === 'status') {
          activeSubSection = null;
          currentCard.concluido = parseBoolean(val);
          continue;
        }
        if (rawKey === 'questoes' || rawKey === 'exercicios' || rawKey === 'questao') {
          activeSubSection = null;
          currentCard.questoes = val;
          continue;
        }
        if (rawKey === 'dificuldade' || rawKey === 'nivel') {
          activeSubSection = null;
          currentCard.dificuldade = val;
          continue;
        }
        if (rawKey === 'lei seca' || rawKey === 'artigos' || rawKey === 'artigos de lei' || rawKey === 'lei' || rawKey === 'legislacao') {
          activeSubSection = null;
          currentCard.artigosLei = val;
          continue;
        }
        if (rawKey === 'jurisprudencia' || rawKey === 'juris' || rawKey === 'sumulas' || rawKey === 'informativos') {
          activeSubSection = null;
          currentCard.jurisprudencia = val;
          continue;
        }
        if (rawKey === 'notas' || rawKey === 'anotacoes' || rawKey === 'resumo' || rawKey === 'observacoes' || rawKey === 'obs') {
          activeSubSection = 'notas';
          currentCard.notas = val;
          continue;
        }
        if (rawKey === 'checklist' || rawKey === 'subtopicos' || rawKey === 'sub-topicos' || rawKey === 'tarefas') {
          activeSubSection = 'checklist';
          if (val) {
            val.split(';').map(s => s.trim()).filter(Boolean).forEach(s => {
              currentCard!.checklist.push(s);
            });
          }
          continue;
        }
        if (rawKey === 'revisoes' || rawKey === 'revisao' || rawKey === 'revisoes espacadas' || rawKey === 'revisao espacada') {
          activeSubSection = 'revisoes';
          continue;
        }
        if (rawKey.includes('historico')) {
          activeSubSection = 'historico';
          continue;
        }
      }

      // Unindented continuation of notes if no other marker matched
      if (activeSubSection === 'notas' && !trimmed.startsWith('-')) {
        currentCard.notas = currentCard.notas ? `${currentCard.notas}\n${trimmed}` : trimmed;
      }
    }
  }

  flushCard();

  const cards = rawCards.map((rc, idx) => hydrateCardFromRawObject(rc, idx));
  return { cronogramaMeta, cards };
}

// Parse Markdown Tables with header-aware column detection & Quick Pipe Lists
function parseCompactMarkdown(text: string): {
  format: 'markdown_table' | 'quick_list';
  cronogramaMeta: CronogramaImportMeta;
  cards: PontoEstudo[];
} {
  const lines = text.split(/\r?\n/);
  const cronogramaMeta: CronogramaImportMeta = {};
  const rawCards: Array<Record<string, any>> = [];

  let currentSubject = 'Geral';
  let hasExplicitSubjectHeading = false;
  let tableHeaderMap: string[] | null = null;
  let foundTable = false;

  const mapHeaderName = (cell: string): string => {
    const k = cell
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (k.includes('data')) return 'data';
    if (k.includes('materia') || k.includes('disciplina')) return 'materia';
    if (k.includes('nome') || k.includes('titulo') || k.includes('topico') || k.includes('assunto') || k.includes('card')) return 'nome';
    if (k.includes('tipo') || k.includes('foco')) return 'tipo';
    if (k.includes('quest') || k.includes('acerto')) return 'questoes';
    if (k.includes('conclu') || k.includes('status') || k.includes('lido') || k.includes('feito')) return 'concluido';
    if (k.includes('lei') || k.includes('artigo')) return 'artigosLei';
    if (k.includes('juris') || k.includes('sumula')) return 'jurisprudencia';
    if (k.includes('dif') || k.includes('nivel')) return 'dificuldade';
    if (k.includes('nota') || k.includes('obs') || k.includes('resumo')) return 'notas';
    if (k.includes('ordem')) return 'ordem';
    return 'unknown';
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      tableHeaderMap = null;
      continue;
    }

    // Quote metadata
    if (trimmed.startsWith('>')) {
      const qContent = trimmed.slice(1).replace(/\*\*/g, '').trim();
      const kv = qContent.match(/^([^:]+):\s*(.+)$/);
      if (kv) {
        const key = kv[1].trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const val = kv[2].trim();
        if (key.includes('prova')) cronogramaMeta.dataProva = normalizeDate(val) || val;
        else if (key.includes('desc')) cronogramaMeta.descricao = val;
        else if (key === 'cor') cronogramaMeta.cor = val;
      }
      continue;
    }

    // Headings
    const headerMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headerMatch) {
      tableHeaderMap = null;
      const hText = headerMatch[2].replace(/\*\*/g, '').trim();
      if (/^cronograma\s*:/i.test(hText)) {
        cronogramaMeta.nome = hText.replace(/^cronograma\s*:\s*/i, '').trim();
      } else {
        currentSubject = hText.replace(/[:#]/g, '').trim() || currentSubject;
        hasExplicitSubjectHeading = true;
      }
      continue;
    }

    // Markdown Table row
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map(c => c.trim());

      // Divider row |---|---|
      if (cells.every(c => /^:?-{2,}:?$/.test(c) || c === '')) {
        continue;
      }

      // Detect header row
      const mapped = cells.map(mapHeaderName);
      const recognizedCount = mapped.filter(m => m !== 'unknown').length;
      if (!tableHeaderMap && recognizedCount >= 2 && !normalizeDate(cells[0])) {
        tableHeaderMap = mapped;
        foundTable = true;
        continue;
      }

      foundTable = true;
      const cardObj: Record<string, any> = { materia: currentSubject };

      if (tableHeaderMap) {
        cells.forEach((cellVal, colIdx) => {
          const field = tableHeaderMap![colIdx];
          if (field && field !== 'unknown' && cellVal) {
            cardObj[field] = cellVal;
          }
        });
      } else {
        // Fallback positional table parsing
        const parsedRow = parseSmartPipeTokens(cells, currentSubject, hasExplicitSubjectHeading);
        Object.assign(cardObj, parsedRow);
      }

      if (cardObj.nome) {
        rawCards.push(cardObj);
      }
      continue;
    }

    tableHeaderMap = null;

    // List / Checklist item: - [x] ... | ...
    const listMatch = trimmed.match(/^([-*+]|\d+\.)\s*(?:\[([ xX✓✔])\]\s*)?(.+)$/);
    if (listMatch) {
      const concluido = Boolean(listMatch[2] && listMatch[2].trim() !== '');
      const body = listMatch[3].trim();

      if (body.includes('|')) {
        const tokens = body.split('|').map(t => t.trim());
        const parsedObj = parseSmartPipeTokens(tokens, currentSubject, hasExplicitSubjectHeading);
        parsedObj.concluido = parsedObj.concluido || concluido;
        if (parsedObj.nome) {
          rawCards.push(parsedObj);
        }
        continue;
      }

      // Colon format: "Matéria: Título (Lei Seca)"
      if (body.includes(':') && !body.startsWith('http')) {
        const colonIdx = body.indexOf(':');
        const left = body.slice(0, colonIdx).trim();
        const right = body.slice(colonIdx + 1).trim();
        if (left.length <= 40 && right.length > 0 && !/^(art|lei|obs|nota)/i.test(left)) {
          const { cleanTitle, tipo } = extractInlineTypeTag(right);
          rawCards.push({
            materia: left || currentSubject,
            nome: cleanTitle,
            tipo,
            concluido
          });
          continue;
        }
      }

      const { cleanTitle, tipo } = extractInlineTypeTag(body);
      rawCards.push({
        materia: currentSubject,
        nome: cleanTitle,
        tipo,
        concluido
      });
      continue;
    }

    // Plain non-empty line fallback
    if (trimmed.length > 2) {
      const { cleanTitle, tipo } = extractInlineTypeTag(trimmed);
      rawCards.push({
        materia: currentSubject,
        nome: cleanTitle,
        tipo,
        concluido: false
      });
    }
  }

  return {
    format: foundTable ? 'markdown_table' : 'quick_list',
    cronogramaMeta,
    cards: rawCards.map((rc, idx) => hydrateCardFromRawObject(rc, idx))
  };
}

function extractInlineTypeTag(text: string): { cleanTitle: string; tipo: TipoEstudo } {
  const lower = text.toLowerCase();
  let tipo: TipoEstudo = 'doutrina';
  if (lower.includes('(lei seca)') || lower.includes('[lei seca]') || lower.includes('letra de lei')) {
    tipo = 'lei_seca';
  } else if (lower.includes('(jurisprudência)') || lower.includes('(jurisprudencia)') || lower.includes('[jurisprudência]') || lower.includes('(súmulas)')) {
    tipo = 'jurisprudencia';
  }
  const cleanTitle = text
    .replace(/[\(\[](lei seca|jurisprud[êe]ncia|s[úu]mulas|doutrina)[\)\]]/gi, '')
    .trim();
  return { cleanTitle, tipo };
}

/**
 * Smart pipe token classifier:
 * Works cleanly for BOTH:
 * - Under `# Direito Constitucional`: `2026-09-01 | Teoria Geral | Doutrina | 30/40 | Notas`
 * - Standalone without `# Matéria`: `2026-09-01 | Direito Constitucional | Teoria Geral | Doutrina | Notas`
 */
function parseSmartPipeTokens(
  tokens: string[],
  currentSubject: string,
  hasExplicitSubjectHeading: boolean
): Record<string, any> {
  const result: Record<string, any> = { materia: currentSubject };
  const remainingTextTokens: string[] = [];

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token || token === '-' || token === '—') continue;

    // 1. Date token (single or comma-separated dates)
    if (!result.data) {
      const multiDate = parseMultipleDatesString(token);
      if (multiDate.data && /^[\d\/\-\.,;\s]+$/.test(token)) {
        result.data = multiDate.data;
        if (multiDate.datas) result.datas = multiDate.datas;
        continue;
      }
    }

    // 2. Explicit Study Type token
    if (!result.tipo && isExplicitTipoToken(token)) {
      result.tipo = token;
      continue;
    }

    // 3. Questions ratio token (e.g. "30/40", "Questões: 30/40", "16/20 (80%)")
    if (!result.questoes && /^(?:quest[õo]es\s*:?\s*)?\d+\s*(?:\/|de)\s*\d+(?:\s*\([^)]*\))?$/i.test(token)) {
      result.questoes = token;
      continue;
    }

    // 4. Key: Value tagged tokens inside pipes (e.g. "Lei: Art. 5º", "Juris: SV 13")
    const tagMatch = token.match(/^(lei\s*seca|lei|artigos?|juris(?:prud[êe]ncia)?|notas?|obs)\s*:\s*(.+)$/i);
    if (tagMatch) {
      const k = tagMatch[1].toLowerCase();
      const v = tagMatch[2].trim();
      if (k.startsWith('lei') || k.startsWith('art')) result.artigosLei = v;
      else if (k.startsWith('juris')) result.jurisprudencia = v;
      else result.notas = result.notas ? `${result.notas} | ${v}` : v;
      continue;
    }

    remainingTextTokens.push(token);
  }

  // Assign remaining free-text tokens intelligently:
  // If a `# Matéria` heading was already set above, first free-text token is `nome`, rest are `notas`
  // If NO heading was set and we have >= 2 free-text tokens, first is `materia`, second is `nome`, rest are `notas`
  if (hasExplicitSubjectHeading) {
    result.nome = remainingTextTokens[0] || '';
    if (remainingTextTokens.length > 1) {
      result.notas = result.notas
        ? `${result.notas} — ${remainingTextTokens.slice(1).join(' | ')}`
        : remainingTextTokens.slice(1).join(' | ');
    }
  } else {
    if (remainingTextTokens.length >= 2) {
      result.materia = remainingTextTokens[0];
      result.nome = remainingTextTokens[1];
      if (remainingTextTokens.length > 2) {
        result.notas = result.notas
          ? `${result.notas} — ${remainingTextTokens.slice(2).join(' | ')}`
          : remainingTextTokens.slice(2).join(' | ');
      }
    } else if (remainingTextTokens.length === 1) {
      result.nome = remainingTextTokens[0];
    }
  }

  return result;
}

/**
 * Main Universal Import Parser:
 * Accepts Simple Card JSON, Full AppState Backup JSON,
 * Structured Card Markdown, Markdown Tables, and Quick Markdown Lists.
 */
export function parseScheduleImport(rawText: string): ParsedScheduleImport {
  const trimmed = rawText.trim();
  const warnings: string[] = [];

  if (!trimmed) {
    return {
      format: 'unknown',
      formatLabel: 'Vazio',
      cards: [],
      warnings: []
    };
  }

  // 1. Try JSON if starts with { or [
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);

      // 1A. Clean Simple Schedule JSON (`formato: 'cronograma-cards-v1'` or `{ cards: [...] }`)
      if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.cards)) {
        const cards = parsed.cards.map((item: any, idx: number) => hydrateCardFromRawObject(item, idx));
        const cronMeta: CronogramaImportMeta | undefined = parsed.cronograma
          ? {
              nome: parsed.cronograma.nome ? String(parsed.cronograma.nome).trim() : undefined,
              descricao: parsed.cronograma.descricao ? String(parsed.cronograma.descricao).trim() : undefined,
              dataProva: parsed.cronograma.dataProva ? normalizeDate(parsed.cronograma.dataProva) : undefined,
              cor: parsed.cronograma.cor ? String(parsed.cronograma.cor).trim() : undefined
            }
          : undefined;

        return {
          format: 'simple_json',
          formatLabel: 'JSON Simplificado de Cards',
          cronogramaMeta: cronMeta,
          materiasCores: parsed.materiasCores && typeof parsed.materiasCores === 'object' ? parsed.materiasCores : undefined,
          cards,
          warnings
        };
      }

      // 1B. Full AppState Backup JSON (has `pontos` AND app-level structures like `cronogramas` / `ui` / `editais`)
      if (
        parsed &&
        !Array.isArray(parsed) &&
        Array.isArray(parsed.pontos) &&
        (Array.isArray(parsed.cronogramas) || parsed.ui || Array.isArray(parsed.editais))
      ) {
        const fullBackup = validateAndParseBackup(trimmed);
        if (fullBackup) {
          const cards = fullBackup.pontos.map((p, idx) => hydrateCardFromRawObject(p, idx));
          const primaryCro = fullBackup.cronogramas?.[0];
          return {
            format: 'full_backup',
            formatLabel: 'Backup Completo do Aplicativo (JSON)',
            cronogramaMeta: primaryCro
              ? {
                  nome: primaryCro.nome,
                  descricao: primaryCro.descricao,
                  dataProva: primaryCro.dataProva,
                  cor: primaryCro.cor
                }
              : undefined,
            materiasCores: fullBackup.materiasCores,
            cards,
            fullBackup,
            warnings
          };
        }
      }

      // 1C. Generic JSON array or `{ pontos: [...] }` / `{ points: [...] }` / `{ topicos: [...] }`
      const rawArray = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.pontos)
          ? parsed.pontos
          : Array.isArray(parsed?.points)
            ? parsed.points
            : Array.isArray(parsed?.topicos)
              ? parsed.topicos
              : null;

      if (rawArray && rawArray.length > 0) {
        const cards = rawArray.map((item: any, idx: number) => hydrateCardFromRawObject(item, idx));
        const cronMeta: CronogramaImportMeta | undefined = parsed?.cronograma
          ? {
              nome: parsed.cronograma.nome,
              descricao: parsed.cronograma.descricao,
              dataProva: normalizeDate(parsed.cronograma.dataProva),
              cor: parsed.cronograma.cor
            }
          : undefined;

        return {
          format: 'simple_json',
          formatLabel: 'Lista de Cards em JSON',
          cronogramaMeta: cronMeta,
          materiasCores: parsed?.materiasCores,
          cards,
          warnings
        };
      }
    } catch {
      warnings.push('Conteúdo iniciou com chave/colchete mas não é um JSON válido; processado como Markdown.');
    }
  }

  // 2. Check if it uses Structured Card Markdown (`### ` card headings)
  const hasH3Cards = /^###\s+.+/m.test(trimmed);
  if (hasH3Cards) {
    const structured = parseStructuredCardMarkdown(trimmed);
    if (structured.cards.length > 0) {
      return {
        format: 'simple_markdown',
        formatLabel: 'Markdown Estruturado de Cards',
        cronogramaMeta: structured.cronogramaMeta,
        cards: structured.cards,
        warnings
      };
    }
  }

  // 3. Fallback to Markdown Table / Quick List parser
  const compact = parseCompactMarkdown(trimmed);
  if (compact.cards.length > 0) {
    return {
      format: compact.format,
      formatLabel: compact.format === 'markdown_table' ? 'Tabela Markdown' : 'Lista Rápida Markdown',
      cronogramaMeta: compact.cronogramaMeta,
      cards: compact.cards,
      warnings
    };
  }

  return {
    format: 'unknown',
    formatLabel: 'Formato não reconhecido',
    cards: [],
    warnings
  };
}
