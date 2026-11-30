import React, { useState } from 'react';
import { AppState, TabMode } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { calcularDificuldadeAutomatica, calcularPercentualAcerto, hojeStr } from '../utils/helpers';
import {
  BookOpen,
  Clock,
  CalendarDays,
  FileText,
  BarChart3,
  Share2,
  RotateCcw,
  LogOut,
  ChevronRight,
  ChevronDown,
  Calendar,
  PanelLeftClose,
  PanelLeft,
  X,
  Check,
  Flame,
  MoreVertical,
  CalendarRange,
  Palette,
  Layers,
  Upload,
  Download,
  BookX,
  Sun,
  ListChecks
} from 'lucide-react';

interface SidebarNavProps {
  state?: AppState;
  activeTab: TabMode;
  onTabChange: (tab: TabMode) => void;
  onOpenCronogramaManager: () => void;
  onOpenExamDateModal?: () => void;
  onOpenReorganize?: () => void;
  onOpenSubjectManager?: () => void;
  onOpenBulkEditModal?: () => void;
  onOpenImport?: () => void;
  onOpenExport?: () => void;
  onResetToInitial?: () => void;
  isOpenMobile?: boolean;
  isMobileOpen?: boolean;
  onCloseMobile: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isTimerRunning?: boolean;
  timerSecondsElapsed?: number;
  activeTimerMateria?: string;
  editaisCount?: number;
  pontosCount?: number;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  state,
  activeTab,
  onTabChange,
  onOpenCronogramaManager,
  onOpenExamDateModal = () => {},
  onOpenReorganize,
  onOpenSubjectManager,
  onOpenBulkEditModal,
  onOpenImport,
  onOpenExport,
  onResetToInitial,
  isOpenMobile,
  isMobileOpen,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse = () => {},
  isTimerRunning = false,
  timerSecondsElapsed = 0,
  activeTimerMateria = '',
  editaisCount,
  pontosCount
}) => {
  const { user, signOut, isGuest } = useAuth();
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isToolsExpanded, setIsToolsExpanded] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const cronogramas = state?.cronogramas || [];
  const activeCronogramaId = state?.activeCronogramaId || 'all';
  const activeCronogramaObj = cronogramas.find((c) => c.id === activeCronogramaId) || cronogramas[0];
  const editais = state?.editais || [];
  const pontos = state?.pontos || [];
  const sessoesEstudo = state?.sessoesEstudo || [];
  const gradeSemanal = state?.gradeSemanal || [];

  const effectiveMobileOpen = isOpenMobile ?? isMobileOpen ?? false;
  const userInitials = (user?.user_metadata?.name || user?.email || (isGuest ? 'CV' : 'EU'))
    .slice(0, 2)
    .toUpperCase();

  const handleShareClick = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const handleResetClick = () => {
    if (!onResetToInitial) return;
    if (confirmReset) {
      onResetToInitial();
      setConfirmReset(false);
      setIsAccountMenuOpen(false);
    } else {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
    }
  };

  // Exam countdown
  const hoje = hojeStr();
  const getExamDateInfo = () => {
    if (activeCronogramaObj?.dataProva) {
      return { dateStr: activeCronogramaObj.dataProva, source: activeCronogramaObj.nome };
    }
    if (activeCronogramaObj?.editalId) {
      const linked = editais.find((e) => e.id === activeCronogramaObj.editalId);
      if (linked?.dataProva) return { dateStr: linked.dataProva, source: linked.nome };
    }
    const upcoming = editais.find((e) => e.dataProva && e.dataProva >= hoje) || editais[0];
    if (upcoming?.dataProva) return { dateStr: upcoming.dataProva, source: upcoming.nome };
    return { dateStr: '2026-11-29', source: 'Concurso' };
  };

  const examTarget = getExamDateInfo();
  const examDate = new Date(examTarget.dateStr);
  const currDate = new Date(hoje);
  const diffDays = Math.ceil((examDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24));
  const examInfo = {
    days: diffDays,
    labelDate:
      examTarget.dateStr.length >= 10
        ? `${examTarget.dateStr.slice(8, 10)}/${examTarget.dateStr.slice(5, 7)}`
        : examTarget.dateStr,
    source: examTarget.source
  };

  const formatTimerClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const totalStudySeconds = sessoesEstudo.reduce((acc, s) => acc + s.duracaoSegundos, 0);
  const totalStudyHoursFormatted = (totalStudySeconds / 3600).toFixed(1);
  const totalWeeklyHours = gradeSemanal.reduce(
    (acc, b) => acc + Math.max(0, b.horaFim - b.horaInicio),
    0
  );

  const activePoints =
    activeCronogramaId === 'all'
      ? pontos
      : pontos.filter((p) => p.cronogramaId === activeCronogramaId);
  const effectivePontosCount = pontosCount ?? activePoints.length;
  const lidosCount = activePoints.filter((p) => p.lido).length;
  const effectiveEditaisCount = editaisCount ?? editais.length;

  const spacedPendingToday = activePoints.reduce((acc, p) => {
    const pendentes = (p.revisoesEspacadas || []).filter(
      (r) => !r.concluida && r.dataPrevista && r.dataPrevista <= hoje
    ).length;
    return acc + pendentes;
  }, 0);

  const radarCriticalCount = activePoints.filter((p) => {
    if (!p.lido) return false;
    const difAuto = calcularDificuldadeAutomatica(p);
    const pct = calcularPercentualAcerto(p);
    return difAuto === 'dificil' || (difAuto === 'medio' && pct !== null);
  }).length;

  const revisionCount = spacedPendingToday > 0 ? spacedPendingToday : radarCriticalCount;

  const cadernoErros = state?.cadernoErros || [];
  const activeErrorsCount = cadernoErros.filter(
    (e) =>
      !e.superado &&
      (activeCronogramaId === 'all' || !e.cronogramaId || e.cronogramaId === activeCronogramaId)
  ).length;

  const simuladosList = (state?.simulados || []).filter(
    (s) => activeCronogramaId === 'all' || !s.cronogramaId || s.cronogramaId === activeCronogramaId
  );

  const todayPendingCount =
    activePoints.filter(
      (p) => !p.lido && (p.data === hoje || (Array.isArray(p.datas) && p.datas.includes(hoje)))
    ).length + spacedPendingToday;

  const navItems: Array<{
    id: TabMode;
    label: string;
    icon: React.FC<{ className?: string }>;
    meta?: string;
    isLive?: boolean;
  }> = [
    {
      id: 'hoje',
      label: 'Hoje',
      icon: Sun,
      meta: todayPendingCount > 0 ? String(todayPendingCount) : undefined
    },
    {
      id: 'pontos',
      label: 'Cronograma',
      icon: BookOpen,
      meta: effectivePontosCount ? `${lidosCount}/${effectivePontosCount}` : undefined
    },
    {
      id: 'organizacao_semanal',
      label: 'Grade Semanal',
      icon: CalendarDays,
      meta: totalWeeklyHours > 0 ? `${totalWeeklyHours}h` : undefined
    },
    {
      id: 'foco',
      label: 'Modo Foco',
      icon: Clock,
      meta: isTimerRunning ? formatTimerClock(timerSecondsElapsed) : undefined,
      isLive: isTimerRunning
    },
    {
      id: 'revisao',
      label: 'Revisões',
      icon: Flame,
      meta: revisionCount > 0 ? String(revisionCount) : undefined
    },
    {
      id: 'caderno_erros',
      label: 'Caderno de Erros',
      icon: BookX,
      meta: activeErrorsCount > 0 ? String(activeErrorsCount) : undefined
    },
    {
      id: 'simulados',
      label: 'Simulados',
      icon: ListChecks,
      meta: simuladosList.length > 0 ? String(simuladosList.length) : undefined
    },
    {
      id: 'editais',
      label: 'Editais',
      icon: FileText,
      meta: effectiveEditaisCount > 0 ? String(effectiveEditaisCount) : undefined
    },
    {
      id: 'desempenho',
      label: 'Desempenho',
      icon: BarChart3,
      meta: totalStudySeconds > 0 ? `${totalStudyHoursFormatted}h` : undefined
    }
  ];

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-white text-zinc-900 border-r border-zinc-200 select-none overflow-y-auto overflow-x-hidden">
      {/* Top Section */}
      <div>
        {/* Brand & Single Collapse Toggle */}
        <div
          className={`px-3.5 py-3.5 border-b border-zinc-100 flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between'
          } gap-2`}
        >
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <span className="font-serif font-bold text-[15px] tracking-tight text-zinc-900 truncate whitespace-nowrap">
                  Estante de Estudos
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="hidden md:flex p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                  title="Recolher barra lateral"
                  aria-label="Recolher barra lateral"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 md:hidden cursor-pointer"
                  aria-label="Fechar menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0 hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Expandir barra lateral"
              aria-label="Expandir barra lateral"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Active Schedule Switcher (Single source of truth) */}
        <div className="p-2.5 border-b border-zinc-100">
          <button
            type="button"
            onClick={() => {
              onOpenCronogramaManager();
              onCloseMobile();
            }}
            className={`w-full flex items-center gap-2.5 text-left rounded-lg transition-colors group cursor-pointer ${
              isCollapsed
                ? 'justify-center p-2 hover:bg-zinc-100'
                : 'px-2.5 py-2 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80'
            }`}
            title={`Cronograma: ${
              activeCronogramaId === 'all'
                ? 'Todos os Cronogramas'
                : activeCronogramaObj?.nome || 'Principal'
            } (Clique para trocar ou gerenciar)`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeCronogramaObj?.cor || '#8C1C2C' }}
            />
            {!isCollapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] text-zinc-400 leading-none mb-0.5">
                    Cronograma
                  </div>
                  <div className="text-xs font-semibold text-zinc-900 truncate">
                    {activeCronogramaId === 'all'
                      ? 'Todos os Cronogramas'
                      : activeCronogramaObj?.nome || 'Cronograma Principal'}
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-700 shrink-0" />
              </>
            )}
          </button>
        </div>

        {/* Active Focus Live Notification */}
        {isTimerRunning && activeTab !== 'foco' && (
          <div className="px-2.5 pt-2.5">
            <button
              type="button"
              onClick={() => {
                onTabChange('foco');
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100/80 transition-colors text-left cursor-pointer ${
                isCollapsed ? 'justify-center' : ''
              }`}
              title={`Foco ativo: ${formatTimerClock(timerSecondsElapsed)}`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Em foco</span>
                    <span className="font-mono tabular-nums">
                      {formatTimerClock(timerSecondsElapsed)}
                    </span>
                  </div>
                  {activeTimerMateria && (
                    <div className="text-[11px] text-amber-700 truncate">{activeTimerMateria}</div>
                  )}
                </div>
              )}
            </button>
          </div>
        )}

        {/* Primary Navigation Links (Clean, Single-line, Zero Subtitles) */}
        <nav aria-label="Navegação principal" className="p-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer group ${
                  isActive
                    ? 'bg-zinc-900 text-white font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 font-medium'
                } ${isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2'}`}
                title={isCollapsed ? item.label : undefined}
              >
                <span className="relative shrink-0">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-700'
                    }`}
                  />
                  {item.isLive && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
                  )}
                </span>

                {!isCollapsed && (
                  <>
                    <span className="flex-1 truncate whitespace-nowrap">{item.label}</span>
                    {item.meta && (
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-zinc-300' : 'text-zinc-400'
                        }`}
                      >
                        {item.meta}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Ferramentas e Ações Section */}
        {(() => {
          const toolItems: Array<{
            id: string;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            onClick: () => void;
            isSuccess?: boolean;
          }> = [
            ...(onOpenReorganize
              ? [
                  {
                    id: 'reorganizar',
                    label: 'Reorganizar datas',
                    icon: CalendarRange,
                    onClick: () => {
                      onOpenReorganize();
                      onCloseMobile();
                    }
                  }
                ]
              : []),
            ...(onOpenSubjectManager
              ? [
                  {
                    id: 'materias',
                    label: 'Matérias e cores',
                    icon: Palette,
                    onClick: () => {
                      onOpenSubjectManager();
                      onCloseMobile();
                    }
                  }
                ]
              : []),
            ...(onOpenBulkEditModal
              ? [
                  {
                    id: 'lote',
                    label: 'Editar em lote',
                    icon: Layers,
                    onClick: () => {
                      onOpenBulkEditModal();
                      onCloseMobile();
                    }
                  }
                ]
              : []),
            ...(onOpenImport
              ? [
                  {
                    id: 'importar',
                    label: 'Importar dados',
                    icon: Upload,
                    onClick: () => {
                      onOpenImport();
                      onCloseMobile();
                    }
                  }
                ]
              : []),
            ...(onOpenExport
              ? [
                  {
                    id: 'exportar',
                    label: 'Exportar dados',
                    icon: Download,
                    onClick: () => {
                      onOpenExport();
                      onCloseMobile();
                    }
                  }
                ]
              : []),
            {
              id: 'compartilhar',
              label: copiedShare ? 'Link copiado' : 'Compartilhar link',
              icon: copiedShare ? Check : Share2,
              onClick: handleShareClick,
              isSuccess: copiedShare
            }
          ];

          return (
            <div className="px-2.5 pt-2.5 pb-2 border-t border-zinc-100">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => setIsToolsExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-1 mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer"
                  aria-expanded={isToolsExpanded}
                >
                  <span className="truncate whitespace-nowrap">Ferramentas e ações</span>
                  {isToolsExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              )}

              {(isCollapsed || isToolsExpanded) && (
                <div className="space-y-0.5">
                  {toolItems.map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={tool.onClick}
                        className={`w-full flex items-center gap-2.5 rounded-lg text-left text-[12.5px] font-medium transition-colors cursor-pointer group ${
                          tool.isSuccess
                            ? 'text-emerald-700 bg-emerald-50/70'
                            : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                        } ${isCollapsed ? 'justify-center p-2' : 'px-3 py-1.5'}`}
                        title={tool.label}
                      >
                        <ToolIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            tool.isSuccess
                              ? 'text-emerald-600'
                              : 'text-zinc-400 group-hover:text-zinc-700'
                          }`}
                        />
                        {!isCollapsed && (
                          <span className="flex-1 truncate whitespace-nowrap">{tool.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Bottom Area: Exam Countdown & Account Menu */}
      <div className="p-2.5 border-t border-zinc-100 space-y-2 bg-zinc-50/50">
        {/* Countdown to Exam */}
        {!isCollapsed ? (
          <button
            type="button"
            onClick={() => {
              onOpenExamDateModal();
              onCloseMobile();
            }}
            className="w-full p-2.5 rounded-lg bg-white border border-zinc-200/90 hover:border-zinc-300 transition-colors cursor-pointer text-left"
            title="Clique para ajustar a data da prova"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5 truncate">
                <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate">{examInfo.source}</span>
              </span>
              <span className="font-mono text-zinc-600 tabular-nums shrink-0">
                {examInfo.labelDate}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1.5">
              <span className="text-xs text-zinc-500">Prova em</span>
              <span className="font-mono font-bold text-sm text-zinc-900 tabular-nums">
                {examInfo.days < 0
                  ? `${Math.abs(examInfo.days)}d atrás`
                  : examInfo.days === 0
                    ? 'Hoje'
                    : `${examInfo.days} dias`}
              </span>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenExamDateModal}
            className="w-full flex flex-col items-center justify-center p-2 rounded-lg hover:bg-zinc-100 text-zinc-700 cursor-pointer"
            title={`Prova: ${examInfo.days}d (${examInfo.labelDate}) — ${examInfo.source}`}
          >
            <Calendar className="w-4 h-4 text-zinc-500" />
            <span className="font-mono text-[10px] font-bold mt-0.5 tabular-nums">
              {examInfo.days}d
            </span>
          </button>
        )}

        {/* User Profile + Account Actions Menu (Compartilhar, Resetar Dados, Sair) */}
        <div className="relative">
          {!isCollapsed ? (
            <div className="p-2 rounded-lg bg-white border border-zinc-200/90 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-zinc-100 text-zinc-700 font-semibold text-xs flex items-center justify-center border border-zinc-200 shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 truncate">
                    {user?.user_metadata?.name ||
                      (user?.email ? user.email.split('@')[0] : 'Convidado')}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {user?.email || 'Sessão local'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsAccountMenuOpen((prev) => !prev);
                  setConfirmReset(false);
                }}
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
                title="Opções da conta"
                aria-label="Opções da conta"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsAccountMenuOpen((prev) => !prev);
                setConfirmReset(false);
              }}
              className="w-full flex items-center justify-center py-1 cursor-pointer"
              title={user?.email || 'Opções da conta'}
            >
              <span className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-700 font-semibold text-xs flex items-center justify-center border border-zinc-200 hover:border-zinc-400 transition-colors">
                {userInitials}
              </span>
            </button>
          )}

          {isAccountMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsAccountMenuOpen(false)}
              />
              <div className="absolute bottom-full left-0 right-0 mb-1.5 min-w-[200px] bg-white border border-zinc-200 rounded-lg shadow-xl py-1 z-50 text-xs">
                {onResetToInitial && (
                  <>
                    <button
                      type="button"
                      onClick={handleResetClick}
                      className={`w-full px-3 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors ${
                        confirmReset
                          ? 'bg-rose-600 text-white font-semibold'
                          : 'text-zinc-600 hover:bg-rose-50 hover:text-rose-700'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{confirmReset ? 'Confirmar reset?' : 'Resetar dados'}</span>
                    </button>
                    <div className="my-1 border-t border-zinc-100" />
                  </>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    setIsAccountMenuOpen(false);
                    await signOut();
                  }}
                  className="w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{user ? 'Sair da conta' : 'Sair do modo convidado'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-all duration-200 z-20 ${
          isCollapsed ? 'w-[64px]' : 'w-[236px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {effectiveMobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden backdrop-blur-[1px] animate-in fade-in"
          onClick={onCloseMobile}
        />
      )}

      {/* Mobile Drawer Sidebar */}
      <div
        className={`fixed top-0 bottom-0 left-0 w-[264px] bg-white z-50 md:hidden shadow-2xl transform transition-transform duration-200 ${
          effectiveMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </div>
    </>
  );
};
