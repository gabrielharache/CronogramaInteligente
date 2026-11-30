import React, { useState, useEffect } from 'react';
import { PontoEstudo } from '../types';
import { StudyPointCard } from './StudyPointCard';
import { DetailDrawerTab } from './modals/DetailPontoModal';
import { getWeekStart, formatarSemanaLabel, hojeStr } from '../utils/helpers';
import { BookOpen, Plus, ChevronDown, ChevronRight, Calendar } from 'lucide-react';

interface WeeklyListViewProps {
  pontos: PontoEstudo[];
  allPontos: PontoEstudo[];
  materiasCores: Record<string, string>;
  onUpdatePonto: (id: string, updated: Partial<PontoEstudo>) => void;
  onDeletePonto: (id: string) => void;
  onEditPonto: (ponto: PontoEstudo) => void;
  onOpenDetail?: (ponto: PontoEstudo, tab?: DetailDrawerTab) => void;
  onDuplicatePonto: (ponto: PontoEstudo) => void;
  onSplitPonto?: (ponto: PontoEstudo) => void;
  onNovoPonto: () => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
}

export const WeeklyListView: React.FC<WeeklyListViewProps> = ({
  pontos,
  allPontos,
  materiasCores,
  onUpdatePonto,
  onDeletePonto,
  onEditPonto,
  onOpenDetail,
  onDuplicatePonto,
  onSplitPonto,
  onNovoPonto,
  onStartFocus
}) => {
  const hoje = hojeStr();
  const currentWeekStart = getWeekStart(hoje);

  const allWeekStarts: string[] = Array.from(
    new Set<string>(allPontos.filter((p) => Boolean(p.data)).map((p) => getWeekStart(p.data)))
  ).sort();

  const weekNumberMap: Record<string, number> = {};
  allWeekStarts.forEach((ws: string, idx: number) => {
    weekNumberMap[ws] = idx + 1;
  });

  const groupedByWeek: Record<string, Array<{ ponto: PontoEstudo; resolvedDate: string }>> = {};
  (pontos || []).forEach((p) => {
    const scheduleDates = p.datas && p.datas.length > 0 ? p.datas : [p.data];
    let hasDate = false;

    scheduleDates.forEach((dateStr) => {
      if (dateStr) {
        hasDate = true;
        const ws = getWeekStart(dateStr);
        if (!groupedByWeek[ws]) groupedByWeek[ws] = [];
        groupedByWeek[ws].push({ ponto: p, resolvedDate: dateStr });
      }
    });

    if (!hasDate && !p.lido && !p.qFeitas) {
      if (!groupedByWeek['sem-data']) groupedByWeek['sem-data'] = [];
      groupedByWeek['sem-data'].push({ ponto: p, resolvedDate: '' });
    }
  });

  Object.keys(groupedByWeek).forEach((ws) => {
    if (ws === 'sem-data') {
      groupedByWeek[ws].sort((a, b) => {
        const oA = typeof a.ponto.ordem === 'number' ? a.ponto.ordem : 999999;
        const oB = typeof b.ponto.ordem === 'number' ? b.ponto.ordem : 999999;
        return oA - oB;
      });
    } else {
      groupedByWeek[ws].sort((a, b) => {
        if (a.resolvedDate !== b.resolvedDate) {
          return a.resolvedDate.localeCompare(b.resolvedDate);
        }
        const oA = typeof a.ponto.ordem === 'number' ? a.ponto.ordem : 999999;
        const oB = typeof b.ponto.ordem === 'number' ? b.ponto.ordem : 999999;
        return oA - oB;
      });
    }
  });

  const sortedWeeks = Object.keys(groupedByWeek).sort();

  const [openWeeks, setOpenWeeks] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    sortedWeeks.forEach((ws, i) => {
      initial[ws] = i < 4 || ws === currentWeekStart;
    });
    return initial;
  });

  const toggleWeek = (ws: string) => {
    setOpenWeeks((prev) => ({
      ...prev,
      [ws]: !(prev[ws] ?? true)
    }));
  };

  const handleExpandAll = () => {
    const allOpen: Record<string, boolean> = {};
    sortedWeeks.forEach((ws) => {
      allOpen[ws] = true;
    });
    setOpenWeeks(allOpen);
  };

  const handleCollapseAll = () => {
    const allClosed: Record<string, boolean> = {};
    sortedWeeks.forEach((ws) => {
      allClosed[ws] = false;
    });
    setOpenWeeks(allClosed);
  };

  const handleScrollToCurrentWeek = () => {
    setOpenWeeks((prev) => ({
      ...prev,
      [currentWeekStart]: true
    }));
    setTimeout(() => {
      const el =
        document.querySelector('[data-current-week="true"]') ||
        document.getElementById('semana-atual');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };

  useEffect(() => {
    window.addEventListener('expand-all-weeks', handleExpandAll);
    window.addEventListener('collapse-all-weeks', handleCollapseAll);
    window.addEventListener('scroll-to-current-week', handleScrollToCurrentWeek);
    return () => {
      window.removeEventListener('expand-all-weeks', handleExpandAll);
      window.removeEventListener('collapse-all-weeks', handleCollapseAll);
      window.removeEventListener('scroll-to-current-week', handleScrollToCurrentWeek);
    };
  });

  if (pontos.length === 0) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center my-4">
        <div className="w-10 h-10 rounded-lg bg-zinc-100 text-zinc-600 flex items-center justify-center mx-auto mb-3">
          <BookOpen className="w-5 h-5" />
        </div>
        <h3 className="font-serif font-bold text-lg text-zinc-900 mb-1">
          Nenhum ponto de estudo encontrado
        </h3>
        <p className="text-xs sm:text-sm text-zinc-500 max-w-md mx-auto mb-4">
          Ajuste a busca e os filtros ou adicione novos tópicos para preencher o cronograma.
        </p>
        <button
          type="button"
          onClick={onNovoPonto}
          className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-black text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Criar novo ponto</span>
        </button>
      </div>
    );
  }

  const hasCurrentWeek = sortedWeeks.includes(currentWeekStart);

  return (
    <div className="space-y-4">
      {/* Contextual Weekly Controls Bar (replaces old SidebarProgresso "Navegar" box) */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-zinc-500">
        <span className="font-mono tabular-nums">
          {sortedWeeks.length} {sortedWeeks.length === 1 ? 'semana' : 'semanas'}
        </span>

        <div className="flex items-center gap-3">
          {hasCurrentWeek && (
            <>
              <button
                type="button"
                onClick={handleScrollToCurrentWeek}
                className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                <span>Semana atual</span>
              </button>
              <span className="text-zinc-300" aria-hidden="true">·</span>
            </>
          )}
          <button
            type="button"
            onClick={handleExpandAll}
            className="hover:text-zinc-900 transition-colors cursor-pointer"
          >
            Abrir tudo
          </button>
          <span className="text-zinc-300" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="hover:text-zinc-900 transition-colors cursor-pointer"
          >
            Fechar tudo
          </button>
        </div>
      </div>

      {sortedWeeks.map((weekStart) => {
        const weekItems = groupedByWeek[weekStart] || [];
        const isOpen = openWeeks[weekStart] ?? true;
        const weekNum = weekNumberMap[weekStart] || 1;
        const isCurrentWeek = weekStart === currentWeekStart;

        const totalInWeek = weekItems.length;
        const doneInWeek = weekItems.filter((item) => item.ponto.lido).length;
        const pctDone = totalInWeek > 0 ? Math.round((doneInWeek / totalInWeek) * 100) : 0;

        return (
          <div
            key={weekStart}
            id={isCurrentWeek ? 'semana-atual' : `semana-${weekNum}`}
            data-current-week={isCurrentWeek ? 'true' : undefined}
            data-week-num={weekNum}
            className={`bg-white border rounded-xl overflow-hidden transition-colors ${
              isCurrentWeek ? 'border-zinc-400' : 'border-zinc-200'
            }`}
          >
            {/* Week Accordion Header */}
            <div
              onClick={() => toggleWeek(weekStart)}
              className="px-4 py-3 bg-zinc-50/70 hover:bg-zinc-100/70 cursor-pointer flex items-center justify-between gap-3 select-none transition-colors border-b border-zinc-200/70"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-zinc-500">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-zinc-600" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-zinc-600" />
                  )}
                </span>

                <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 min-w-0">
                  <h3 className="font-serif font-bold text-zinc-900 text-[15px] sm:text-base tracking-tight">
                    {weekStart === 'sem-data' ? 'Sem data definida' : `Semana ${weekNum}`}
                  </h3>

                  {weekStart !== 'sem-data' && (
                    <span className="text-xs text-zinc-500 font-mono tabular-nums">
                      {formatarSemanaLabel(weekStart)}
                    </span>
                  )}

                  {isCurrentWeek && (
                    <span className="text-xs font-semibold text-[#8C1C2C]">
                      · Semana atual
                    </span>
                  )}
                </div>
              </div>

              {/* Progress on Right */}
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono font-semibold text-zinc-600 tabular-nums">
                  {doneInWeek}/{totalInWeek}
                </span>

                <div className="w-16 sm:w-20 bg-zinc-200 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#15803d] h-full rounded-full transition-all duration-300"
                    style={{ width: `${pctDone}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Accordion Content */}
            {isOpen && (
              <div>
                {weekItems.map((item, idx) => (
                  <StudyPointCard
                    key={`${item.ponto.id}-${item.resolvedDate}-${idx}`}
                    ponto={item.ponto}
                    overrideDate={item.resolvedDate}
                    materiaCor={materiasCores[item.ponto.materia] || '#8C1C2C'}
                    onUpdate={(updated) => onUpdatePonto(item.ponto.id, updated)}
                    onDelete={() => onDeletePonto(item.ponto.id)}
                    onEdit={() => onEditPonto(item.ponto)}
                    onOpenDetail={
                      onOpenDetail ? (tab) => onOpenDetail(item.ponto, tab) : undefined
                    }
                    onDuplicate={() => onDuplicatePonto(item.ponto)}
                    onSplit={onSplitPonto ? () => onSplitPonto(item.ponto) : undefined}
                    onStartFocus={onStartFocus ? () => onStartFocus(item.ponto) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
