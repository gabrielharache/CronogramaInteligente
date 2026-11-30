import React, { useState, useMemo, useEffect } from 'react';
import { PontoEstudo, TipoEstudo } from '../../types';
import {
  MESES_PT,
  DIAS_SEMANA_COMPLETO,
  hojeStr,
  addDays,
  getTipoEstudoConfig,
  calcularPercentualAcerto,
  calcularDificuldadeAutomatica,
  getDificuldadeInfo
} from '../../utils/helpers';
import {
  X,
  Calendar as CalIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Scale,
  Landmark,
  BookOpen,
  Play,
  ChevronDown,
  SquareCheck
} from 'lucide-react';

interface DayDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  dateStr: string;
  onDateChange: (newDate: string) => void;
  pontos: PontoEstudo[];
  materiasCores: Record<string, string>;
  onSelectPonto: (ponto: PontoEstudo) => void;
  onUpdatePonto?: (id: string, updated: Partial<PontoEstudo>) => void;
  onBatchUpdatePontos?: (ids: string[], updated: Partial<PontoEstudo>) => void;
  onNovoPontoNaData: (data: string) => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
  initialCategoryFilter?: TipoEstudo | 'todos';
  examEvents?: {
    date: string;
    title: string;
    subTitle?: string;
    isActive: boolean;
    cor: string;
    id: string;
    type: 'cronograma' | 'edital';
  }[];
  onOpenExamDateModal?: () => void;
}

export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  isOpen,
  onClose,
  dateStr,
  onDateChange,
  pontos = [],
  materiasCores = {},
  onSelectPonto,
  onUpdatePonto,
  onBatchUpdatePontos,
  onNovoPontoNaData,
  onStartFocus,
  initialCategoryFilter = 'todos',
  examEvents = [],
  onOpenExamDateModal
}) => {
  const hoje = hojeStr();
  const [activeFilter, setActiveFilter] = useState<TipoEstudo | 'todos'>(initialCategoryFilter);
  const [openTypeDropdownId, setOpenTypeDropdownId] = useState<string | null>(null);

  useEffect(() => {
    setActiveFilter(initialCategoryFilter);
  }, [initialCategoryFilter, dateStr]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        onDateChange(addDays(dateStr, -1));
      } else if (e.key === 'ArrowRight') {
        onDateChange(addDays(dateStr, 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, dateStr, onDateChange, onClose]);

  const dayPoints = useMemo(() => {
    return (pontos || [])
      .filter((p) => {
        const scheduleDates = p.datas && p.datas.length > 0 ? p.datas : [p.data];
        return scheduleDates.includes(dateStr);
      })
      .sort((a, b) => {
        const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (oA !== oB) return oA - oB;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
  }, [pontos, dateStr]);

  const examsOnThisDay = useMemo(() => {
    return (examEvents || []).filter((ev) => ev.date === dateStr);
  }, [examEvents, dateStr]);

  const groupedPoints = useMemo(() => {
    const leiSeca: PontoEstudo[] = [];
    const jurisprudencia: PontoEstudo[] = [];
    const doutrina: PontoEstudo[] = [];

    dayPoints.forEach((p) => {
      const tipo = p.tipoEstudo || 'doutrina';
      if (tipo === 'lei_seca') leiSeca.push(p);
      else if (tipo === 'jurisprudencia') jurisprudencia.push(p);
      else doutrina.push(p);
    });

    return {
      doutrina,
      lei_seca: leiSeca,
      jurisprudencia
    };
  }, [dayPoints]);

  const stats = useMemo(() => {
    const total = dayPoints.length;
    const lidos = dayPoints.filter((p) => p.lido).length;
    const questoes = dayPoints.filter((p) => p.qFeitas).length;
    const totalmenteConcluidos = dayPoints.filter((p) => p.lido && p.qFeitas).length;
    const pct = total > 0 ? Math.round((totalmenteConcluidos / total) * 100) : 0;
    const allLidos = total > 0 && lidos === total;
    const allQuestoes = total > 0 && questoes === total;

    return {
      total,
      lidos,
      questoes,
      totalmenteConcluidos,
      pct,
      allLidos,
      allQuestoes
    };
  }, [dayPoints]);

  const formattedDateTitle = useMemo(() => {
    if (!dateStr) return { dayOfWeek: '', fullDateStr: '', dayNum: 0 };
    const [y, m, d] = dateStr.split('-');
    const year = parseInt(y, 10);
    const month = parseInt(m, 10);
    const day = parseInt(d, 10);
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = DIAS_SEMANA_COMPLETO[dateObj.getDay()];
    const monthName = MESES_PT[month - 1];
    return {
      dayOfWeek,
      fullDateStr: `${day} de ${monthName} de ${year}`,
      dayNum: day
    };
  }, [dateStr]);

  const isToday = dateStr === hoje;
  const hasExam = examsOnThisDay.length > 0;

  const handleToggleAllLidos = () => {
    if (dayPoints.length === 0) return;
    const targetState = !stats.allLidos;
    const ids = dayPoints.map((p) => p.id);
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { lido: targetState });
    } else if (onUpdatePonto) {
      ids.forEach((id) => onUpdatePonto(id, { lido: targetState }));
    }
  };

  const handleToggleAllQuestoes = () => {
    if (dayPoints.length === 0) return;
    const targetState = !stats.allQuestoes;
    const ids = dayPoints.map((p) => p.id);
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { qFeitas: targetState });
    } else if (onUpdatePonto) {
      ids.forEach((id) => onUpdatePonto(id, { qFeitas: targetState }));
    }
  };

  const handleChangePontoTipo = (id: string, novoTipo: TipoEstudo) => {
    setOpenTypeDropdownId(null);
    if (onUpdatePonto) {
      onUpdatePonto(id, { tipoEstudo: novoTipo });
    }
  };

  if (!isOpen) return null;

  const categories: Array<{
    key: TipoEstudo;
    label: string;
    icon: React.FC<{ className?: string }>;
    iconClass: string;
    items: PontoEstudo[];
  }> = [
    {
      key: 'doutrina',
      label: 'Doutrina',
      icon: BookOpen,
      iconClass: 'text-[#EA580C]',
      items: groupedPoints.doutrina
    },
    {
      key: 'lei_seca',
      label: 'Lei Seca',
      icon: Scale,
      iconClass: 'text-amber-700',
      items: groupedPoints.lei_seca
    },
    {
      key: 'jurisprudencia',
      label: 'Jurisprudência',
      icon: Landmark,
      iconClass: 'text-[#8C1C2C]',
      items: groupedPoints.jurisprudencia
    }
  ];

  const visibleCategories = categories.filter(
    (c) => (activeFilter === 'todos' || activeFilter === c.key) && c.items.length > 0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/40 backdrop-blur-[1px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={formattedDateTitle.fullDateStr}
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[88vh] animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => {
          e.stopPropagation();
          setOpenTypeDropdownId(null);
        }}
      >
        {/* Clean Light/Theme-Aware Header */}
        <div className="px-5 py-4 bg-zinc-50/70 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="font-medium text-zinc-600">{formattedDateTitle.dayOfWeek}</span>
              {isToday && (
                <>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#8C1C2C]">Hoje</span>
                </>
              )}
              {hasExam && (
                <>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="font-semibold text-rose-700">Dia de prova</span>
                </>
              )}
            </div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-zinc-900 leading-snug tracking-tight truncate mt-0.5">
              {formattedDateTitle.fullDateStr}
            </h2>
          </div>

          {/* Day Stepper + Close */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center bg-zinc-200/70 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => onDateChange(addDays(dateStr, -1))}
                className="p-1.5 hover:bg-white text-zinc-600 hover:text-zinc-900 rounded-md transition-colors cursor-pointer"
                title="Dia anterior (←)"
                aria-label="Dia anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onDateChange(hoje)}
                className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isToday
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Hoje
              </button>

              <button
                type="button"
                onClick={() => onDateChange(addDays(dateStr, 1))}
                className="p-1.5 hover:bg-white text-zinc-600 hover:text-zinc-900 rounded-md transition-colors cursor-pointer"
                title="Próximo dia (→)"
                aria-label="Próximo dia"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors cursor-pointer"
              title="Fechar (Esc)"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Exam Notice Strip */}
        {examsOnThisDay.length > 0 && (
          <div className="bg-rose-50/70 border-b border-rose-200/80 px-5 py-2.5 flex items-center justify-between gap-3 shrink-0 text-xs">
            <div className="min-w-0 text-rose-900">
              <span className="font-semibold">Prova agendada: </span>
              <span className="truncate">{examsOnThisDay.map((e) => e.title).join(', ')}</span>
            </div>
            {onOpenExamDateModal && (
              <button
                type="button"
                onClick={onOpenExamDateModal}
                className="font-semibold text-rose-800 hover:text-rose-950 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
              >
                Editar data
              </button>
            )}
          </div>
        )}

        {/* Unified Progress, Segmented Filter & Actions Toolbar */}
        <div className="px-5 py-3 bg-white border-b border-zinc-200 space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Compact Tabular Summary */}
            <div className="flex items-center flex-wrap gap-2.5 text-xs text-zinc-500">
              <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                {stats.total} {stats.total === 1 ? 'tópico' : 'tópicos'}
              </span>

              {stats.total > 0 && (
                <>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {stats.totalmenteConcluidos}/{stats.total} ({stats.pct}%)
                  </span>
                  <div className="w-20 h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#15803d] rounded-full transition-all duration-300"
                      style={{ width: `${stats.pct}%` }}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Clean Action Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {stats.total > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleAllLidos}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      stats.allLidos
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{stats.allLidos ? 'Leituras feitas' : 'Concluir leituras'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleAllQuestoes}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      stats.allQuestoes
                        ? 'bg-zinc-100 border-zinc-300 text-zinc-900 font-semibold'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                    }`}
                  >
                    <SquareCheck className="w-3.5 h-3.5" />
                    <span>{stats.allQuestoes ? 'Questões feitas' : 'Concluir questões'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onNovoPontoNaData(dateStr)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo ponto</span>
              </button>
            </div>
          </div>

          {/* Clean Segmented Type Filter (matching FilterBar style) */}
          {stats.total > 0 && (
            <div className="inline-flex items-center p-0.5 bg-zinc-100 rounded-lg overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'todos', label: 'Todos', count: stats.total },
                  { id: 'doutrina', label: 'Doutrina', count: groupedPoints.doutrina.length },
                  { id: 'lei_seca', label: 'Lei Seca', count: groupedPoints.lei_seca.length },
                  {
                    id: 'jurisprudencia',
                    label: 'Jurisprudência',
                    count: groupedPoints.jurisprudencia.length
                  }
                ] as Array<{ id: TipoEstudo | 'todos'; label: string; count: number }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeFilter === tab.id
                      ? 'bg-white text-zinc-900 font-semibold shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1 font-mono text-[10px] text-zinc-400 tabular-nums">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Body: Single-Elevation Flat Grouped Lists */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-[#f7f7f5]">
          {stats.total === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl py-12 px-6 text-center space-y-3">
              <div className="w-10 h-10 rounded-lg bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
                <CalIcon className="w-5 h-5" />
              </div>
              <h3 className="font-serif font-bold text-base text-zinc-900">
                Nenhum tópico programado para este dia
              </h3>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Aproveite para revisar pontos pendentes ou adicione novos conteúdos para esta data.
              </p>
              <button
                type="button"
                onClick={() => onNovoPontoNaData(dateStr)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar tópico</span>
              </button>
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl py-10 px-6 text-center space-y-2">
              <p className="text-sm text-zinc-600">
                Nenhum tópico deste tipo agendado para este dia.
              </p>
              <button
                type="button"
                onClick={() => setActiveFilter('todos')}
                className="text-xs font-semibold text-zinc-800 hover:underline cursor-pointer"
              >
                Ver todos os tipos
              </button>
            </div>
          ) : (
            visibleCategories.map((group) => {
              const GroupIcon = group.icon;
              const doneCount = group.items.filter((p) => p.lido && p.qFeitas).length;

              return (
                <section
                  key={group.key}
                  className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
                >
                  {/* Group Header */}
                  <div className="px-4 py-2.5 bg-zinc-50/70 border-b border-zinc-200/70 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <GroupIcon className={`w-3.5 h-3.5 ${group.iconClass}`} />
                      <h3 className="font-semibold text-zinc-900">{group.label}</h3>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span className="font-mono text-zinc-500 tabular-nums">
                        {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <span className="text-xs font-mono text-zinc-500 tabular-nums">
                      {doneCount}/{group.items.length} concluídos
                    </span>
                  </div>

                  {/* Flat Divided Study Point Rows */}
                  <div className="divide-y divide-zinc-200/70">
                    {group.items.map((ponto) => renderPontoRow(ponto))}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Clean Footer */}
        <div className="px-5 py-3 bg-white border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-500 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5">
            <span>Navegar dias:</span>
            <kbd className="px-1.5 py-0.5 bg-zinc-50 border border-zinc-200 rounded font-mono text-[10px] text-zinc-600">
              ←
            </kbd>
            <kbd className="px-1.5 py-0.5 bg-zinc-50 border border-zinc-200 rounded font-mono text-[10px] text-zinc-600">
              →
            </kbd>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-3.5 py-1.5 bg-white hover:bg-zinc-50 text-zinc-700 hover:text-zinc-900 font-semibold rounded-lg border border-zinc-200 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );

  function renderPontoRow(p: PontoEstudo) {
    const spineColor = materiasCores[p.materia] || '#8C1C2C';
    const isDone = p.lido && p.qFeitas;
    const tipo = p.tipoEstudo || 'doutrina';
    const tipoCfg = getTipoEstudoConfig(tipo);
    const isTypeMenuOpen = openTypeDropdownId === p.id;

    const partStr =
      p.datas && p.datas.length > 1 && p.datas.indexOf(dateStr) !== -1
        ? `${p.datas.indexOf(dateStr) + 1}/${p.datas.length}`
        : '';

    const pctAcerto = calcularPercentualAcerto(p);
    const difAuto = calcularDificuldadeAutomatica(p);
    const difInfo = difAuto ? getDificuldadeInfo(difAuto) : null;
    const subTopicos = p.subTopicos || [];
    const doneSub = subTopicos.filter((s) => s.concluido).length;
    const hasNotes = Boolean(p.artigosLei || p.jurisprudenciaRef || p.notas);

    return (
      <div
        key={p.id}
        className={`group px-4 py-3 flex items-start gap-3 transition-colors ${
          isDone ? 'bg-zinc-50/60' : 'bg-white hover:bg-zinc-50/70'
        }`}
      >
        {/* Crisp Square Leitura Checkbox */}
        <button
          type="button"
          onClick={() => onUpdatePonto?.(p.id, { lido: !p.lido })}
          className={`w-5 h-5 rounded-xs shrink-0 mt-0.5 border flex items-center justify-center transition-colors cursor-pointer ${
            p.lido
              ? 'bg-[#15803d] border-[#15803d] text-white'
              : 'border-zinc-300 bg-white hover:border-zinc-500'
          }`}
          title={p.lido ? 'Marcar leitura como pendente' : 'Marcar leitura como concluída'}
          aria-label={p.lido ? 'Marcar leitura como pendente' : 'Marcar leitura como concluída'}
        >
          {p.lido && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </button>

        {/* Center Scannable Content */}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => onSelectPonto(p)}
        >
          {/* Quiet Unboxed Metadata Line */}
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-zinc-500 leading-none mb-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: spineColor }}
              />
              <span className="truncate max-w-[200px]">{p.materia}</span>
            </span>

            <span className="text-zinc-300" aria-hidden="true">·</span>

            {/* Subtle inline Type switcher (no pill enclosure) */}
            <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenTypeDropdownId(isTypeMenuOpen ? null : p.id)}
                className="inline-flex items-center gap-0.5 text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
                title="Alterar tipo de estudo"
              >
                <span>{tipoCfg.label}</span>
                <ChevronDown className="w-3 h-3 text-zinc-400" />
              </button>

              {isTypeMenuOpen && (
                <div className="absolute left-0 top-full mt-1 w-40 bg-white border border-zinc-200 rounded-lg shadow-lg py-1 z-50 text-xs">
                  {(
                    [
                      { id: 'doutrina', label: 'Doutrina' },
                      { id: 'lei_seca', label: 'Lei Seca' },
                      { id: 'jurisprudencia', label: 'Jurisprudência' }
                    ] as Array<{ id: TipoEstudo; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChangePontoTipo(p.id, opt.id)}
                      className={`w-full px-3 py-1.5 text-left flex items-center justify-between cursor-pointer ${
                        tipo === opt.id
                          ? 'bg-zinc-100 text-zinc-900 font-semibold'
                          : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {tipo === opt.id && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {typeof p.ordem === 'number' && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">#{p.ordem}</span>
              </>
            )}

            {partStr && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="text-zinc-600 font-medium">Sessão {partStr}</span>
              </>
            )}
          </div>

          {/* Primary Title */}
          <h4
            className={`font-serif text-[15px] font-semibold leading-snug tracking-tight transition-colors ${
              p.lido ? 'line-through text-zinc-400' : 'text-zinc-900 group-hover:text-black'
            }`}
          >
            {p.titulo}
          </h4>

          {/* Populated Summary Indicators Only */}
          {(pctAcerto !== null || subTopicos.length > 0 || hasNotes) && (
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0.5 mt-1 text-xs text-zinc-500">
              {pctAcerto !== null && difInfo && (
                <span className={`font-mono text-[11px] font-semibold tabular-nums ${difInfo.badgeText}`}>
                  {p.qAcertos || 0}/{p.qTotal} ({pctAcerto}% · {difInfo.label})
                </span>
              )}
              {subTopicos.length > 0 && (
                <span className="font-mono text-[11px] tabular-nums">
                  Checklist {doneSub}/{subTopicos.length}
                </span>
              )}
              {hasNotes && (
                <span className="text-[11px] truncate max-w-[260px]">
                  {p.artigosLei || p.jurisprudenciaRef || p.notas}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right Clean Actions: Questões toggle + Foco + Detalhes */}
        <div className="flex items-center gap-1 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdatePonto?.(p.id, { qFeitas: !p.qFeitas });
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              p.qFeitas
                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100'
            }`}
            title={p.qFeitas ? 'Marcar questões como pendentes' : 'Marcar questões como feitas'}
          >
            {p.qFeitas && <Check className="w-3.5 h-3.5 text-emerald-700" />}
            <span>Questões</span>
          </button>

          {onStartFocus && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartFocus(p);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              title="Iniciar sessão de foco"
            >
              <Play className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
              <span className="hidden sm:inline">Foco</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPonto(p);
            }}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            title="Abrir painel de detalhes"
            aria-label="Abrir painel de detalhes"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }
};
