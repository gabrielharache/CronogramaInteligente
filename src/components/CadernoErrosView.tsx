import React, { useState, useMemo, useEffect } from 'react';
import {
  ErroEstudo,
  OrigemErro,
  PontoEstudo,
  PrioridadeErro
} from '../types';
import {
  calcularPercentualAcerto,
  formatarDataBr,
  hojeStr
} from '../utils/helpers';
import {
  ORIGEM_ERRO_CONFIG,
  ORIGEM_ERRO_ORDER,
  PRIORIDADE_ERRO_CONFIG,
  PRIORIDADE_ERRO_ORDER
} from '../utils/erroConfig';
import { ErroPrefillContext } from './modals/ErroModal';
import { ErroDetailModal } from './modals/ErroDetailModal';
import {
  Plus,
  Search,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Edit3,
  Trash2,
  BookOpen,
  Layers,
  List,
  BarChart3,
  Map as MapIcon,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';

type SubTab = 'meus_erros' | 'mapa_topicos' | 'diagnostico';
type StatusErroFilter = 'ativos' | 'superados' | 'todos';

interface CadernoErrosViewProps {
  erros: ErroEstudo[];
  pontos: PontoEstudo[];
  materias: string[];
  materiasCores: Record<string, string>;
  onNewErro: (prefill?: ErroPrefillContext) => void;
  onEditErro: (erro: ErroEstudo) => void;
  onUpdateErro: (id: string, updated: Partial<ErroEstudo>) => void;
  onDeleteErro: (id: string) => void;
  onUpdatePonto: (id: string, updated: Partial<PontoEstudo>) => void;
  onOpenPonto: (ponto: PontoEstudo) => void;
}

interface TopicMapRow {
  key: string;
  materia: string;
  topico: string;
  ponto?: PontoEstudo;
  lido: boolean;
  revisoesDone: number;
  revisoesTotal: number;
  qTotal: number;
  qAcertos: number;
  qErros: number;
  pct: number | null;
  errosAtivos: number;
  errosSuperados: number;
  ultimaData: string;
}

export const CadernoErrosView: React.FC<CadernoErrosViewProps> = ({
  erros,
  pontos,
  materias,
  materiasCores,
  onNewErro,
  onEditErro,
  onUpdateErro,
  onDeleteErro,
  onUpdatePonto,
  onOpenPonto
}) => {
  const [subTab, setSubTab] = useState<SubTab>('meus_erros');

  // Filters for "Meus erros"
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusErroFilter>('ativos');
  const [materiaFilter, setMateriaFilter] = useState<string>('todas');
  const [prioridadeFilter, setPrioridadeFilter] = useState<PrioridadeErro | 'todas'>('todas');
  const [origemFilter, setOrigemFilter] = useState<OrigemErro | 'todas'>('todas');
  const [groupByTopic, setGroupByTopic] = useState(true);

  // Reveal & Collapse states
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [deleteArmedId, setDeleteArmedId] = useState<string | null>(null);

  // Detail Drawer state
  const [viewingErroId, setViewingErroId] = useState<string | null>(null);

  // Map sub-tab filters
  const [mapSearch, setMapSearch] = useState('');
  const [mapMateriaFilter, setMapMateriaFilter] = useState<string>('todas');
  const [collapsedMapSubjects, setCollapsedMapSubjects] = useState<Record<string, boolean>>({});

  // Interactive Active-Recall Flashcard Review Mode
  const [isPracticeMode, setIsPracticeMode] = useState(false);
  const [practiceDeckIds, setPracticeDeckIds] = useState<string[]>([]);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceRevealed, setPracticeRevealed] = useState(false);
  const [practiceStats, setPracticeStats] = useState({ reviewed: 0, overcome: 0 });

  // All available subjects (combining schedule subjects + error subjects)
  const allMaterias = useMemo(() => {
    const set = new Set<string>(materias);
    erros.forEach((e) => {
      if (e.materia) set.add(e.materia);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [materias, erros]);

  // Global error stats
  const stats = useMemo(() => {
    const total = erros.length;
    const superados = erros.filter((e) => e.superado).length;
    const ativos = total - superados;
    const altaPrioridade = erros.filter((e) => !e.superado && e.prioridade === 'alta').length;
    const taxaSuperacao = total > 0 ? Math.round((superados / total) * 100) : 0;
    return { total, ativos, superados, altaPrioridade, taxaSuperacao };
  }, [erros]);

  // Filtered errors for "Meus erros"
  const filteredErros = useMemo(() => {
    const q = search.trim().toLowerCase();
    const prioRank: Record<PrioridadeErro, number> = { alta: 0, media: 1, baixa: 2 };

    return erros
      .filter((e) => {
        if (statusFilter === 'ativos' && e.superado) return false;
        if (statusFilter === 'superados' && !e.superado) return false;
        if (materiaFilter !== 'todas' && e.materia !== materiaFilter) return false;
        if (prioridadeFilter !== 'todas' && e.prioridade !== prioridadeFilter) return false;
        if (origemFilter !== 'todas' && e.origem !== origemFilter) return false;

        if (q) {
          const hay = [
            e.materia,
            e.topico,
            e.enunciado,
            e.correcao,
            e.banca || '',
            e.fonte || ''
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.superado !== b.superado) return a.superado ? 1 : -1;
        if (prioRank[a.prioridade] !== prioRank[b.prioridade]) {
          return prioRank[a.prioridade] - prioRank[b.prioridade];
        }
        return (b.data || '').localeCompare(a.data || '');
      });
  }, [erros, search, statusFilter, materiaFilter, prioridadeFilter, origemFilter]);

  // Grouped errors by Topic + Subject
  const groupedErros = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        materia: string;
        topico: string;
        pontoId?: string;
        items: ErroEstudo[];
      }
    >();

    filteredErros.forEach((e) => {
      const key = `${e.materia}|||${e.topico}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(e);
        if (!existing.pontoId && e.pontoId) existing.pontoId = e.pontoId;
      } else {
        map.set(key, {
          key,
          materia: e.materia,
          topico: e.topico,
          pontoId: e.pontoId,
          items: [e]
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.topico.localeCompare(b.topico, 'pt');
    });
  }, [filteredErros]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      statusFilter !== 'ativos' ||
      materiaFilter !== 'todas' ||
      prioridadeFilter !== 'todas' ||
      origemFilter !== 'todas'
  );

  const allVisibleRevealed =
    filteredErros.length > 0 && filteredErros.every((e) => Boolean(revealedIds[e.id]));

  const toggleRevealAll = () => {
    if (allVisibleRevealed) {
      setRevealedIds({});
    } else {
      const next: Record<string, boolean> = {};
      filteredErros.forEach((e) => {
        next[e.id] = true;
      });
      setRevealedIds(next);
    }
  };

  const toggleRevealOne = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleSuperado = (erro: ErroEstudo) => {
    const next = !erro.superado;
    onUpdateErro(erro.id, {
      superado: next,
      superadoEm: next ? hojeStr() : undefined,
      ultimaRevisaoEm: hojeStr(),
      revisoesFeitas: (erro.revisoesFeitas || 0) + (next ? 1 : 0)
    });
  };

  const handleDeleteClick = (id: string) => {
    if (deleteArmedId === id) {
      onDeleteErro(id);
      setDeleteArmedId(null);
    } else {
      setDeleteArmedId(id);
      setTimeout(() => {
        setDeleteArmedId((curr) => (curr === id ? null : curr));
      }, 3500);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ativos');
    setMateriaFilter('todas');
    setPrioridadeFilter('todas');
    setOrigemFilter('todas');
  };

  // Practice Flashcard Mode Logic
  const activePracticeCandidates = useMemo(() => {
    const fromFiltered = filteredErros.filter((e) => !e.superado);
    if (fromFiltered.length > 0) return fromFiltered;
    return erros.filter((e) => !e.superado);
  }, [filteredErros, erros]);

  const startPracticeMode = () => {
    if (activePracticeCandidates.length === 0) return;
    setPracticeDeckIds(activePracticeCandidates.map((e) => e.id));
    setPracticeIndex(0);
    setPracticeRevealed(false);
    setPracticeStats({ reviewed: 0, overcome: 0 });
    setIsPracticeMode(true);
  };

  const currentPracticeErro = useMemo(() => {
    if (!isPracticeMode || practiceIndex >= practiceDeckIds.length) return null;
    const id = practiceDeckIds[practiceIndex];
    return erros.find((e) => e.id === id) || null;
  }, [isPracticeMode, practiceIndex, practiceDeckIds, erros]);

  useEffect(() => {
    if (!isPracticeMode || !currentPracticeErro) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        setPracticeRevealed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsPracticeMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPracticeMode, currentPracticeErro]);

  const handlePracticeAnswer = (markOvercome: boolean) => {
    if (!currentPracticeErro) return;
    onUpdateErro(currentPracticeErro.id, {
      revisoesFeitas: (currentPracticeErro.revisoesFeitas || 0) + 1,
      ultimaRevisaoEm: hojeStr(),
      ...(markOvercome ? { superado: true, superadoEm: hojeStr() } : {})
    });
    setPracticeStats((prev) => ({
      reviewed: prev.reviewed + 1,
      overcome: prev.overcome + (markOvercome ? 1 : 0)
    }));
    setPracticeRevealed(false);
    setPracticeIndex((prev) => prev + 1);
  };

  // --- SUB-TAB 2 DATA: Mapa por tópico ---
  const topicMapBySubject = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    const subjectMap = new Map<string, TopicMapRow[]>();

    // Index errors by pontoId and by (materia|||topico)
    const errorsByPontoId = new Map<string, ErroEstudo[]>();
    const errorsByKey = new Map<string, ErroEstudo[]>();
    const consumedErrorIds = new Set<string>();

    erros.forEach((e) => {
      if (e.pontoId) {
        const list = errorsByPontoId.get(e.pontoId) || [];
        list.push(e);
        errorsByPontoId.set(e.pontoId, list);
      }
      const key = `${e.materia}|||${e.topico.toLowerCase()}`;
      const listByKey = errorsByKey.get(key) || [];
      listByKey.push(e);
      errorsByKey.set(key, listByKey);
    });

    // 1. Add all schedule points
    pontos.forEach((p) => {
      if (mapMateriaFilter !== 'todas' && p.materia !== mapMateriaFilter) return;
      if (q && !p.titulo.toLowerCase().includes(q) && !p.materia.toLowerCase().includes(q)) return;

      const matchedById = errorsByPontoId.get(p.id) || [];
      const matchedByKey = errorsByKey.get(`${p.materia}|||${p.titulo.toLowerCase()}`) || [];
      const uniqueErrorsMap = new Map<string, ErroEstudo>();
      [...matchedById, ...matchedByKey].forEach((e) => {
        uniqueErrorsMap.set(e.id, e);
        consumedErrorIds.add(e.id);
      });
      const linkedErrors = Array.from(uniqueErrorsMap.values());

      const qTotalNum =
        typeof p.qTotal === 'number' ? p.qTotal : parseInt(String(p.qTotal || '0'), 10) || 0;
      const qAcertosNum =
        typeof p.qAcertos === 'number'
          ? p.qAcertos
          : parseInt(String(p.qAcertos || '0'), 10) || 0;
      const qErrosNum = Math.max(0, qTotalNum - qAcertosNum);
      const pct = calcularPercentualAcerto(p);

      const revisoes = p.revisoesEspacadas || [];
      const revisoesDone = revisoes.filter((r) => r.concluida).length;
      const errosAtivos = linkedErrors.filter((e) => !e.superado).length;
      const errosSuperados = linkedErrors.filter((e) => e.superado).length;

      const latestErrorDate = linkedErrors.reduce(
        (acc, e) => (e.data && e.data > acc ? e.data : acc),
        ''
      );
      const ultimaData = latestErrorDate || p.data || '';

      const row: TopicMapRow = {
        key: `ponto-${p.id}`,
        materia: p.materia,
        topico: p.titulo,
        ponto: p,
        lido: p.lido,
        revisoesDone,
        revisoesTotal: revisoes.length,
        qTotal: qTotalNum,
        qAcertos: qAcertosNum,
        qErros: qErrosNum,
        pct,
        errosAtivos,
        errosSuperados,
        ultimaData
      };

      const rows = subjectMap.get(p.materia) || [];
      rows.push(row);
      subjectMap.set(p.materia, rows);
    });

    // 2. Add unlinked error topics (errors whose topic isn't in active schedule points)
    const unlinkedGroups = new Map<string, ErroEstudo[]>();
    erros.forEach((e) => {
      if (consumedErrorIds.has(e.id)) return;
      if (mapMateriaFilter !== 'todas' && e.materia !== mapMateriaFilter) return;
      if (q && !e.topico.toLowerCase().includes(q) && !e.materia.toLowerCase().includes(q)) return;

      const key = `${e.materia}|||${e.topico}`;
      const list = unlinkedGroups.get(key) || [];
      list.push(e);
      unlinkedGroups.set(key, list);
    });

    unlinkedGroups.forEach((list, key) => {
      const sample = list[0];
      const errosAtivos = list.filter((e) => !e.superado).length;
      const errosSuperados = list.filter((e) => e.superado).length;
      const latestDate = list.reduce((acc, e) => (e.data && e.data > acc ? e.data : acc), '');

      const row: TopicMapRow = {
        key: `unlinked-${key}`,
        materia: sample.materia,
        topico: sample.topico,
        lido: errosAtivos === 0 && errosSuperados > 0,
        revisoesDone: list.reduce((acc, e) => acc + (e.revisoesFeitas || 0), 0),
        revisoesTotal: list.length,
        qTotal: 0,
        qAcertos: 0,
        qErros: 0,
        pct: null,
        errosAtivos,
        errosSuperados,
        ultimaData: latestDate
      };

      const rows = subjectMap.get(sample.materia) || [];
      rows.push(row);
      subjectMap.set(sample.materia, rows);
    });

    return Array.from(subjectMap.entries())
      .map(([materia, rows]) => {
        const studiedCount = rows.filter((r) => r.lido).length;
        const totalQ = rows.reduce((acc, r) => acc + r.qTotal, 0);
        const totalA = rows.reduce((acc, r) => acc + r.qAcertos, 0);
        const avgPct = totalQ > 0 ? Math.round((totalA / totalQ) * 100) : null;
        const activeErrCount = rows.reduce((acc, r) => acc + r.errosAtivos, 0);
        const totalErrCount = rows.reduce(
          (acc, r) => acc + r.errosAtivos + r.errosSuperados,
          0
        );
        return {
          materia,
          cor: materiasCores[materia] || '#52525b',
          rows,
          studiedCount,
          avgPct,
          activeErrCount,
          totalErrCount
        };
      })
      .sort((a, b) => a.materia.localeCompare(b.materia, 'pt'));
  }, [pontos, erros, mapSearch, mapMateriaFilter, materiasCores]);

  // --- SUB-TAB 3 DATA: Diagnóstico e evolução ---
  const diagnostics = useMemo(() => {
    // 1. Evolution over time (cumulative registered vs cumulative overcome)
    const datesSet = new Set<string>();
    erros.forEach((e) => {
      if (e.data) datesSet.add(e.data);
      if (e.superado && e.superadoEm) datesSet.add(e.superadoEm);
    });
    const sortedDates = Array.from(datesSet).sort((a, b) => a.localeCompare(b));

    const timeline = sortedDates.map((dateStr) => {
      const registrados = erros.filter((e) => (e.data || '') <= dateStr).length;
      const superados = erros.filter(
        (e) => e.superado && (e.superadoEm || e.data || '') <= dateStr
      ).length;
      const shortDate =
        dateStr.length >= 10 ? `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}` : dateStr;
      return {
        date: dateStr,
        label: shortDate,
        registrados,
        superados
      };
    });

    // 2. Mastery rate by subject
    const subjectAgg = new Map<string, { total: number; superados: number; ativos: number }>();
    erros.forEach((e) => {
      const curr = subjectAgg.get(e.materia) || { total: 0, superados: 0, ativos: 0 };
      curr.total += 1;
      if (e.superado) curr.superados += 1;
      else curr.ativos += 1;
      subjectAgg.set(e.materia, curr);
    });
    const bySubject = Array.from(subjectAgg.entries())
      .map(([materia, counts]) => ({
        materia,
        cor: materiasCores[materia] || '#52525b',
        ...counts,
        pct: counts.total > 0 ? Math.round((counts.superados / counts.total) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total || a.materia.localeCompare(b.materia, 'pt'));

    // 3. Cause breakdown
    const causeCounts: Record<OrigemErro, number> = {
      desconhecimento: 0,
      confusao_conceitos: 0,
      esquecimento: 0,
      interpretacao: 0,
      falta_atencao: 0,
      nao_classificado: 0
    };
    erros.forEach((e) => {
      const key = e.origem && causeCounts[e.origem] !== undefined ? e.origem : 'nao_classificado';
      causeCounts[key] += 1;
    });

    const total = erros.length;
    const byCause = ORIGEM_ERRO_ORDER.map((id) => {
      const count = causeCounts[id];
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        ...ORIGEM_ERRO_CONFIG[id],
        count,
        pct
      };
    });

    const sortedCauses = [...byCause].filter((c) => c.count > 0).sort((a, b) => b.count - a.count);
    const topCause = sortedCauses[0] || null;

    // SVG Donut segments (radius = 48, circumference = 2 * PI * 48 ≈ 301.59)
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    let offsetAccum = 0;
    const donutSegments = sortedCauses.map((c) => {
      const fraction = total > 0 ? c.count / total : 0;
      const dashLength = fraction * circumference;
      const seg = {
        ...c,
        dashArray: `${dashLength} ${circumference - dashLength}`,
        dashOffset: -offsetAccum
      };
      offsetAccum += dashLength;
      return seg;
    });

    return { timeline, bySubject, byCause, sortedCauses, topCause, donutSegments, circumference };
  }, [erros, materiasCores]);

  const viewingErro = useMemo(
    () => (viewingErroId ? erros.find((e) => e.id === viewingErroId) || null : null),
    [viewingErroId, erros]
  );

  // Jump helper from Diagnostics / Map -> Meus erros
  const jumpToErrorsFiltered = (opts: {
    materia?: string;
    origem?: OrigemErro;
    searchTerm?: string;
    status?: StatusErroFilter;
  }) => {
    setMateriaFilter(opts.materia ?? 'todas');
    setOrigemFilter(opts.origem ?? 'todas');
    setPrioridadeFilter('todas');
    setSearch(opts.searchTerm ?? '');
    setStatusFilter(opts.status ?? 'todos');
    setSubTab('meus_erros');
  };

  // Render a single error item (used in both grouped and flat list modes)
  const renderErroRow = (erro: ErroEstudo, showTopicInBreadcrumb: boolean) => {
    const isRevealed = Boolean(revealedIds[erro.id]);
    const prioCfg = PRIORIDADE_ERRO_CONFIG[erro.prioridade] || PRIORIDADE_ERRO_CONFIG.alta;
    const matColor = materiasCores[erro.materia] || '#52525b';
    const isDeleteArmed = deleteArmedId === erro.id;

    return (
      <article
        key={erro.id}
        className={`p-4 sm:p-5 transition-colors ${
          erro.superado ? 'bg-zinc-50/50' : 'bg-white'
        }`}
      >
        {/* Quiet Breadcrumb & Status Line */}
        <div className="flex items-center justify-between gap-3 flex-wrap mb-2.5">
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-zinc-500 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: matColor }}
              />
              <span>{erro.materia}</span>
            </span>

            {showTopicInBreadcrumb && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="text-zinc-600 truncate max-w-[320px]">{erro.topico}</span>
              </>
            )}

            <span className="text-zinc-300" aria-hidden="true">·</span>
            <span className="font-mono text-[11px] tabular-nums">
              {formatarDataBr(erro.data)}
            </span>

            {erro.banca && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span>{erro.banca}</span>
              </>
            )}

            {erro.fonte && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span>{erro.fonte}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-xs shrink-0">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${prioCfg.textClass}`}>
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: prioCfg.dotColor }}
              />
              <span>{prioCfg.label}</span>
            </span>

            {erro.superado && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Superado</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Question Statement (Enunciado) */}
        <div className="space-y-2.5 mb-3.5">
          {erro.enunciado && (
            <p className="font-serif text-[15px] text-zinc-900 leading-relaxed whitespace-pre-wrap">
              {erro.enunciado}
            </p>
          )}
          {erro.imagemEnunciado && (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 max-w-2xl">
              <img
                src={erro.imagemEnunciado}
                alt="Print do enunciado"
                referrerPolicy="no-referrer"
                className="max-h-56 object-contain rounded"
              />
            </div>
          )}
        </div>

        {/* Blur-to-Reveal Correction Block */}
        <div className="mb-3.5">
          <div className="relative rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 overflow-hidden">
            <div
              className={`space-y-2.5 transition-all duration-200 ${
                isRevealed
                  ? 'blur-0 opacity-100'
                  : 'blur-md opacity-55 select-none pointer-events-none'
              }`}
            >
              {erro.correcao && (
                <p className="font-serif text-sm text-zinc-900 leading-relaxed whitespace-pre-wrap">
                  {erro.correcao}
                </p>
              )}
              {erro.imagemCorrecao && (
                <img
                  src={erro.imagemCorrecao}
                  alt="Print da correção"
                  referrerPolicy="no-referrer"
                  className="max-h-64 object-contain rounded border border-zinc-200 bg-white"
                />
              )}
            </div>

            {!isRevealed && (
              <div className="absolute inset-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => toggleRevealOne(erro.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Ver correção</span>
                </button>
              </div>
            )}
          </div>

          {isRevealed && (
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleRevealOne(erro.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Ocultar correção</span>
              </button>
            </div>
          )}
        </div>

        {/* Inline Action Bar + Quick Priority & Origin Dropdowns */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-2.5 border-t border-zinc-100">
          <div className="flex items-center flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setViewingErroId(erro.id)}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Ver
            </button>

            <button
              type="button"
              onClick={() => onEditErro(erro)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3 h-3" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => handleDeleteClick(erro.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isDeleteArmed
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-zinc-100 hover:bg-rose-50 text-zinc-600 hover:text-rose-700'
              }`}
            >
              <Trash2 className="w-3 h-3" />
              <span>{isDeleteArmed ? 'Confirmar?' : 'Excluir'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleSuperado(erro)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                erro.superado
                  ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
                  : 'bg-white border border-zinc-200 hover:border-emerald-600 text-emerald-700'
              }`}
            >
              {erro.superado ? (
                <>
                  <RotateCcw className="w-3 h-3" />
                  <span>Reabrir</span>
                </>
              ) : (
                <>
                  <Check className="w-3 h-3 stroke-[2.5]" />
                  <span>Superar</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <select
              aria-label="Prioridade do erro"
              value={erro.prioridade}
              onChange={(e) =>
                onUpdateErro(erro.id, { prioridade: e.target.value as PrioridadeErro })
              }
              className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-md text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
            >
              {PRIORIDADE_ERRO_ORDER.map((pId) => (
                <option key={pId} value={pId}>
                  Prioridade: {PRIORIDADE_ERRO_CONFIG[pId].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Origem do erro"
              value={erro.origem}
              onChange={(e) =>
                onUpdateErro(erro.id, { origem: e.target.value as OrigemErro })
              }
              className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-md text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer max-w-[210px]"
            >
              {ORIGEM_ERRO_ORDER.map((oId) => (
                <option key={oId} value={oId}>
                  {ORIGEM_ERRO_CONFIG[oId].label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Sub-Tab Navigation & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-zinc-200/70 rounded-lg self-start overflow-x-auto max-w-full">
          {(
            [
              { id: 'meus_erros', label: 'Meus erros', icon: BookOpen, count: stats.ativos },
              { id: 'mapa_topicos', label: 'Mapa por tópico', icon: MapIcon },
              { id: 'diagnostico', label: 'Diagnóstico e evolução', icon: BarChart3 }
            ] as Array<{
              id: SubTab;
              label: string;
              icon: React.FC<{ className?: string }>;
              count?: number;
            }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id && !isPracticeMode;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setIsPracticeMode(false);
                  setSubTab(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {!isPracticeMode && activePracticeCandidates.length > 0 && (
            <button
              type="button"
              onClick={startPracticeMode}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-zinc-200 hover:border-zinc-300 text-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Revisar erros ({activePracticeCandidates.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNewErro()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span>Registrar erro</span>
          </button>
        </div>
      </div>

      {/* INTERACTIVE FLASHCARD PRACTICE MODE */}
      {isPracticeMode ? (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setIsPracticeMode(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao caderno</span>
            </button>

            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-600">
              <span>
                {Math.min(practiceIndex + 1, practiceDeckIds.length)} / {practiceDeckIds.length}
              </span>
              <span className="text-zinc-300" aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold">
                {practiceStats.overcome} superados
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1 bg-zinc-100">
            <div
              className="h-full bg-zinc-900 transition-all duration-300"
              style={{
                width: `${
                  practiceDeckIds.length > 0
                    ? Math.min(100, Math.round((practiceIndex / practiceDeckIds.length) * 100))
                    : 0
                }%`
              }}
            />
          </div>

          {currentPracticeErro ? (
            <div className="p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: materiasCores[currentPracticeErro.materia] || '#52525b'
                    }}
                  />
                  <span>{currentPracticeErro.materia}</span>
                </span>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span>{currentPracticeErro.topico}</span>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    (
                      PRIORIDADE_ERRO_CONFIG[currentPracticeErro.prioridade] ||
                      PRIORIDADE_ERRO_CONFIG.alta
                    ).textClass
                  }`}
                >
                  Prioridade{' '}
                  {
                    (
                      PRIORIDADE_ERRO_CONFIG[currentPracticeErro.prioridade] ||
                      PRIORIDADE_ERRO_CONFIG.alta
                    ).label
                  }
                </span>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span>
                  {
                    (
                      ORIGEM_ERRO_CONFIG[currentPracticeErro.origem] ||
                      ORIGEM_ERRO_CONFIG.nao_classificado
                    ).label
                  }
                </span>
              </div>

              <div className="space-y-3">
                {currentPracticeErro.enunciado && (
                  <p className="font-serif text-lg text-zinc-900 leading-relaxed whitespace-pre-wrap">
                    {currentPracticeErro.enunciado}
                  </p>
                )}
                {currentPracticeErro.imagemEnunciado && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <img
                      src={currentPracticeErro.imagemEnunciado}
                      alt="Enunciado da questão"
                      referrerPolicy="no-referrer"
                      className="max-h-72 object-contain mx-auto rounded"
                    />
                  </div>
                )}
              </div>

              {/* Correction Reveal Area */}
              <div className="relative rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 overflow-hidden min-h-[120px]">
                <div
                  className={`space-y-3 transition-all duration-200 ${
                    practiceRevealed
                      ? 'blur-0 opacity-100'
                      : 'blur-md opacity-50 select-none pointer-events-none'
                  }`}
                >
                  {currentPracticeErro.correcao && (
                    <p className="font-serif text-[15px] text-zinc-900 leading-relaxed whitespace-pre-wrap">
                      {currentPracticeErro.correcao}
                    </p>
                  )}
                  {currentPracticeErro.imagemCorrecao && (
                    <img
                      src={currentPracticeErro.imagemCorrecao}
                      alt="Correção da questão"
                      referrerPolicy="no-referrer"
                      className="max-h-72 object-contain mx-auto rounded border border-zinc-200 bg-white"
                    />
                  )}
                </div>

                {!practiceRevealed && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPracticeRevealed(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white shadow-md transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Ver correção</span>
                    </button>
                    <span className="text-[11px] text-zinc-500">
                      ou pressione Espaço
                    </span>
                  </div>
                )}
              </div>

              {practiceRevealed && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => handlePracticeAnswer(false)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ainda preciso revisar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePracticeAnswer(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Dominei · Marcar como superado</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-10 text-center max-w-md mx-auto space-y-4">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <Check className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-zinc-900">
                  Sessão de revisão concluída
                </h3>
                <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                  {practiceStats.reviewed} revisados · {practiceStats.overcome} marcados como
                  superados
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPracticeMode(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white transition-colors cursor-pointer"
              >
                <span>Voltar ao Caderno de Erros</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* ========================================================== */}
          {/* SUB-TAB 1: MEUS ERROS                                      */}
          {/* ========================================================== */}
          {subTab === 'meus_erros' && (
            <div className="space-y-4">
              {/* Compact Unified 4-Column Metric Strip */}
              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-zinc-200/80">
                  <div className="px-4 py-3.5">
                    <div className="text-xs text-zinc-500">Erros ativos</div>
                    <div className="font-mono text-xl font-bold text-zinc-900 tabular-nums mt-0.5">
                      {stats.ativos}
                    </div>
                  </div>
                  <div className="px-4 py-3.5">
                    <div className="text-xs text-zinc-500">Prioridade alta</div>
                    <div className="font-mono text-xl font-bold text-rose-700 tabular-nums mt-0.5">
                      {stats.altaPrioridade}
                    </div>
                  </div>
                  <div className="px-4 py-3.5">
                    <div className="text-xs text-zinc-500">Superados</div>
                    <div className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                      {stats.superados}
                    </div>
                  </div>
                  <div className="px-4 py-3.5">
                    <div className="text-xs text-zinc-500">Taxa de superação</div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-mono text-xl font-bold text-zinc-900 tabular-nums">
                        {stats.taxaSuperacao}%
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        {stats.superados}/{stats.total}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className="bg-white border border-zinc-200 rounded-xl p-3 space-y-2.5">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                  {/* Search */}
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por enunciado, correção, tópico ou banca..."
                      className="w-full pl-8 pr-8 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                        aria-label="Limpar busca"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Status Segmented Control */}
                  <div className="inline-flex items-center p-0.5 bg-zinc-100 rounded-lg shrink-0 self-start md:self-auto">
                    {(
                      [
                        { id: 'ativos', label: 'Ativos' },
                        { id: 'superados', label: 'Superados' },
                        { id: 'todos', label: 'Todos' }
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          statusFilter === st.id
                            ? 'bg-white text-zinc-900 shadow-2xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Second Filter Row: Selects + View Controls */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center flex-wrap gap-2">
                    <select
                      aria-label="Filtrar por matéria"
                      value={materiaFilter}
                      onChange={(e) => setMateriaFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer max-w-[200px]"
                    >
                      <option value="todas">Todas as matérias</option>
                      {allMaterias.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filtrar por prioridade"
                      value={prioridadeFilter}
                      onChange={(e) =>
                        setPrioridadeFilter(e.target.value as PrioridadeErro | 'todas')
                      }
                      className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
                    >
                      <option value="todas">Todas as prioridades</option>
                      {PRIORIDADE_ERRO_ORDER.map((pId) => (
                        <option key={pId} value={pId}>
                          Prioridade {PRIORIDADE_ERRO_CONFIG[pId].label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filtrar por origem"
                      value={origemFilter}
                      onChange={(e) => setOrigemFilter(e.target.value as OrigemErro | 'todas')}
                      className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer max-w-[210px]"
                    >
                      <option value="todas">Todas as origens</option>
                      {ORIGEM_ERRO_ORDER.map((oId) => (
                        <option key={oId} value={oId}>
                          {ORIGEM_ERRO_CONFIG[oId].label}
                        </option>
                      ))}
                    </select>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:underline px-1 cursor-pointer whitespace-nowrap"
                      >
                        Limpar filtros
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {filteredErros.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleRevealAll}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 border border-zinc-200 hover:border-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {allVisibleRevealed ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Ocultar todas</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Revelar todas</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setGroupByTopic((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 border border-zinc-200 hover:border-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                      title={groupByTopic ? 'Mostrar lista simples' : 'Agrupar por tópico'}
                    >
                      {groupByTopic ? (
                        <>
                          <Layers className="w-3.5 h-3.5" />
                          <span>Por tópico</span>
                        </>
                      ) : (
                        <>
                          <List className="w-3.5 h-3.5" />
                          <span>Lista</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Error List / Topic Groups */}
              {filteredErros.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
                  <h3 className="font-serif text-base font-bold text-zinc-900">
                    {erros.length === 0
                      ? 'Seu caderno de erros está vazio'
                      : 'Nenhum erro encontrado com os filtros atuais'}
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                    {erros.length === 0
                      ? 'Registre as questões que você errou com enunciado, print ou gabarito comentado para praticar evocação ativa.'
                      : 'Tente alterar os filtros de matéria, status ou prioridade para ver outros registros.'}
                  </p>
                  <div className="pt-1 flex items-center justify-center gap-2">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNewErro()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Registrar erro</span>
                    </button>
                  </div>
                </div>
              ) : groupByTopic ? (
                <div className="space-y-3.5">
                  {groupedErros.map((group) => {
                    const isCollapsed = Boolean(collapsedGroups[group.key]);
                    const matColor = materiasCores[group.materia] || '#52525b';
                    return (
                      <section
                        key={group.key}
                        className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
                      >
                        <div className="px-4 py-3 bg-zinc-50/80 border-b border-zinc-200/80 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedGroups((prev) => ({
                                ...prev,
                                [group.key]: !prev[group.key]
                              }))
                            }
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                            )}
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: matColor }}
                            />
                            <span className="font-semibold text-sm text-zinc-900 truncate group-hover:underline">
                              {group.topico}
                            </span>
                            <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                              ({group.items.length})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onNewErro({
                                materia: group.materia,
                                topico: group.topico,
                                pontoId: group.pontoId
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                            title="Registrar novo erro neste tópico"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Erro</span>
                          </button>
                        </div>

                        {!isCollapsed && (
                          <div className="divide-y divide-zinc-200/80">
                            {group.items.map((erro) => renderErroRow(erro, false))}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden divide-y divide-zinc-200/80">
                  {filteredErros.map((erro) => renderErroRow(erro, true))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* SUB-TAB 2: MAPA POR TÓPICO (Purpose Reference)             */}
          {/* ========================================================== */}
          {subTab === 'mapa_topicos' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white border border-zinc-200 rounded-xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={mapSearch}
                      onChange={(e) => setMapSearch(e.target.value)}
                      placeholder="Filtrar tópicos no mapa..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900"
                    />
                  </div>

                  <select
                    aria-label="Filtrar matéria no mapa"
                    value={mapMateriaFilter}
                    onChange={(e) => setMapMateriaFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
                  >
                    <option value="todas">Todas as matérias</option>
                    {allMaterias.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                {topicMapBySubject.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const anyExpanded = topicMapBySubject.some(
                        (s) => !collapsedMapSubjects[s.materia]
                      );
                      if (anyExpanded) {
                        const next: Record<string, boolean> = {};
                        topicMapBySubject.forEach((s) => {
                          next[s.materia] = true;
                        });
                        setCollapsedMapSubjects(next);
                      } else {
                        setCollapsedMapSubjects({});
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 border border-zinc-200 hover:border-zinc-300 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    {topicMapBySubject.some((s) => !collapsedMapSubjects[s.materia])
                      ? 'Recolher matérias'
                      : 'Expandir matérias'}
                  </button>
                )}
              </div>

              {topicMapBySubject.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-2">
                  <h3 className="font-serif text-base font-bold text-zinc-900">
                    Nenhum tópico encontrado
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Adicione tópicos no cronograma ou registre erros para acompanhar o mapa por
                    disciplina.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {topicMapBySubject.map((group) => {
                    const isCollapsed = Boolean(collapsedMapSubjects[group.materia]);
                    return (
                      <section
                        key={group.materia}
                        className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
                      >
                        {/* Subject Header */}
                        <div className="px-4 py-3 bg-zinc-50/80 border-b border-zinc-200/80 flex items-center justify-between gap-3 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedMapSubjects((prev) => ({
                                ...prev,
                                [group.materia]: !prev[group.materia]
                              }))
                            }
                            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                            )}
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: group.cor }}
                            />
                            <span className="font-semibold text-sm text-zinc-900 truncate group-hover:underline">
                              {group.materia}
                            </span>
                            <span className="text-xs font-mono text-zinc-500 tabular-nums shrink-0">
                              {group.studiedCount}/{group.rows.length} estudados
                            </span>
                            {group.avgPct !== null && (
                              <>
                                <span className="text-zinc-300" aria-hidden="true">·</span>
                                <span
                                  className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                                    group.avgPct >= 75
                                      ? 'text-emerald-700'
                                      : group.avgPct >= 50
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                  }`}
                                >
                                  {group.avgPct}% acertos
                                </span>
                              </>
                            )}
                            {group.activeErrCount > 0 && (
                              <>
                                <span className="text-zinc-300" aria-hidden="true">·</span>
                                <span className="text-xs font-mono text-rose-700 font-semibold tabular-nums shrink-0">
                                  {group.activeErrCount}{' '}
                                  {group.activeErrCount === 1 ? 'erro ativo' : 'erros ativos'}
                                </span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onNewErro({ materia: group.materia })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Registrar erro</span>
                          </button>
                        </div>

                        {/* High-Density Topic Table */}
                        {!isCollapsed && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-zinc-200/80 text-[11px] font-semibold text-zinc-500 bg-zinc-50/40">
                                  <th className="py-2 pl-4 pr-3 min-w-[220px]">Tópico</th>
                                  <th className="py-2 px-2 text-center whitespace-nowrap">
                                    Estudo
                                  </th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">Rev.</th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">Total</th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">
                                    Acertos
                                  </th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">Erros</th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">%</th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">
                                    Caderno
                                  </th>
                                  <th className="py-2 px-2 text-right whitespace-nowrap">Data</th>
                                  <th className="py-2 pl-2 pr-4 text-right whitespace-nowrap">
                                    + Erro
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-100 text-xs">
                                {group.rows.map((row) => {
                                  const statusDotColor =
                                    row.pct !== null
                                      ? row.pct >= 75
                                        ? '#15803d'
                                        : row.pct >= 50
                                          ? '#d97706'
                                          : '#dc2626'
                                      : row.errosAtivos > 0
                                        ? '#dc2626'
                                        : row.lido
                                          ? '#15803d'
                                          : '#a1a1aa';

                                  return (
                                    <tr
                                      key={row.key}
                                      className="hover:bg-zinc-50/80 transition-colors"
                                    >
                                      <td className="py-2.5 pl-4 pr-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <span
                                            className="w-1.5 h-5 rounded-full shrink-0"
                                            style={{ backgroundColor: statusDotColor }}
                                          />
                                          {row.ponto ? (
                                            <button
                                              type="button"
                                              onClick={() => onOpenPonto(row.ponto!)}
                                              className="text-left font-medium text-zinc-900 hover:underline truncate max-w-[360px] cursor-pointer inline-flex items-center gap-1"
                                              title={row.topico}
                                            >
                                              <span className="truncate">{row.topico}</span>
                                              <ExternalLink className="w-3 h-3 text-zinc-400 shrink-0" />
                                            </button>
                                          ) : (
                                            <span
                                              className="font-medium text-zinc-800 truncate max-w-[360px]"
                                              title={row.topico}
                                            >
                                              {row.topico}
                                            </span>
                                          )}
                                        </div>
                                      </td>

                                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                        {row.ponto ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onUpdatePonto(row.ponto!.id, { lido: !row.lido })
                                            }
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                              row.lido
                                                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                                                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                                            }`}
                                          >
                                            {row.lido ? 'Estudado' : 'Pendente'}
                                          </button>
                                        ) : (
                                          <span className="text-[11px] text-zinc-400">Avulso</span>
                                        )}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                                        {row.revisoesTotal > 0
                                          ? `${row.revisoesDone}/${row.revisoesTotal}`
                                          : '—'}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-800 whitespace-nowrap">
                                        {row.qTotal > 0 ? row.qTotal : '—'}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-700 whitespace-nowrap">
                                        {row.qTotal > 0 ? row.qAcertos : '—'}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-700 whitespace-nowrap">
                                        {row.qTotal > 0 ? row.qErros : '—'}
                                      </td>

                                      <td
                                        className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                                          row.pct === null
                                            ? 'text-zinc-400'
                                            : row.pct >= 75
                                              ? 'text-emerald-700'
                                              : row.pct >= 50
                                                ? 'text-amber-700'
                                                : 'text-rose-700'
                                        }`}
                                      >
                                        {row.pct !== null ? `${row.pct}%` : '—'}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                        {row.errosAtivos + row.errosSuperados > 0 ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              jumpToErrorsFiltered({
                                                materia: row.materia,
                                                searchTerm: row.topico,
                                                status: 'todos'
                                              })
                                            }
                                            className="hover:underline cursor-pointer"
                                            title="Ver erros deste tópico"
                                          >
                                            <span
                                              className={
                                                row.errosAtivos > 0
                                                  ? 'text-rose-700 font-semibold'
                                                  : 'text-emerald-700 font-semibold'
                                              }
                                            >
                                              {row.errosAtivos}
                                            </span>
                                            <span className="text-zinc-400">
                                              /{row.errosAtivos + row.errosSuperados}
                                            </span>
                                          </button>
                                        ) : (
                                          <span className="text-zinc-300">0</span>
                                        )}
                                      </td>

                                      <td className="py-2.5 px-2 text-right font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
                                        {row.ultimaData ? formatarDataBr(row.ultimaData) : '—'}
                                      </td>

                                      <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onNewErro({
                                              materia: row.materia,
                                              topico: row.topico,
                                              pontoId: row.ponto?.id,
                                              cronogramaId: row.ponto?.cronogramaId
                                            })
                                          }
                                          className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-zinc-100 hover:bg-zinc-900 text-zinc-700 hover:text-white transition-colors cursor-pointer"
                                          title={`Registrar erro em "${row.topico}"`}
                                          aria-label={`Registrar erro em ${row.topico}`}
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================== */}
          {/* SUB-TAB 3: DIAGNÓSTICO E EVOLUÇÃO (Minha Evolução Ref 4)   */}
          {/* ========================================================== */}
          {subTab === 'diagnostico' && (
            <div className="space-y-4">
              {erros.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
                  <h3 className="font-serif text-base font-bold text-zinc-900">
                    Ainda não há dados para diagnóstico
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-md mx-auto">
                    Registre seus primeiros erros para acompanhar a curva de superação, taxa por
                    matéria e as causas mais frequentes.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNewErro()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Registrar primeiro erro</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Top Row: Evolution Chart + Cause Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Registrados x Superados ao longo do tempo */}
                    <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-900">
                            Registrados x superados ao longo do tempo
                          </h3>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            Evolução acumulada do caderno de erros
                          </p>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-zinc-600 shrink-0">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#d97706]" />
                            <span>Registrados</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#15803d]" />
                            <span>Superados</span>
                          </span>
                        </div>
                      </div>

                      <div className="h-[220px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart
                            data={diagnostics.timeline}
                            margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#e4e4e7"
                              strokeOpacity={0.55}
                              vertical={false}
                            />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'IBM Plex Mono' }}
                              axisLine={{ stroke: '#e4e4e7' }}
                              tickLine={false}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'IBM Plex Mono' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#18181b',
                                border: '1px solid #27272a',
                                borderRadius: '8px',
                                fontSize: '12px',
                                color: '#f4f4f5'
                              }}
                              labelStyle={{
                                color: '#a1a1aa',
                                fontFamily: 'IBM Plex Mono',
                                marginBottom: '4px'
                              }}
                            />
                            <Line
                              type="monotone"
                              dataKey="registrados"
                              name="Registrados"
                              stroke="#d97706"
                              strokeWidth={2.5}
                              dot={{ r: 3, fill: '#d97706', strokeWidth: 0 }}
                              activeDot={{ r: 5 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="superados"
                              name="Superados"
                              stroke="#15803d"
                              strokeWidth={2.5}
                              dot={{ r: 3, fill: '#15803d', strokeWidth: 0 }}
                              activeDot={{ r: 5 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </section>

                    {/* Origem dos erros */}
                    <section className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-900">Origem dos erros</h3>
                        <p className="text-xs text-zinc-500 mt-0.5 mb-4">
                          Clique em uma causa para filtrar seus registros
                        </p>

                        <div className="space-y-3">
                          {diagnostics.byCause.map((cause) => (
                            <button
                              key={cause.id}
                              type="button"
                              onClick={() =>
                                jumpToErrorsFiltered({ origem: cause.id, status: 'todos' })
                              }
                              className="w-full text-left group cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-2 min-w-0 font-medium text-zinc-800 group-hover:underline">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: cause.color }}
                                  />
                                  <span className="truncate">{cause.label}</span>
                                </span>
                                <span className="font-mono text-[11px] text-zinc-600 tabular-nums shrink-0">
                                  {cause.count} · {cause.pct}%
                                </span>
                              </div>
                              <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${cause.pct}%`,
                                    backgroundColor: cause.color
                                  }}
                                />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* Bottom Row: Principal Causa Donut + Taxa de Superação por Matéria */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Principal Causa Spotlight + Donut */}
                    <section className="lg:col-span-6 bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
                      <div>
                        <div className="text-xs font-semibold text-zinc-500">Principal causa</div>
                        {diagnostics.topCause && (
                          <>
                            <h3 className="font-serif text-xl font-bold text-zinc-900 mt-1 flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: diagnostics.topCause.color }}
                              />
                              <span>{diagnostics.topCause.label}</span>
                            </h3>
                            <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                              É a origem mais frequente (
                              <span className="font-mono font-semibold tabular-nums text-zinc-900">
                                {diagnostics.topCause.count}{' '}
                                {diagnostics.topCause.count === 1 ? 'erro' : 'erros'} ·{' '}
                                {diagnostics.topCause.pct}%
                              </span>
                              ). {diagnostics.topCause.tip}
                            </p>
                          </>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-6 pt-1">
                        {/* Clean SVG Donut Chart */}
                        <div className="relative w-[136px] h-[136px] shrink-0">
                          <svg viewBox="0 0 136 136" className="w-full h-full -rotate-90">
                            <circle
                              cx="68"
                              cy="68"
                              r="48"
                              fill="none"
                              stroke="#e4e4e7"
                              strokeWidth="18"
                            />
                            {diagnostics.donutSegments.map((seg) => (
                              <circle
                                key={seg.id}
                                cx="68"
                                cy="68"
                                r="48"
                                fill="none"
                                stroke={seg.color}
                                strokeWidth="18"
                                strokeDasharray={seg.dashArray}
                                strokeDashoffset={seg.dashOffset}
                              />
                            ))}
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="font-mono text-2xl font-bold text-zinc-900 tabular-nums leading-none">
                              {stats.total}
                            </span>
                            <span className="text-[10px] text-zinc-500 mt-0.5">
                              {stats.total === 1 ? 'erro' : 'erros'}
                            </span>
                          </div>
                        </div>

                        {/* Breakdown Legend */}
                        <div className="flex-1 w-full space-y-2">
                          {diagnostics.sortedCauses.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0 text-zinc-700">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: c.color }}
                                />
                                <span className="truncate">{c.label}</span>
                              </span>
                              <span className="font-mono font-semibold text-zinc-900 tabular-nums shrink-0">
                                {c.count}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>

                    {/* Taxa de superação por matéria */}
                    <section className="lg:col-span-6 bg-white border border-zinc-200 rounded-xl p-5">
                      <h3 className="text-sm font-semibold text-zinc-900">
                        Taxa de superação por matéria
                      </h3>
                      <p className="text-xs text-zinc-500 mt-0.5 mb-4">
                        Percentual de erros dominados em cada disciplina
                      </p>

                      <div className="space-y-3">
                        {diagnostics.bySubject.map((s) => (
                          <button
                            key={s.materia}
                            type="button"
                            onClick={() =>
                              jumpToErrorsFiltered({ materia: s.materia, status: 'todos' })
                            }
                            className="w-full text-left group cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs mb-1">
                              <span className="inline-flex items-center gap-2 min-w-0 font-medium text-zinc-800 group-hover:underline">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: s.cor }}
                                />
                                <span className="truncate">{s.materia}</span>
                              </span>
                              <span className="font-mono text-[11px] tabular-nums shrink-0">
                                <span className="text-zinc-500 mr-1.5">
                                  {s.superados}/{s.total}
                                </span>
                                <span className="font-semibold text-zinc-900">{s.pct}%</span>
                              </span>
                            </div>
                            <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#15803d] rounded-full transition-all duration-300"
                                style={{ width: `${s.pct}%` }}
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Detail Reading Drawer */}
      <ErroDetailModal
        isOpen={Boolean(viewingErro)}
        onClose={() => setViewingErroId(null)}
        erro={viewingErro}
        materiaCor={viewingErro ? materiasCores[viewingErro.materia] || '#52525b' : '#52525b'}
        onUpdate={onUpdateErro}
        onEdit={onEditErro}
        onDelete={onDeleteErro}
        onOpenLinkedPonto={(pontoId) => {
          const found = pontos.find((p) => p.id === pontoId);
          if (found) onOpenPonto(found);
        }}
      />
    </div>
  );
};
