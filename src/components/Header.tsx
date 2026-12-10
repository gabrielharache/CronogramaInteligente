import React, { useState, useMemo } from 'react';
import { AppState, TabMode, PontoEstudo } from '../types';
import {
  Palette,
  Check,
  CloudCheck,
  Save,
  RotateCcw,
  Loader2,
  Menu,
  Play,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CloudOff
} from 'lucide-react';
import { hojeStr } from '../utils/helpers';

interface HeaderProps {
  state: AppState;
  activeTab: TabMode;
  theme?: 'light' | 'dark' | 'sepia';
  onThemeChange?: (theme: 'light' | 'dark' | 'sepia') => void;
  materias?: string[];
  selectedMateria?: string;
  onSelectMateria?: (materia: string) => void;
  onUpdatePonto?: (id: string, updated: Partial<PontoEstudo>) => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
  onOpenDetail?: (ponto: PontoEstudo) => void;
  isSaving?: boolean;
  hasUnsavedChanges?: boolean;
  lastSavedAt?: Date | null;
  autoSaveCountdown?: number | null;
  saveError?: string | null;
  onRetrySave?: () => void;
  onManualSave?: () => void;
  onDiscardChanges?: () => void;
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  state,
  activeTab,
  theme = 'light',
  onThemeChange,
  materias = [],
  selectedMateria = 'todas',
  onSelectMateria,
  onUpdatePonto,
  onStartFocus,
  onOpenDetail,
  isSaving = false,
  hasUnsavedChanges = false,
  lastSavedAt = null,
  autoSaveCountdown = null,
  saveError = null,
  onRetrySave,
  onManualSave,
  onDiscardChanges,
  onOpenMobileMenu
}) => {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [todayIdx, setTodayIdx] = useState(0);
  const [showSubjectProgress, setShowSubjectProgress] = useState(false);

  const activeCronogramaPoints = useMemo(() => {
    return state.activeCronogramaId === 'all'
      ? state.pontos
      : state.pontos.filter((p) => p.cronogramaId === state.activeCronogramaId);
  }, [state.pontos, state.activeCronogramaId]);

  const cronogramas = state.cronogramas || [];
  const activeCronogramaObj =
    cronogramas.find((c) => c.id === state.activeCronogramaId) || cronogramas[0];

  const hoje = hojeStr();

  // Build ordered list of topics for Today (scheduled today first, then overdue pending)
  const todayTopics = useMemo(() => {
    const isForToday = (p: PontoEstudo) =>
      p.data === hoje || (Array.isArray(p.datas) && p.datas.includes(hoje));

    const scheduledToday = activeCronogramaPoints.filter(isForToday);
    const pendingToday = scheduledToday.filter((p) => !p.lido);
    if (pendingToday.length > 0) return pendingToday;
    if (scheduledToday.length > 0) return scheduledToday;

    const overduePending = activeCronogramaPoints.filter(
      (p) => !p.lido && Boolean(p.data) && p.data < hoje
    );
    return overduePending;
  }, [activeCronogramaPoints, hoje]);

  const safeIdx = todayTopics.length > 0 ? Math.min(todayIdx, todayTopics.length - 1) : 0;
  const hojePonto = todayTopics[safeIdx] || null;
  const isOverdueMode = Boolean(
    hojePonto &&
      hojePonto.data !== hoje &&
      !(Array.isArray(hojePonto.datas) && hojePonto.datas.includes(hoje))
  );

  // Overall progress metrics (replaces the old redundant SidebarProgresso column!)
  const totalPontos = activeCronogramaPoints.length;
  const concluidosPontos = activeCronogramaPoints.filter((p) => p.lido).length;
  const percentualGeral =
    totalPontos > 0 ? Math.round((concluidosPontos / totalPontos) * 100) : 0;

  // Per-subject breakdown for the collapsible tray
  const subjectStats = useMemo(() => {
    return materias
      .map((materia) => {
        const pts = activeCronogramaPoints.filter((p) => p.materia === materia);
        const done = pts.filter((p) => p.lido).length;
        return {
          materia,
          total: pts.length,
          done,
          pct: pts.length > 0 ? Math.round((done / pts.length) * 100) : 0,
          color: state.materiasCores[materia] || '#8C1C2C'
        };
      })
      .filter((s) => s.total > 0);
  }, [materias, activeCronogramaPoints, state.materiasCores]);

  const formattedTodayDate = useMemo(() => {
    const parts = hoje.split('-');
    const year = parseInt(parts[0], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const monthNames = [
      'jan',
      'fev',
      'mar',
      'abr',
      'mai',
      'jun',
      'jul',
      'ago',
      'set',
      'out',
      'nov',
      'dez'
    ];
    const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const d = new Date(year, monthIdx, day, 12, 0, 0);
    return `${weekDays[d.getDay()]}, ${day} ${monthNames[monthIdx]}`;
  }, [hoje]);

  const sectionTitle: Record<TabMode, string> = {
    hoje: 'Hoje',
    pontos: 'Cronograma',
    organizacao_semanal: 'Grade Semanal',
    foco: 'Modo Foco',
    revisao: 'Revisões',
    caderno_erros: 'Caderno de Erros',
    simulados: 'Simulados',
    editais: 'Editais',
    desempenho: 'Desempenho'
  };

  const hojeCor = hojePonto ? state.materiasCores[hojePonto.materia] || '#2E6E8E' : '#2E6E8E';

  return (
    <header className="bg-[#f7f7f5]">
      {/* Clean Single-Row Top Bar */}
      <div className="border-b border-zinc-200/80 px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
        {/* Left: Mobile Menu + Breadcrumb Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="p-1.5 -ml-1.5 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 md:hidden transition-colors cursor-pointer shrink-0"
              aria-label="Abrir menu lateral"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm sm:text-[15px] font-semibold text-zinc-900 tracking-tight whitespace-nowrap shrink-0">
              {sectionTitle[activeTab]}
            </h1>
            <span className="text-zinc-300 hidden sm:inline" aria-hidden="true">/</span>
            <span className="text-xs text-zinc-500 truncate hidden sm:inline max-w-[240px]">
              {state.activeCronogramaId === 'all'
                ? 'Todos os Cronogramas'
                : activeCronogramaObj?.nome || 'Cronograma Principal'}
            </span>
          </div>
        </div>

        {/* Right: Cloud Sync + Theme Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Cloud Sync Status */}
          {isSaving ? (
            <div className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-zinc-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-500" />
              <span className="hidden sm:inline">Salvando...</span>
            </div>
          ) : saveError ? (
            <div
              className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-lg"
              title={`Não foi possível sincronizar com a nuvem (${saveError}). Suas edições estão guardadas neste aparelho e uma nova tentativa é feita automaticamente.`}
            >
              <CloudOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="hidden sm:inline text-[11px] font-semibold text-rose-800 px-0.5 whitespace-nowrap">
                Falha ao sincronizar
              </span>
              {onRetrySave && (
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 px-2 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap"
                  title="Tentar salvar agora"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Tentar agora</span>
                </button>
              )}
            </div>
          ) : hasUnsavedChanges ? (
            <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-lg">
              <span
                className="text-[11px] font-mono text-amber-800 px-1 tabular-nums"
                title="Salvamento automático em andamento"
              >
                {autoSaveCountdown !== null ? `${autoSaveCountdown}s` : 'Pendente'}
              </span>
              {onManualSave && (
                <button
                  type="button"
                  onClick={onManualSave}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-zinc-900 hover:bg-black px-2 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap"
                  title="Salvar agora (Ctrl+S)"
                >
                  <Save className="w-3 h-3" />
                  <span>Salvar</span>
                </button>
              )}
              {onDiscardChanges && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDiscard) {
                      onDiscardChanges();
                      setConfirmDiscard(false);
                    } else {
                      setConfirmDiscard(true);
                      setTimeout(() => setConfirmDiscard(false), 4000);
                    }
                  }}
                  className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                    confirmDiscard
                      ? 'bg-rose-600 text-white font-semibold'
                      : 'text-zinc-600 hover:text-rose-700'
                  }`}
                  title="Desfazer alterações não salvas"
                >
                  <RotateCcw className="w-3 h-3" />
                  {confirmDiscard && <span>Confirmar?</span>}
                </button>
              )}
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 px-2 py-1"
              title={
                lastSavedAt
                  ? `Salvo às ${lastSavedAt.toLocaleTimeString('pt-BR')}`
                  : 'Sincronizado'
              }
            >
              <CloudCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline font-mono text-[11px] tabular-nums">
                {lastSavedAt
                  ? lastSavedAt.toLocaleTimeString('pt-BR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  : 'Salvo'}
              </span>
            </div>
          )}

          {/* Theme Switcher */}
          {onThemeChange && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsThemeMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 hover:border-zinc-300 transition-colors cursor-pointer"
                title="Alterar tema"
                aria-label="Alterar tema"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {theme === 'light' ? 'Claro' : theme === 'dark' ? 'Escuro' : 'Sépia'}
                </span>
              </button>

              {isThemeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsThemeMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-1.5 w-36 bg-white border border-zinc-200 rounded-lg p-1 shadow-lg z-50 text-xs">
                    {(
                      [
                        { id: 'light', label: 'Claro' },
                        { id: 'dark', label: 'Escuro' },
                        { id: 'sepia', label: 'Sépia' }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onThemeChange(opt.id);
                          setIsThemeMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md flex items-center justify-between cursor-pointer transition-colors ${
                          theme === opt.id
                            ? 'bg-zinc-100 text-zinc-900 font-semibold'
                            : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {theme === opt.id && <Check className="w-3.5 h-3.5 text-zinc-700" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Unified Compact Strip: Para Hoje + Progresso Geral (only on Cronograma tab) */}
      {activeTab === 'pontos' && (
        <div
          className={`w-full px-4 sm:px-6 lg:px-8 pt-5 pb-1 ${
            state.ui.view === 'calendario' ? 'max-w-none' : 'max-w-6xl mx-auto'
          }`}
        >
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80">
              {/* Left 8 cols: Meta de Hoje */}
              <div className="lg:col-span-8 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {hojePonto ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500">
                        <span className="font-semibold text-zinc-800">
                          {isOverdueMode ? 'Pendência atrasada' : 'Meta de hoje'}
                        </span>
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        <span>{formattedTodayDate}</span>
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: hojeCor }}
                          />
                          <span className="truncate max-w-[180px]">{hojePonto.materia}</span>
                        </span>

                        {todayTopics.length > 1 && (
                          <div className="inline-flex items-center gap-1 ml-1 pl-2 border-l border-zinc-200">
                            <button
                              type="button"
                              onClick={() =>
                                setTodayIdx(
                                  (prev) => (prev - 1 + todayTopics.length) % todayTopics.length
                                )
                              }
                              className="p-0.5 rounded hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                              aria-label="Tópico anterior de hoje"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono text-[11px] tabular-nums text-zinc-600">
                              {safeIdx + 1}/{todayTopics.length}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setTodayIdx((prev) => (prev + 1) % todayTopics.length)
                              }
                              className="p-0.5 rounded hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                              aria-label="Próximo tópico de hoje"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenDetail?.(hojePonto)}
                        className="mt-1.5 text-left group cursor-pointer block max-w-full"
                      >
                        <h2 className="font-serif text-base sm:text-lg font-bold text-zinc-900 leading-snug tracking-tight group-hover:underline truncate">
                          {hojePonto.titulo}
                        </h2>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onStartFocus && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(hojePonto)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                          <span>Iniciar Foco</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePonto?.(hojePonto.id, { lido: !hojePonto.lido })
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          hojePonto.lido
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                            : 'bg-zinc-900 hover:bg-black text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{hojePonto.lido ? 'Estudado' : 'Concluir'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                      <span className="font-semibold text-zinc-800">Metas do dia concluídas</span>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span>{formattedTodayDate}</span>
                    </div>
                    <p className="font-serif text-sm text-zinc-500 mt-1">
                      Você concluiu todos os tópicos agendados para hoje.
                    </p>
                  </div>
                )}
              </div>

              {/* Right 4 cols: Progresso Geral + Toggle Por Matéria */}
              <div className="lg:col-span-4 p-4 sm:p-5 flex flex-col justify-center gap-2.5 bg-zinc-50/40">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xl font-bold text-zinc-900 tabular-nums">
                      {percentualGeral}%
                    </span>
                    <span className="text-xs text-zinc-500 font-mono tabular-nums">
                      {concluidosPontos}/{totalPontos} tópicos
                    </span>
                  </div>

                  {subjectStats.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowSubjectProgress((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Por matéria</span>
                      {showSubjectProgress ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                <div className="w-full h-1.5 bg-zinc-200/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#15803d] rounded-full transition-all duration-500"
                    style={{ width: `${percentualGeral}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Expandable Subject Progress Grid (replaces old left SidebarProgresso list) */}
            {showSubjectProgress && subjectStats.length > 0 && (
              <div className="border-t border-zinc-200/80 px-4 sm:px-5 py-3.5 bg-zinc-50/50">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-zinc-700">
                    Clique em uma matéria para filtrar
                  </span>
                  {selectedMateria !== 'todas' && onSelectMateria && (
                    <button
                      type="button"
                      onClick={() => onSelectMateria('todas')}
                      className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 hover:underline cursor-pointer"
                    >
                      Limpar filtro de matéria
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {subjectStats.map((s) => {
                    const isSelected = selectedMateria === s.materia;
                    return (
                      <button
                        key={s.materia}
                        type="button"
                        onClick={() =>
                          onSelectMateria?.(isSelected ? 'todas' : s.materia)
                        }
                        className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white border-zinc-200/90 hover:border-zinc-300 text-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 min-w-0 font-medium">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: s.color }}
                            />
                            <span className="truncate">{s.materia}</span>
                          </span>
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              isSelected ? 'text-zinc-300' : 'text-zinc-500'
                            }`}
                          >
                            {s.done}/{s.total}
                          </span>
                        </div>
                        <div
                          className={`w-full h-1 rounded-full overflow-hidden mt-1.5 ${
                            isSelected ? 'bg-zinc-700' : 'bg-zinc-100'
                          }`}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${s.pct}%`, backgroundColor: s.color }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
