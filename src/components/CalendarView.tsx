import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PontoEstudo, TipoEstudo, Cronograma, Edital } from '../types';
import { 
  MESES_PT, 
  hojeStr, 
  shiftMonth, 
  formatarDataBr, 
  calcularPercentualAcerto, 
  calcularDificuldadeAutomatica, 
  getDificuldadeInfo,
  getTipoEstudoConfig,
  TIPO_ESTUDO_CONFIG
} from '../utils/helpers';
import { 
  ChevronLeft,
  ChevronRight,
  ChevronUp, 
  ChevronDown, 
  Plus, 
  Calendar as CalIcon, 
  Check, 
  BookOpen, 
  Scale, 
  Landmark,
  Maximize2,
  Minimize2,
  CalendarDays,
  Layers,
  LayoutGrid,
  ArrowRight,
  Sparkles,
  CheckSquare,
  Square,
  X,
  Palette
} from 'lucide-react';
import { DayDetailModal } from './modals/DayDetailModal';

interface CalendarViewProps {
  pontos: PontoEstudo[];
  allPontos: PontoEstudo[];
  materiasCores: Record<string, string>;
  onSelectPonto: (ponto: PontoEstudo) => void;
  onMovePontoDate: (pontoId: string, newDate: string) => void;
  onNovoPontoNaData: (data: string) => void;
  onUpdatePonto?: (id: string, updated: Partial<PontoEstudo>) => void;
  onBatchUpdatePontos?: (ids: string[], updated: Partial<PontoEstudo>) => void;
  onOpenBulkEditModal?: (selectedIds?: string[]) => void;
  cronogramas?: Cronograma[];
  editais?: Edital[];
  activeCronogramaId?: string;
  onOpenExamDateModal?: () => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  pontos,
  allPontos,
  materiasCores,
  onSelectPonto,
  onMovePontoDate,
  onNovoPontoNaData,
  onUpdatePonto,
  onBatchUpdatePontos,
  onOpenBulkEditModal,
  cronogramas = [],
  editais = [],
  activeCronogramaId = 'all',
  onOpenExamDateModal,
  onStartFocus
}) => {
  const hoje = hojeStr();
  const currentYearMonth = hoje.slice(0, 7);

  // Determine active exam date using exact same fallback order as sidebar
  const activeExamInfo = useMemo(() => {
    const activeCronogramaObj = cronogramas.find(c => c.id === activeCronogramaId);
    if (activeCronogramaObj?.dataProva) {
      return {
        date: activeCronogramaObj.dataProva,
        title: activeCronogramaObj.nome,
        subTitle: activeCronogramaObj.descricao || 'Data do Exame',
        isActive: true,
        cor: activeCronogramaObj.cor || '#8C1C2C',
        sourceId: activeCronogramaObj.id,
        sourceType: 'cronograma' as const
      };
    }
    if (activeCronogramaObj?.editalId) {
      const linked = editais.find(e => e.id === activeCronogramaObj.editalId);
      if (linked?.dataProva) {
        return {
          date: linked.dataProva,
          title: linked.nome,
          subTitle: linked.cargo || 'Edital',
          isActive: true,
          cor: '#831843',
          sourceId: linked.id,
          sourceType: 'edital' as const
        };
      }
    }
    const upcoming = editais.find(e => e.dataProva && e.dataProva >= hoje) || editais[0];
    if (upcoming?.dataProva) {
      return {
        date: upcoming.dataProva,
        title: upcoming.nome,
        subTitle: upcoming.cargo || 'Edital',
        isActive: true,
        cor: '#831843',
        sourceId: upcoming.id,
        sourceType: 'edital' as const
      };
    }
    return { date: '', title: '', subTitle: '', isActive: false, cor: '', sourceId: '', sourceType: 'edital' as const };
  }, [cronogramas, editais, activeCronogramaId, hoje]);

  const initialMonth = useMemo(() => {
    return currentYearMonth;
  }, [currentYearMonth]);

  // View modes: 'single' (focused month by month) or 'stream' (continuous scroll)
  const [displayMode, setDisplayMode] = useState<'single' | 'stream'>('single');
  const [selectedMonth, setSelectedMonth] = useState<string>(initialMonth);
  const [isFullWidth, setIsFullWidth] = useState<boolean>(false);

  // Calendar Density: 'grouped' (grouped by category: Lei Seca, Jurisprudência, Doutrina) vs 'detailed' (expanded cards)
  const [calendarDensity, setCalendarDensity] = useState<'grouped' | 'detailed'>('grouped');

  // Day Focus Modal State
  const [selectedDayForModal, setSelectedDayForModal] = useState<string | null>(null);
  const [initialCategoryForModal, setInitialCategoryForModal] = useState<TipoEstudo | 'todos'>('todos');

  const handleOpenDayModal = (dateStr: string, category: TipoEstudo | 'todos' = 'todos') => {
    setSelectedDayForModal(dateStr);
    setInitialCategoryForModal(category);
  };

  // Card Type & Batch Selection States
  const [isBatchMode, setIsBatchMode] = useState<boolean>(false);
  const [selectedPointIds, setSelectedPointIds] = useState<Set<string>>(new Set());
  const [openTypeMenuId, setOpenTypeMenuId] = useState<string | null>(null);

  // Close open dropdown on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setOpenTypeMenuId(null);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Sync calendar focused month when the active schedule's exam month changes
  useEffect(() => {
    setSelectedMonth(initialMonth);
  }, [initialMonth]);

  // Drag and drop states
  const [draggedPontoId, setDraggedPontoId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Gather all exam events from cronogramas and editais, ensuring resolved active exam is always included
  const examEvents = useMemo(() => {
    const list: {
      date: string;
      title: string;
      subTitle?: string;
      isActive: boolean;
      cor: string;
      id: string;
      type: 'cronograma' | 'edital';
    }[] = [];

    const addedKeys = new Set<string>();
    const activeCronogramaObj = cronogramas.find(c => c.id === activeCronogramaId);

    // 1. Always include resolved active exam event first
    if (activeExamInfo.date && activeExamInfo.sourceId) {
      const key = `${activeExamInfo.sourceType}-${activeExamInfo.sourceId}-${activeExamInfo.date}`;
      addedKeys.add(key);
      list.push({
        date: activeExamInfo.date,
        title: activeExamInfo.title,
        subTitle: activeExamInfo.subTitle,
        isActive: true,
        cor: activeExamInfo.cor,
        id: activeExamInfo.sourceId,
        type: activeExamInfo.sourceType
      });
    }

    // 2. From cronogramas
    cronogramas.forEach(c => {
      if (c.dataProva) {
        const isThisActive = c.id === activeCronogramaId;
        const key = `cronograma-${c.id}-${c.dataProva}`;
        if (!addedKeys.has(key)) {
          addedKeys.add(key);
          list.push({
            date: c.dataProva,
            title: c.nome,
            subTitle: c.descricao || 'Data do Exame',
            isActive: isThisActive || activeCronogramaId === 'all',
            cor: c.cor || '#8C1C2C',
            id: c.id,
            type: 'cronograma'
          });
        }
      }
    });

    // 3. From editais
    editais.forEach(e => {
      if (e.dataProva) {
        const isLinkedToActive = activeCronogramaObj?.editalId === e.id;
        const key = `edital-${e.id}-${e.dataProva}`;
        if (!addedKeys.has(key)) {
          addedKeys.add(key);
          list.push({
            date: e.dataProva,
            title: e.nome,
            subTitle: e.cargo || 'Edital',
            isActive: isLinkedToActive || activeCronogramaId === 'all',
            cor: '#831843',
            id: e.id,
            type: 'edital'
          });
        }
      }
    });

    return list;
  }, [cronogramas, editais, activeCronogramaId, activeExamInfo]);

  // Determine initial list of all months with scheduled points or exam dates
  const allAvailableMonths = useMemo(() => {
    const pointsMonths = allPontos.filter(p => Boolean(p.data)).map(p => p.data.slice(0, 7));
    const examMonths = examEvents.map(ev => ev.date.slice(0, 7));
    const unique = Array.from(new Set([...pointsMonths, ...examMonths, currentYearMonth])).sort();
    
    if (unique.length === 0) {
      return [currentYearMonth, shiftMonth(currentYearMonth, 1), shiftMonth(currentYearMonth, 2)];
    }
    
    // Add one month after the last if not present
    const last = unique[unique.length - 1];
    const nextAfterLast = shiftMonth(last, 1);
    if (!unique.includes(nextAfterLast)) {
      unique.push(nextAfterLast);
    }
    return unique;
  }, [allPontos, examEvents, currentYearMonth]);

  const [visibleMonths, setVisibleMonths] = useState<string[]>(allAvailableMonths);

  useEffect(() => {
    setVisibleMonths(prev => Array.from(new Set([...prev, ...allAvailableMonths])).sort());
  }, [allAvailableMonths]);

  // Points grouped by date, ordered by logical ordem
  const pointsByDate = useMemo(() => {
    const map: Record<string, PontoEstudo[]> = {};
    (pontos || []).forEach(p => {
      const scheduleDates = p.datas && p.datas.length > 0 ? p.datas : [p.data];
      scheduleDates.forEach(dateStr => {
        if (dateStr) {
          if (!map[dateStr]) map[dateStr] = [];
          if (!map[dateStr].some(existing => existing.id === p.id)) {
            map[dateStr].push(p);
          }
        }
      });
    });
    // Sort each day's points by logical ordem
    Object.keys(map).forEach(date => {
      map[date].sort((a, b) => {
        const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (oA !== oB) return oA - oB;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
    });
    return map;
  }, [pontos]);

  // Format month and year label cleanly (e.g. "Agosto 2026")
  const formatMonthLabel = (ym: string) => {
    const [y, m] = ym.split('-');
    const idx = parseInt(m, 10) - 1;
    return `${MESES_PT[idx]} ${y}`;
  };

  // Month navigation helpers
  const handlePrevMonth = () => {
    setSelectedMonth(prev => shiftMonth(prev, -1));
  };

  const handleNextMonth = () => {
    setSelectedMonth(prev => shiftMonth(prev, 1));
  };

  const handlePrependMonth = () => {
    if (visibleMonths.length === 0) return;
    const earliest = visibleMonths[0];
    const prev = shiftMonth(earliest, -1);
    setVisibleMonths([prev, ...visibleMonths]);
  };

  const handleAppendMonth = () => {
    if (visibleMonths.length === 0) return;
    const latest = visibleMonths[visibleMonths.length - 1];
    const next = shiftMonth(latest, 1);
    setVisibleMonths([...visibleMonths, next]);
  };

  const scrollToToday = () => {
    if (displayMode === 'single') {
      setSelectedMonth(currentYearMonth);
    } else {
      if (!visibleMonths.includes(currentYearMonth)) {
        setVisibleMonths(prev => Array.from(new Set([...prev, currentYearMonth])).sort());
      }
      setTimeout(() => {
        const todayEl = document.getElementById(`cal-day-${hoje}`);
        if (todayEl) {
          todayEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedPontoId(id);
  };

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    if (dragOverDate !== dateStr) {
      setDragOverDate(dateStr);
    }
  };

  const handleDrop = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedPontoId;
    if (id && dateStr) {
      onMovePontoDate(id, dateStr);
    }
    setDraggedPontoId(null);
    setDragOverDate(null);
  };

  const weekDays = [
    { label: "Segunda", short: "SEG" },
    { label: "Terça", short: "TER" },
    { label: "Quarta", short: "QUA" },
    { label: "Quinta", short: "QUI" },
    { label: "Sexta", short: "SEX" },
    { label: "Sábado", short: "SÁB" },
    { label: "Domingo", short: "DOM" }
  ];

  // Batch selection handlers
  const toggleSelectPoint = (id: string) => {
    setSelectedPointIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllPointsInMonth = (ym: string) => {
    const idsInMonth = pontos.filter(p => p.data && p.data.startsWith(ym)).map(p => p.id);
    setSelectedPointIds(prev => new Set([...prev, ...idsInMonth]));
  };

  const selectAllPoints = () => {
    setSelectedPointIds(new Set(pontos.map(p => p.id)));
  };

  const handleBatchChangeType = (novoTipo: TipoEstudo) => {
    if (selectedPointIds.size === 0) return;
    const ids = Array.from(selectedPointIds);
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { tipoEstudo: novoTipo });
    } else if (onUpdatePonto) {
      ids.forEach(id => onUpdatePonto(id, { tipoEstudo: novoTipo }));
    }
    setSelectedPointIds(new Set());
  };

  const renderInteractiveTipoBadge = (p: PontoEstudo) => {
    const tipo = p.tipoEstudo || 'doutrina';
    const cfg = getTipoEstudoConfig(tipo);
    const isOpen = openTypeMenuId === p.id;

    const handleChangeTipo = (e: React.MouseEvent, novoTipo: TipoEstudo) => {
      e.stopPropagation();
      setOpenTypeMenuId(null);
      if (onUpdatePonto) {
        onUpdatePonto(p.id, { tipoEstudo: novoTipo });
      }
    };

    return (
      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenTypeMenuId(isOpen ? null : p.id);
          }}
          className="inline-flex items-center gap-1 p-1 hover:bg-zinc-100 rounded-md transition-colors cursor-pointer group"
          title={`Tipo: ${cfg.label}. Clique para alterar.`}
        >
          {tipo === 'lei_seca' && <Scale className="w-3.5 h-3.5 text-[#71717A]" />}
          {tipo === 'jurisprudencia' && <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />}
          {tipo === 'doutrina' && <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />}
          <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-tight hidden sm:inline">
            {cfg.shortLabel}
          </span>
          <ChevronDown className="w-2.5 h-2.5 text-zinc-400 group-hover:text-zinc-600 transition-colors" />
        </button>

        {isOpen && (
          <div 
            className="absolute right-0 top-full mt-1 w-44 bg-white border border-zinc-200 rounded-xl shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-100 mb-1">
              Alterar Tipo do Card
            </div>

            <button
              type="button"
              onClick={(e) => handleChangeTipo(e, 'doutrina')}
              className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                tipo === 'doutrina' ? 'bg-zinc-100 text-zinc-900 font-bold' : 'hover:bg-zinc-50 text-zinc-700'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>Doutrina</span>
              </div>
              {tipo === 'doutrina' && <Check className="w-3.5 h-3.5 text-zinc-700" />}
            </button>

            <button
              type="button"
              onClick={(e) => handleChangeTipo(e, 'lei_seca')}
              className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                tipo === 'lei_seca' ? 'bg-zinc-100 text-zinc-900 font-bold' : 'hover:bg-zinc-50 text-zinc-700'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Lei Seca</span>
              </div>
              {tipo === 'lei_seca' && <Check className="w-3.5 h-3.5 text-zinc-700" />}
            </button>

            <button
              type="button"
              onClick={(e) => handleChangeTipo(e, 'jurisprudencia')}
              className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                tipo === 'jurisprudencia' ? 'bg-zinc-100 text-zinc-900 font-bold' : 'hover:bg-zinc-50 text-zinc-700'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />
                <span>Jurisprudência</span>
              </div>
              {tipo === 'jurisprudencia' && <Check className="w-3.5 h-3.5 text-zinc-700" />}
            </button>
          </div>
        )}
      </div>
    );
  };

  // Render a specific month block
  const renderMonthBlock = (ym: string) => {
    const [yearStr, monthStr] = ym.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const firstDayOfWeek = (new Date(year, month - 1, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month, 0).getDate();

    const monthPoints = pontos.filter(p => p.data && p.data.startsWith(ym));
    const monthTotalPoints = monthPoints.length;
    const monthDonePoints = monthPoints.filter(p => p.lido && p.qFeitas).length;
    const monthPct = monthTotalPoints > 0 ? Math.round((monthDonePoints / monthTotalPoints) * 100) : 0;

    return (
      <div 
        key={ym} 
        id={`cal-month-${ym}`}
        className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-6 shadow-2xs space-y-4"
      >
        {/* Month Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-zinc-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-bold text-base shadow-2xs">
              {monthStr}
            </div>
            <div>
              <h3 className="font-sans font-bold text-xl sm:text-2xl text-zinc-900 tracking-tight">
                {MESES_PT[month - 1]} {year}
              </h3>
              <p className="text-xs text-zinc-500">
                {monthTotalPoints === 0 
                  ? 'Nenhum tópico agendado neste mês' 
                  : `${monthTotalPoints} ${monthTotalPoints === 1 ? 'tópico de estudo programado' : 'tópicos de estudo programados'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {monthTotalPoints > 0 && (
              <div className="flex items-center gap-2 bg-zinc-50 border border-zinc-200/80 px-3 py-1.5 rounded-lg text-xs">
                <span className="text-zinc-600 font-medium">Progresso do mês:</span>
                <span className="font-bold text-zinc-900">{monthDonePoints}/{monthTotalPoints} ({monthPct}%)</span>
                <div className="w-16 h-2 bg-zinc-200 rounded-full overflow-hidden ml-1">
                  <div 
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${monthPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable container with min-width to ensure spacious calendar columns */}
        <div className="overflow-x-auto pb-3 -mx-2 px-2 sm:mx-0 sm:px-0">
          <div className="min-w-[1100px] w-full">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-3 sm:gap-3.5 mb-3 text-center">
              {weekDays.map((wd, index) => {
                const isWeekend = index >= 5;
                return (
                  <div 
                    key={wd.short} 
                    className={`py-2.5 px-3 rounded-xl font-sans text-xs font-bold border transition-colors ${
                      isWeekend 
                        ? 'bg-zinc-100/80 text-zinc-600 border-zinc-200/70' 
                        : 'bg-zinc-50 text-zinc-800 border-zinc-200/90'
                    }`}
                  >
                    <span className="hidden sm:inline">{wd.label}</span>
                    <span className="sm:hidden">{wd.short}</span>
                  </div>
                );
              })}
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-3 sm:gap-3.5">
              {/* Empty days before month start */}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div
                  key={`empty-${ym}-${i}`}
                  className="min-h-[150px] bg-zinc-50/40 rounded-xl border border-dashed border-zinc-200/60 opacity-30 flex items-center justify-center text-zinc-300 select-none text-xs"
                />
              ))}

              {/* Actual Month Days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dayStr = String(dayNum).padStart(2, '0');
                const dateStr = `${year}-${monthStr}-${dayStr}`;
                const isToday = dateStr === hoje;
                const pointsOnThisDay = pointsByDate[dateStr] || [];
                const isDragOver = dragOverDate === dateStr;
                const allDone = pointsOnThisDay.length > 0 && pointsOnThisDay.every(p => p.lido && p.qFeitas);

                const examsOnThisDay = examEvents.filter(ev => ev.date === dateStr);
                const hasActiveExam = examsOnThisDay.some(ev => ev.isActive);

                return (
                  <div
                    key={dateStr}
                    id={`cal-day-${dateStr}`}
                    onDragOver={(e) => handleDragOver(e, dateStr)}
                    onDragLeave={() => setDragOverDate(null)}
                    onDrop={(e) => handleDrop(e, dateStr)}
                    className={`min-h-[150px] sm:min-h-[175px] p-3 sm:p-3.5 rounded-xl border flex flex-col justify-between transition-all relative group ${
                      isToday
                        ? 'border-zinc-900 ring-2 ring-zinc-900/15 bg-white shadow-xs'
                        : isDragOver
                        ? 'border-zinc-900 bg-zinc-100 ring-2 ring-zinc-400/30'
                        : hasActiveExam
                        ? 'border-rose-400 bg-rose-50/10 shadow-3xs ring-2 ring-rose-300/30'
                        : allDone
                        ? 'border-emerald-200 bg-emerald-50/20 hover:border-emerald-300'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-2xs'
                    }`}
                  >
                    {/* Day Cell Header */}
                    <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-zinc-100">
                      <div 
                        className="flex items-center gap-1.5 cursor-pointer group/daynum"
                        onClick={() => handleOpenDayModal(dateStr, 'todos')}
                        title={`Clique para abrir a visão completa de ${formatarDataBr(dateStr)} (${pointsOnThisDay.length} tópicos)`}
                      >
                        <span className={`font-mono text-xs font-bold rounded-md px-2.5 py-0.5 flex items-center justify-center transition-all ${
                          isToday
                            ? 'bg-zinc-900 text-white shadow-2xs group-hover/daynum:bg-zinc-800'
                            : hasActiveExam
                            ? 'bg-rose-600 text-white font-extrabold shadow-3xs group-hover/daynum:bg-rose-700'
                            : allDone
                            ? 'bg-emerald-100 text-emerald-900 font-bold group-hover/daynum:bg-emerald-200'
                            : 'text-zinc-800 bg-zinc-100 group-hover/daynum:bg-zinc-200 group-hover/daynum:text-zinc-950'
                        }`}>
                          {dayNum}
                        </span>
                        {isToday && (
                          <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-zinc-900 bg-zinc-200/80 px-1.5 py-0.5 rounded">
                            Hoje
                          </span>
                        )}
                        {hasActiveExam && (
                          <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-rose-700 bg-rose-100/90 border border-rose-200 px-1.5 py-0.5 rounded">
                            PROVA
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        {pointsOnThisDay.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDayModal(dateStr, 'todos');
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-all cursor-pointer"
                            title={`Abrir todos os tópicos de ${formatarDataBr(dateStr)}`}
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => onNovoPontoNaData(dateStr)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-all cursor-pointer"
                          title={`Adicionar tópico em ${formatarDataBr(dateStr)}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Study Points & Exams inside this Day */}
                    {calendarDensity === 'grouped' ? (
                      /* Grouped Mode: Clean, uncluttered capsules for Lei Seca, Jurisprudência, Doutrina */
                      <div className="space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          {/* Render Exams */}
                          {examsOnThisDay.map((ev) => (
                            <div
                              key={`${ev.type}-${ev.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenExamDateModal) {
                                  onOpenExamDateModal();
                                }
                              }}
                              className={`p-2 rounded-lg border-2 text-left cursor-pointer transition-all shadow-3xs hover:scale-[1.02] flex items-center gap-1.5 ${
                                ev.isActive
                                  ? 'bg-rose-50 border-rose-300 hover:border-rose-400 text-rose-950 font-bold'
                                  : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 text-zinc-500 font-medium'
                              }`}
                              title="Data Oficial da Prova do Concurso. Clique para alterar."
                            >
                              <span className="text-xs shrink-0">🏆</span>
                              <div className="flex-1 min-w-0">
                                <div className="text-[8px] uppercase font-mono tracking-wider opacity-75">
                                  {ev.isActive ? 'PROVA ATIVA' : 'OUTRA PROVA'}
                                </div>
                                <div className="text-[10px] leading-tight font-extrabold truncate text-rose-900">
                                  {ev.title}
                                </div>
                              </div>
                            </div>
                          ))}

                          {pointsOnThisDay.length === 0 ? (
                            <div 
                              onClick={() => onNovoPontoNaData(dateStr)}
                              className="h-20 border border-dashed border-zinc-200/80 rounded-lg flex flex-col items-center justify-center text-zinc-300 hover:text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50/50 transition-all cursor-pointer text-center p-2 group/empty"
                              title="Clique para agendar novo tópico"
                            >
                              <Plus className="w-4 h-4 opacity-40 group-hover/empty:opacity-100 transition-opacity mb-1" />
                              <span className="text-[10px] font-medium opacity-60 group-hover/empty:opacity-100">Disponível</span>
                            </div>
                          ) : (
                            (() => {
                              const leiSecaList = pointsOnThisDay.filter(p => p.tipoEstudo === 'lei_seca');
                              const jurisList = pointsOnThisDay.filter(p => p.tipoEstudo === 'jurisprudencia');
                              const doutrinaList = pointsOnThisDay.filter(p => p.tipoEstudo === 'doutrina' || !p.tipoEstudo);

                              return (
                                <>
                                  {/* 1. Lei Seca Capsule */}
                                  {leiSecaList.length > 0 && (
                                    <div
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenDayModal(dateStr, 'lei_seca');
                                      }}
                                      className="p-2 rounded-lg border border-amber-200/90 bg-amber-50/60 hover:bg-amber-100/90 hover:border-amber-300 transition-all cursor-pointer shadow-3xs group/c text-left"
                                      title="Clique para abrir os cards de Lei Seca deste dia"
                                    >
                                      <div className="flex items-center justify-between gap-1 mb-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <Scale className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                          <span className="text-[11px] font-bold text-amber-950 uppercase tracking-tight truncate">
                                            Lei Seca
                                          </span>
                                        </div>
                                        <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-200/80 text-amber-900 shrink-0 border border-amber-300/60">
                                          {leiSecaList.length}
                                        </span>
                                      </div>

                                      <div className="flex items-center justify-between text-[10px] text-amber-900/80 mb-1">
                                        <span>
                                          {leiSecaList.filter(p => p.lido).length}/{leiSecaList.length} lidos
                                        </span>
                                        {leiSecaList.every(p => p.lido && p.qFeitas) && (
                                          <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                                            <Check className="w-3 h-3" /> Feito
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1 flex-wrap overflow-hidden max-h-5">
                                        {Array.from(new Set(leiSecaList.map(p => p.materia))).slice(0, 2).map(mat => (
                                          <span
                                            key={mat}
                                            className="text-[9px] font-medium px-1 py-0.2 rounded text-zinc-700 bg-white/90 border border-amber-200/60 truncate max-w-[95px]"
                                          >
                                            {mat}
                                          </span>
                                        ))}
                                        {new Set(leiSecaList.map(p => p.materia)).size > 2 && (
                                          <span className="text-[8px] text-amber-700 font-bold">
                                            +{new Set(leiSecaList.map(p => p.materia)).size - 2}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {/* 2. Jurisprudência Capsule */}
                                  {jurisList.length > 0 && (
                                    <div
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenDayModal(dateStr, 'jurisprudencia');
                                      }}
                                      className="p-2 rounded-lg border border-rose-200/90 bg-rose-50/60 hover:bg-rose-100/90 hover:border-rose-300 transition-all cursor-pointer shadow-3xs group/c text-left"
                                      title="Clique para abrir os cards de Jurisprudência deste dia"
                                    >
                                      <div className="flex items-center justify-between gap-1 mb-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <Landmark className="w-3.5 h-3.5 text-[#8C1C2C] shrink-0" />
                                          <span className="text-[11px] font-bold text-rose-950 uppercase tracking-tight truncate">
                                            Jurisprudência
                                          </span>
                                        </div>
                                        <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-200/80 text-rose-900 shrink-0 border border-rose-300/60">
                                          {jurisList.length}
                                        </span>
                                      </div>

                                      <div className="flex items-center justify-between text-[10px] text-rose-900/80 mb-1">
                                        <span>
                                          {jurisList.filter(p => p.lido).length}/{jurisList.length} lidos
                                        </span>
                                        {jurisList.every(p => p.lido && p.qFeitas) && (
                                          <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                                            <Check className="w-3 h-3" /> Feito
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1 flex-wrap overflow-hidden max-h-5">
                                        {Array.from(new Set(jurisList.map(p => p.materia))).slice(0, 2).map(mat => (
                                          <span
                                            key={mat}
                                            className="text-[9px] font-medium px-1 py-0.2 rounded text-zinc-700 bg-white/90 border border-rose-200/60 truncate max-w-[95px]"
                                          >
                                            {mat}
                                          </span>
                                        ))}
                                        {new Set(jurisList.map(p => p.materia)).size > 2 && (
                                          <span className="text-[8px] text-rose-700 font-bold">
                                            +{new Set(jurisList.map(p => p.materia)).size - 2}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {/* 3. Doutrina Capsule */}
                                  {doutrinaList.length > 0 && (
                                    <div
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenDayModal(dateStr, 'doutrina');
                                      }}
                                      className="p-2 rounded-lg border border-orange-200/90 bg-orange-50/60 hover:bg-orange-100/90 hover:border-orange-300 transition-all cursor-pointer shadow-3xs group/c text-left"
                                      title="Clique para abrir os cards de Doutrina deste dia"
                                    >
                                      <div className="flex items-center justify-between gap-1 mb-1">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <BookOpen className="w-3.5 h-3.5 text-orange-700 shrink-0" />
                                          <span className="text-[11px] font-bold text-orange-950 uppercase tracking-tight truncate">
                                            Doutrina
                                          </span>
                                        </div>
                                        <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-orange-200/80 text-orange-900 shrink-0 border border-orange-300/60">
                                          {doutrinaList.length}
                                        </span>
                                      </div>

                                      <div className="flex items-center justify-between text-[10px] text-orange-900/80 mb-1">
                                        <span>
                                          {doutrinaList.filter(p => p.lido).length}/{doutrinaList.length} lidos
                                        </span>
                                        {doutrinaList.every(p => p.lido && p.qFeitas) && (
                                          <span className="text-emerald-700 font-bold flex items-center gap-0.5">
                                            <Check className="w-3 h-3" /> Feito
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1 flex-wrap overflow-hidden max-h-5">
                                        {Array.from(new Set(doutrinaList.map(p => p.materia))).slice(0, 2).map(mat => (
                                          <span
                                            key={mat}
                                            className="text-[9px] font-medium px-1 py-0.2 rounded text-zinc-700 bg-white/90 border border-orange-200/60 truncate max-w-[95px]"
                                          >
                                            {mat}
                                          </span>
                                        ))}
                                        {new Set(doutrinaList.map(p => p.materia)).size > 2 && (
                                          <span className="text-[8px] text-orange-700 font-bold">
                                            +{new Set(doutrinaList.map(p => p.materia)).size - 2}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </>
                              );
                            })()
                          )}
                        </div>

                        {/* Open Day Button on bottom of cell */}
                        {pointsOnThisDay.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDayModal(dateStr, 'todos');
                            }}
                            className="w-full mt-2 py-1.5 px-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-[10px] font-bold flex items-center justify-between transition-all cursor-pointer shadow-3xs group/btn"
                            title="Clique para abrir todos os cards deste dia com detalhes completos"
                          >
                            <span>Abrir dia</span>
                            <span className="flex items-center gap-1 text-zinc-300 group-hover/btn:text-white transition-colors">
                              <span>{pointsOnThisDay.length} {pointsOnThisDay.length === 1 ? 'tópico' : 'tópicos'}</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </button>
                        )}
                      </div>
                    ) : (
                      /* Detailed Mode: Classic expanded cards view */
                      <div className="space-y-2 flex-1">
                        {/* Render Exams */}
                        {examsOnThisDay.map((ev) => (
                          <div
                            key={`${ev.type}-${ev.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onOpenExamDateModal) {
                                onOpenExamDateModal();
                              }
                            }}
                            className={`p-2 rounded-lg border-2 text-left cursor-pointer transition-all shadow-3xs hover:scale-[1.02] flex items-center gap-1.5 ${
                              ev.isActive
                                ? 'bg-rose-50 border-rose-300 hover:border-rose-400 text-rose-950 font-bold'
                                : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 text-zinc-500 font-medium'
                            }`}
                            title="Data Oficial da Prova do Concurso. Clique para alterar."
                          >
                            <span className="text-xs shrink-0">🏆</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-[8px] uppercase font-mono tracking-wider opacity-75">
                                {ev.isActive ? 'PROVA ATIVA' : 'OUTRA PROVA'}
                              </div>
                              <div className="text-[10px] leading-tight font-extrabold truncate text-rose-900">
                                {ev.title}
                              </div>
                              {ev.subTitle && (
                                <div className="text-[8px] font-normal opacity-80 truncate text-zinc-600">
                                  {ev.subTitle}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}

                        {pointsOnThisDay.map(p => {
                          const spineColor = materiasCores[p.materia] || '#8C1C2C';
                          const isDone = p.lido && p.qFeitas;
                          const isSelected = selectedPointIds.has(p.id);

                          const getPontoPartString = () => {
                            if (!p.datas || p.datas.length <= 1) return '';
                            const idx = p.datas.indexOf(dateStr);
                            if (idx !== -1) {
                              return `${idx + 1}/${p.datas.length}`;
                            }
                            return '';
                          };
                          const partStr = getPontoPartString();

                          const cardBgClass = isDone ? 'bg-zinc-50/90' : 'bg-white hover:bg-zinc-50/90';
                          const cardBorderClass = isDone ? 'border-zinc-200/80' : 'border-zinc-200 hover:border-zinc-300';
                          const cardHoverClass = '';

                          return (
                            <div
                              key={p.id}
                              draggable={!isBatchMode}
                              onDragStart={(e) => handleDragStart(e, p.id)}
                              onClick={() => {
                                if (isBatchMode) {
                                  toggleSelectPoint(p.id);
                                } else {
                                  onSelectPonto(p);
                                }
                              }}
                              className={`p-2.5 rounded-lg border text-left transition-all shadow-2xs relative ${
                                isBatchMode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                              } ${cardBgClass} ${cardBorderClass} ${cardHoverClass} ${
                                isSelected ? 'ring-2 ring-zinc-900 border-zinc-900 shadow-md scale-[1.01]' : ''
                              } ${isDone ? 'opacity-75' : ''}`}
                              title={isBatchMode ? "Clique para selecionar" : "Clique para detalhes ou arraste para reagendar"}
                            >
                              {/* Subject & Type header */}
                              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {isBatchMode && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleSelectPoint(p.id);
                                      }}
                                      className="p-0.5 rounded text-zinc-700 hover:text-black cursor-pointer shrink-0"
                                    >
                                      {isSelected ? (
                                        <CheckSquare className="w-3.5 h-3.5 text-zinc-900 fill-zinc-900 text-white" />
                                      ) : (
                                        <Square className="w-3.5 h-3.5 text-zinc-400" />
                                      )}
                                    </button>
                                  )}
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: spineColor }}
                                  />
                                  <span
                                    className="font-bold text-[11px] uppercase tracking-wide truncate"
                                    style={{ color: spineColor }}
                                  >
                                    {p.materia}
                                  </span>
                                </div>
                                {renderInteractiveTipoBadge(p)}
                              </div>

                              {/* Full Topic Title */}
                              <div className={`font-medium text-xs text-zinc-900 leading-snug flex items-center flex-wrap gap-1 ${
                                isDone ? 'line-through text-zinc-400' : ''
                              }`}>
                                <span>{p.titulo}</span>
                                {partStr && (
                                  <span className="inline-flex items-center text-[9px] font-sans font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-sm">
                                    {partStr}
                                  </span>
                                )}
                              </div>

                              {/* Quick Status toggles with icon-first compact styling */}
                              <div className="flex items-center justify-between gap-1.5 mt-2 pt-2 border-t border-zinc-100 text-[10px]">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onUpdatePonto) {
                                        onUpdatePonto(p.id, { lido: !p.lido });
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium text-[10px] transition-colors cursor-pointer ${
                                      p.lido
                                        ? 'bg-emerald-100 text-emerald-800 font-semibold'
                                        : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                                    }`}
                                    title="Marcar leitura como feita/pendente"
                                  >
                                    <span>{p.lido ? '✓' : '○'}</span>
                                    <span>Leitura</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onUpdatePonto) {
                                        onUpdatePonto(p.id, { qFeitas: !p.qFeitas });
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium text-[10px] transition-colors cursor-pointer ${
                                      p.qFeitas
                                        ? 'bg-blue-100 text-blue-800 font-semibold'
                                        : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                                    }`}
                                    title="Marcar questões como feitas/pendentes"
                                  >
                                    <span>{p.qFeitas ? '✓' : '○'}</span>
                                    <span>Questões</span>
                                  </button>
                                </div>

                                {(() => {
                                  const pct = calcularPercentualAcerto(p);
                                  const difAuto = calcularDificuldadeAutomatica(p);
                                  if (pct === null || !difAuto) return null;
                                  const info = getDificuldadeInfo(difAuto);
                                  return (
                                    <span 
                                      className={`inline-flex items-center gap-1 font-mono font-bold text-[10px] px-1.5 py-0.5 rounded border ${info.badgeClass}`}
                                      title={`Classificação: ${info.label} (${pct}%) — ${info.desc}`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full ${info.dotColor}`} />
                                      <span>{pct}%</span>
                                    </span>
                                  );
                                })()}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Daily footer status */}
                    {pointsOnThisDay.length > 0 ? (
                      <div className="text-[10px] font-mono text-zinc-400 pt-1.5 border-t border-zinc-100 flex items-center justify-between mt-1">
                        <span>{pointsOnThisDay.length} {pointsOnThisDay.length === 1 ? 'tópico' : 'tópicos'}</span>
                        {allDone && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold text-[10px]">
                            <Check className="w-3 h-3" /> Concluído
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-zinc-300 text-center py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        Clique no + para agendar
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-6 ${isFullWidth ? 'w-full' : ''}`}>
      {/* Calendar Top Control Sticky Bar */}
      <div className="sticky top-2 z-20 bg-white border border-zinc-200 rounded-xl p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {/* Left: View title & Mode selector */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="p-2 rounded-lg bg-zinc-900 text-white shadow-2xs">
            <CalIcon className="w-4 h-4" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-sans font-bold text-base sm:text-lg text-zinc-900 leading-tight">
                Visão de Calendário
              </h2>
              <span className="hidden sm:inline-block text-[11px] text-zinc-500 font-normal">
                (Arraste tópicos entre os dias para reagendar)
              </span>
            </div>
            
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {/* Display Mode Tabs: Mês Focado vs Fluxo Contínuo */}
              <div className="flex items-center gap-1 bg-zinc-100 p-0.5 rounded-lg border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setDisplayMode('single')}
                  className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    displayMode === 'single'
                      ? 'bg-white text-zinc-900 font-bold shadow-3xs'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  Mês a Mês
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('stream')}
                  className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    displayMode === 'stream'
                      ? 'bg-white text-zinc-900 font-bold shadow-3xs'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  Fluxo Contínuo
                </button>
              </div>

              {/* Density Mode: Agrupado por Tipo vs Expandido */}
              <div className="flex items-center gap-1 bg-zinc-100 p-0.5 rounded-lg border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setCalendarDensity('grouped')}
                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                    calendarDensity === 'grouped'
                      ? 'bg-white text-zinc-900 font-bold shadow-3xs'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                  title="Agrupar cards por tipo (Lei Seca, Jurisprudência e Doutrina) para manter o calendário limpo"
                >
                  <Layers className="w-3.5 h-3.5 text-amber-700" />
                  <span>Agrupado por Tipo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarDensity('detailed')}
                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                    calendarDensity === 'detailed'
                      ? 'bg-white text-zinc-900 font-bold shadow-3xs'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                  title="Exibir todos os cards detalhados diretamente nas células do calendário"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Expandido</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Navigation & Quick Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {displayMode === 'single' && (
            <div className="flex items-center bg-zinc-100 p-0.5 rounded-lg border border-zinc-200">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-white text-zinc-700 hover:text-zinc-900 rounded-md transition-colors"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Month Selector Dropdown */}
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-transparent text-xs font-semibold text-zinc-800 px-2 py-1 outline-hidden cursor-pointer"
              >
                {allAvailableMonths.map(ym => {
                  const [y, m] = ym.split('-');
                  const monthName = MESES_PT[parseInt(m, 10) - 1];
                  return (
                    <option key={ym} value={ym}>
                      {monthName} {y}
                    </option>
                  );
                })}
              </select>

              <button
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-white text-zinc-700 hover:text-zinc-900 rounded-md transition-colors"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            onClick={scrollToToday}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg transition-colors shadow-2xs cursor-pointer"
            title="Ir direto para a data de hoje"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Hoje</span>
          </button>

          {displayMode === 'stream' && (
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrependMonth}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200 transition-colors"
                title="Carregar mês anterior no topo"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span className="hidden md:inline">+ Mês anterior</span>
              </button>

              <button
                onClick={handleAppendMonth}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200 transition-colors"
                title="Carregar próximo mês abaixo"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span className="hidden md:inline">+ Próximo mês</span>
              </button>
            </div>
          )}

          <button
            onClick={() => setIsFullWidth(!isFullWidth)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 rounded-lg border border-zinc-200 transition-colors cursor-pointer"
            title={isFullWidth ? "Modo padrão" : "Expandir largura total"}
          >
            {isFullWidth ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullWidth ? 'Padrão' : 'Expandir'}</span>
          </button>
        </div>
      </div>


      {/* Batch Mode Active Banner */}
      {isBatchMode && (
        <div className="p-3 bg-zinc-900 text-white rounded-xl shadow-md flex items-center justify-between gap-3 flex-wrap animate-in fade-in duration-150">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-bold">Modo Alteração em Lote Ativo</span>
            <span className="text-xs text-zinc-400">
              (Clique nos cards para marcar/desmarcar)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {displayMode === 'single' && (
              <button
                type="button"
                onClick={() => selectAllPointsInMonth(selectedMonth)}
                className="text-xs px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                Selecionar mês atual
              </button>
            )}
            <button
              type="button"
              onClick={selectAllPoints}
              className="text-xs px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg transition-colors cursor-pointer"
            >
              Selecionar todos ({pontos.length})
            </button>
            {selectedPointIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPointIds(new Set())}
                className="text-xs px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors cursor-pointer"
              >
                Limpar seleção
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsBatchMode(false);
                setSelectedPointIds(new Set());
              }}
              className="text-xs px-2.5 py-1 bg-white text-zinc-900 font-bold hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
            >
              Concluir
            </button>
          </div>
        </div>
      )}

      {/* Render Single Month or Continuous Stream */}
      {displayMode === 'single' ? (
        renderMonthBlock(selectedMonth)
      ) : (
        <div className="space-y-8">
          {/* Button to load previous month at top */}
          <div className="text-center">
            <button
              onClick={handlePrependMonth}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-white hover:bg-zinc-50 rounded-full border border-zinc-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Carregar mês anterior ({formatMonthLabel(shiftMonth(visibleMonths[0] || currentYearMonth, -1))})</span>
            </button>
          </div>

          {visibleMonths.map(ym => renderMonthBlock(ym))}

          {/* Button to load more future months at bottom */}
          <div className="text-center pt-2 pb-6">
            <button
              onClick={handleAppendMonth}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-700 hover:text-zinc-900 bg-white hover:bg-zinc-50 rounded-xl border border-zinc-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
              <span>Carregar próximo mês ({formatMonthLabel(shiftMonth(visibleMonths[visibleMonths.length - 1] || currentYearMonth, 1))})</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Batch Action Dock */}
      {isBatchMode && selectedPointIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-zinc-900/95 backdrop-blur-md text-white px-4 py-3 rounded-2xl shadow-2xl border border-zinc-700/80 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5 duration-200 flex-wrap max-w-[95vw] justify-center">
          <div className="flex items-center gap-2 pr-3 border-r border-zinc-700">
            <span className="w-6 h-6 rounded-full bg-amber-400 text-zinc-900 text-xs font-bold flex items-center justify-center">
              {selectedPointIds.size}
            </span>
            <span className="text-xs font-semibold text-zinc-200">
              {selectedPointIds.size === 1 ? '1 selecionado' : `${selectedPointIds.size} selecionados`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-400 hidden sm:inline">Definir como:</span>

            <button
              type="button"
              onClick={() => handleBatchChangeType('doutrina')}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Converter selecionados para Doutrina"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>Doutrina</span>
            </button>

            <button
              type="button"
              onClick={() => handleBatchChangeType('lei_seca')}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Converter selecionados para Lei Seca"
            >
              <Scale className="w-3.5 h-3.5 text-[#71717A]" />
              <span>Lei Seca</span>
            </button>

            <button
              type="button"
              onClick={() => handleBatchChangeType('jurisprudencia')}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="Converter selecionados para Jurisprudência"
            >
              <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />
              <span>Jurisprudência</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-700">
            {onOpenBulkEditModal && (
              <button
                type="button"
                onClick={() => onOpenBulkEditModal(Array.from(selectedPointIds))}
                className="px-2.5 py-1 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                title="Abrir assistente completo de alteração em lote"
              >
                Opções...
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedPointIds(new Set())}
              className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Desmarcar todos"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Day Detail Modal for Focused Single Day View */}
      {selectedDayForModal && (
        <DayDetailModal
          isOpen={Boolean(selectedDayForModal)}
          onClose={() => setSelectedDayForModal(null)}
          dateStr={selectedDayForModal}
          onDateChange={(newDate) => setSelectedDayForModal(newDate)}
          pontos={pontos}
          materiasCores={materiasCores}
          onSelectPonto={onSelectPonto}
          onUpdatePonto={onUpdatePonto}
          onBatchUpdatePontos={onBatchUpdatePontos}
          onNovoPontoNaData={onNovoPontoNaData}
          onStartFocus={onStartFocus}
          initialCategoryFilter={initialCategoryForModal}
          examEvents={examEvents}
          onOpenExamDateModal={onOpenExamDateModal}
        />
      )}
    </div>
  );
};
