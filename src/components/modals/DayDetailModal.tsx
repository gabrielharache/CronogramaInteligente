import React, { useState, useMemo, useEffect } from 'react';
import { PontoEstudo, TipoEstudo } from '../../types';
import { 
  MESES_PT, 
  DIAS_SEMANA_COMPLETO,
  formatarDataBr, 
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
  CheckCheck,
  Scale, 
  Landmark, 
  BookOpen, 
  Play, 
  Layers, 
  ExternalLink,
  ChevronDown,
  CalendarDays,
  Clock,
  SquareCheck,
  CheckCircle2,
  FileText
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

  // Sync initial category filter if prop changes
  useEffect(() => {
    setActiveFilter(initialCategoryFilter);
  }, [initialCategoryFilter, dateStr]);

  // Keyboard navigation: Left/Right to navigate days, Escape to close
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

  // Points scheduled for this specific date
  const dayPoints = useMemo(() => {
    return (pontos || []).filter(p => {
      const scheduleDates = p.datas && p.datas.length > 0 ? p.datas : [p.data];
      return scheduleDates.includes(dateStr);
    }).sort((a, b) => {
      const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
      if (oA !== oB) return oA - oB;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }, [pontos, dateStr]);

  // Exams for this day
  const examsOnThisDay = useMemo(() => {
    return (examEvents || []).filter(ev => ev.date === dateStr);
  }, [examEvents, dateStr]);

  // Grouped points
  const groupedPoints = useMemo(() => {
    const leiSeca: PontoEstudo[] = [];
    const jurisprudencia: PontoEstudo[] = [];
    const doutrina: PontoEstudo[] = [];

    dayPoints.forEach(p => {
      const tipo = p.tipoEstudo || 'doutrina';
      if (tipo === 'lei_seca') leiSeca.push(p);
      else if (tipo === 'jurisprudencia') jurisprudencia.push(p);
      else doutrina.push(p);
    });

    return {
      lei_seca: leiSeca,
      jurisprudencia: jurisprudencia,
      doutrina: doutrina
    };
  }, [dayPoints]);

  // Statistics for this day
  const stats = useMemo(() => {
    const total = dayPoints.length;
    const lidos = dayPoints.filter(p => p.lido).length;
    const questoes = dayPoints.filter(p => p.qFeitas).length;
    const totalmenteConcluidos = dayPoints.filter(p => p.lido && p.qFeitas).length;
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

  // Format date header: "Terça-feira, 10 de Novembro de 2026"
  const formattedDateTitle = useMemo(() => {
    if (!dateStr) return '';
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

  // Batch toggle handlers for the day
  const handleToggleAllLidos = () => {
    if (dayPoints.length === 0) return;
    const targetState = !stats.allLidos;
    const ids = dayPoints.map(p => p.id);
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { lido: targetState });
    } else if (onUpdatePonto) {
      ids.forEach(id => onUpdatePonto(id, { lido: targetState }));
    }
  };

  const handleToggleAllQuestoes = () => {
    if (dayPoints.length === 0) return;
    const targetState = !stats.allQuestoes;
    const ids = dayPoints.map(p => p.id);
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { qFeitas: targetState });
    } else if (onUpdatePonto) {
      ids.forEach(id => onUpdatePonto(id, { qFeitas: targetState }));
    }
  };

  const handleChangePontoTipo = (id: string, novoTipo: TipoEstudo) => {
    setOpenTypeDropdownId(null);
    if (onUpdatePonto) {
      onUpdatePonto(id, { tipoEstudo: novoTipo });
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header with Date & Day Navigation */}
        <div className="px-5 py-4 bg-zinc-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white shrink-0 border border-white/15">
              <CalIcon className="w-5 h-5 text-zinc-100" />
            </div>
            
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs uppercase font-mono tracking-wider text-zinc-400 font-semibold">
                  {formattedDateTitle.dayOfWeek}
                </span>
                {isToday && (
                  <span className="text-[10px] font-sans font-extrabold uppercase tracking-wider bg-emerald-500 text-white px-2 py-0.5 rounded-full shadow-2xs">
                    Hoje
                  </span>
                )}
                {hasExam && (
                  <span className="text-[10px] font-sans font-extrabold uppercase tracking-wider bg-rose-600 text-white px-2 py-0.5 rounded-full shadow-2xs animate-pulse">
                    🏆 Dia de Prova
                  </span>
                )}
              </div>
              <h2 className="font-sans font-extrabold text-lg sm:text-xl text-white truncate tracking-tight">
                {formattedDateTitle.fullDateStr}
              </h2>
            </div>
          </div>

          {/* Quick Date Stepper (< Ontem | Hoje | Amanhã >) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-white/10 rounded-lg p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => onDateChange(addDays(dateStr, -1))}
                className="p-1.5 hover:bg-white/15 text-zinc-300 hover:text-white rounded-md transition-colors cursor-pointer"
                title="Dia anterior (← teclado)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onDateChange(hoje)}
                className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  isToday 
                    ? 'bg-white text-zinc-900 font-bold shadow-2xs' 
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
                title="Pular para a data de hoje"
              >
                Hoje
              </button>

              <button
                type="button"
                onClick={() => onDateChange(addDays(dateStr, 1))}
                className="p-1.5 hover:bg-white/15 text-zinc-300 hover:text-white rounded-md transition-colors cursor-pointer"
                title="Próximo dia (→ teclado)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer ml-1"
              title="Fechar (ESC)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Exam Alert Banner if any */}
        {examsOnThisDay.length > 0 && (
          <div className="bg-rose-50 border-b border-rose-200 px-5 py-2.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-base">🏆</span>
              <div>
                <span className="text-xs font-bold text-rose-950 uppercase tracking-wide">
                  Prova Oficial Agendada:
                </span>{' '}
                <span className="text-xs font-semibold text-rose-900">
                  {examsOnThisDay.map(e => e.title).join(', ')}
                </span>
              </div>
            </div>
            {onOpenExamDateModal && (
              <button
                type="button"
                onClick={onOpenExamDateModal}
                className="text-xs font-bold text-rose-800 hover:text-rose-950 underline cursor-pointer"
              >
                Ver / Editar Prova
              </button>
            )}
          </div>
        )}

        {/* Daily Summary & Progress Bar */}
        <div className="bg-zinc-50 border-b border-zinc-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold font-mono text-zinc-900">
                {stats.total}
              </span>
              <span className="text-xs text-zinc-500 font-medium">
                {stats.total === 1 ? 'tópico programado' : 'tópicos programados'}
              </span>
            </div>

            {stats.total > 0 && (
              <div className="h-4 w-px bg-zinc-300 hidden sm:block" />
            )}

            {stats.total > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-600 font-medium">Conclusão:</span>
                <span className="font-bold text-zinc-900">
                  {stats.totalmenteConcluidos}/{stats.total} ({stats.pct}%)
                </span>
                <div className="w-20 h-2 bg-zinc-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${stats.pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions for this Day */}
          <div className="flex items-center gap-2 flex-wrap">
            {stats.total > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleToggleAllLidos}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    stats.allLidos
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900 hover:bg-emerald-200'
                      : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                  }`}
                  title={stats.allLidos ? "Desmarcar leitura de todos os tópicos deste dia" : "Marcar leitura de todos os tópicos deste dia como concluída"}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{stats.allLidos ? 'Leituras Concluídas' : 'Concluir Leituras'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleAllQuestoes}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    stats.allQuestoes
                      ? 'bg-blue-100 border-blue-300 text-blue-900 hover:bg-blue-200'
                      : 'bg-white border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                  }`}
                  title={stats.allQuestoes ? "Desmarcar questões de todos os tópicos deste dia" : "Marcar questões de todos os tópicos deste dia como concluídas"}
                >
                  <SquareCheck className="w-3.5 h-3.5" />
                  <span>{stats.allQuestoes ? 'Questões Concluídas' : 'Concluir Questões'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onNovoPontoNaData(dateStr)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg shadow-2xs transition-colors cursor-pointer ml-auto sm:ml-0"
              title="Adicionar novo tópico para estudar nesta data"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Novo Tópico</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs: Todos, Lei Seca, Jurisprudência, Doutrina */}
        {stats.total > 0 && (
          <div className="px-5 py-2.5 bg-white border-b border-zinc-150 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => setActiveFilter('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeFilter === 'todos'
                  ? 'bg-zinc-900 text-white shadow-2xs'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Todos os Tipos</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeFilter === 'todos' ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-200 text-zinc-700'
              }`}>
                {stats.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('lei_seca')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeFilter === 'lei_seca'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200/70'
              }`}
            >
              <Scale className="w-3.5 h-3.5 text-current" />
              <span>Lei Seca</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeFilter === 'lei_seca' ? 'bg-amber-700 text-white' : 'bg-amber-200/70 text-amber-900'
              }`}>
                {groupedPoints.lei_seca.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('jurisprudencia')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeFilter === 'jurisprudencia'
                  ? 'bg-[#8C1C2C] text-white shadow-2xs'
                  : 'bg-rose-50 text-rose-950 hover:bg-rose-100 border border-rose-200/70'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 text-current" />
              <span>Jurisprudência</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeFilter === 'jurisprudencia' ? 'bg-rose-900 text-white' : 'bg-rose-200/70 text-rose-950'
              }`}>
                {groupedPoints.jurisprudencia.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFilter('doutrina')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeFilter === 'doutrina'
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'bg-orange-50 text-orange-950 hover:bg-orange-100 border border-orange-200/70'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-current" />
              <span>Doutrina</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                activeFilter === 'doutrina' ? 'bg-orange-700 text-white' : 'bg-orange-200/70 text-orange-950'
              }`}>
                {groupedPoints.doutrina.length}
              </span>
            </button>
          </div>
        )}

        {/* Modal Scrollable Body: Grouped Cards */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1">
          {stats.total === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto border border-zinc-200">
                <CalIcon className="w-7 h-7" />
              </div>
              <h3 className="font-sans font-bold text-base text-zinc-800">
                Nenhum tópico programado para este dia
              </h3>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Aproveite para descansar, fazer revisões acumuladas ou agendar novos conteúdos de Lei Seca, Jurisprudência ou Doutrina.
              </p>
              <button
                type="button"
                onClick={() => onNovoPontoNaData(dateStr)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Tópico neste Dia</span>
              </button>
            </div>
          ) : (
            <>
              {/* Category 1: Lei Seca */}
              {(activeFilter === 'todos' || activeFilter === 'lei_seca') && groupedPoints.lei_seca.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-amber-100 text-amber-800 flex items-center justify-center border border-amber-200">
                        <Scale className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="font-sans font-bold text-sm text-zinc-900 uppercase tracking-wide">
                        Lei Seca
                      </h3>
                      <span className="text-xs font-mono font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-200">
                        {groupedPoints.lei_seca.length} {groupedPoints.lei_seca.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <div className="text-xs text-zinc-500 font-mono">
                      {groupedPoints.lei_seca.filter(p => p.lido && p.qFeitas).length}/{groupedPoints.lei_seca.length} concluídos
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {groupedPoints.lei_seca.map(ponto => renderPontoItem(ponto))}
                  </div>
                </div>
              )}

              {/* Category 2: Jurisprudência */}
              {(activeFilter === 'todos' || activeFilter === 'jurisprudencia') && groupedPoints.jurisprudencia.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-rose-200/80">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-rose-100 text-rose-800 flex items-center justify-center border border-rose-200">
                        <Landmark className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="font-sans font-bold text-sm text-zinc-900 uppercase tracking-wide">
                        Jurisprudência
                      </h3>
                      <span className="text-xs font-mono font-bold text-rose-800 bg-rose-100/80 px-2 py-0.5 rounded-full border border-rose-200">
                        {groupedPoints.jurisprudencia.length} {groupedPoints.jurisprudencia.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <div className="text-xs text-zinc-500 font-mono">
                      {groupedPoints.jurisprudencia.filter(p => p.lido && p.qFeitas).length}/{groupedPoints.jurisprudencia.length} concluídos
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {groupedPoints.jurisprudencia.map(ponto => renderPontoItem(ponto))}
                  </div>
                </div>
              )}

              {/* Category 3: Doutrina */}
              {(activeFilter === 'todos' || activeFilter === 'doutrina') && groupedPoints.doutrina.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-orange-200/80">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-orange-100 text-orange-800 flex items-center justify-center border border-orange-200">
                        <BookOpen className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="font-sans font-bold text-sm text-zinc-900 uppercase tracking-wide">
                        Doutrina
                      </h3>
                      <span className="text-xs font-mono font-bold text-orange-800 bg-orange-100/80 px-2 py-0.5 rounded-full border border-orange-200">
                        {groupedPoints.doutrina.length} {groupedPoints.doutrina.length === 1 ? 'item' : 'itens'}
                      </span>
                    </div>

                    <div className="text-xs text-zinc-500 font-mono">
                      {groupedPoints.doutrina.filter(p => p.lido && p.qFeitas).length}/{groupedPoints.doutrina.length} concluídos
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {groupedPoints.doutrina.map(ponto => renderPontoItem(ponto))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-500 shrink-0">
          <div className="flex items-center gap-2">
            <span>Dica: Use as teclas</span>
            <kbd className="px-1.5 py-0.5 bg-white border border-zinc-300 rounded font-mono text-[10px] text-zinc-700 shadow-3xs">←</kbd>
            <kbd className="px-1.5 py-0.5 bg-white border border-zinc-300 rounded font-mono text-[10px] text-zinc-700 shadow-3xs">→</kbd>
            <span>para navegar entre os dias</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white hover:bg-zinc-100 text-zinc-800 font-semibold rounded-lg border border-zinc-300 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );

  // Helper to render individual study point card inside the modal
  function renderPontoItem(p: PontoEstudo) {
    const spineColor = materiasCores[p.materia] || '#8C1C2C';
    const isDone = p.lido && p.qFeitas;
    const tipo = p.tipoEstudo || 'doutrina';
    const tipoCfg = getTipoEstudoConfig(tipo);
    const isTypeMenuOpen = openTypeDropdownId === p.id;

    const getPontoPartString = () => {
      if (!p.datas || p.datas.length <= 1) return '';
      const idx = p.datas.indexOf(dateStr);
      if (idx !== -1) {
        return `${idx + 1}/${p.datas.length}`;
      }
      return '';
    };
    const partStr = getPontoPartString();

    const pctAcerto = calcularPercentualAcerto(p);
    const difAuto = calcularDificuldadeAutomatica(p);
    const difInfo = difAuto ? getDificuldadeInfo(difAuto) : null;

    return (
      <div
        key={p.id}
        className={`p-3.5 rounded-xl border transition-all text-left bg-white flex flex-col justify-between relative shadow-3xs hover:border-zinc-300 ${
          isDone ? 'bg-zinc-50/80 border-zinc-200 opacity-90' : 'border-zinc-200'
        }`}
      >
        <div>
          {/* Header: Subject & Interactive Tipo Dropdown */}
          <div className="flex items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: spineColor }}
              />
              <span
                className="font-bold text-xs uppercase tracking-wide truncate"
                style={{ color: spineColor }}
              >
                {p.materia}
              </span>
            </div>

            {/* Type selector badge with dropdown */}
            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenTypeDropdownId(isTypeMenuOpen ? null : p.id)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-colors text-[10px] font-bold uppercase tracking-tight cursor-pointer"
                title="Clique para alterar tipo de estudo"
              >
                {tipo === 'lei_seca' && <Scale className="w-3 h-3 text-amber-700" />}
                {tipo === 'jurisprudencia' && <Landmark className="w-3 h-3 text-[#8C1C2C]" />}
                {tipo === 'doutrina' && <BookOpen className="w-3 h-3 text-[#EA580C]" />}
                <span>{tipoCfg.shortLabel}</span>
                <ChevronDown className="w-2.5 h-2.5 text-zinc-400" />
              </button>

              {isTypeMenuOpen && (
                <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-zinc-200 rounded-xl shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-100">
                    Tipo do Card
                  </div>
                  <button
                    type="button"
                    onClick={() => handleChangePontoTipo(p.id, 'lei_seca')}
                    className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between ${
                      tipo === 'lei_seca' ? 'bg-zinc-100 font-bold' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-amber-800">
                      <Scale className="w-3.5 h-3.5" />
                      Lei Seca
                    </span>
                    {tipo === 'lei_seca' && <Check className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangePontoTipo(p.id, 'jurisprudencia')}
                    className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between ${
                      tipo === 'jurisprudencia' ? 'bg-zinc-100 font-bold' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-[#8C1C2C]">
                      <Landmark className="w-3.5 h-3.5" />
                      Jurisprudência
                    </span>
                    {tipo === 'jurisprudencia' && <Check className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangePontoTipo(p.id, 'doutrina')}
                    className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between ${
                      tipo === 'doutrina' ? 'bg-zinc-100 font-bold' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-orange-800">
                      <BookOpen className="w-3.5 h-3.5" />
                      Doutrina
                    </span>
                    {tipo === 'doutrina' && <Check className="w-3 h-3" />}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Title */}
          <div 
            onClick={() => onSelectPonto(p)}
            className={`font-semibold text-xs sm:text-sm text-zinc-900 leading-snug cursor-pointer hover:text-blue-600 transition-colors ${
              isDone ? 'line-through text-zinc-400' : ''
            }`}
          >
            <span>{p.titulo}</span>
            {partStr && (
              <span className="ml-1.5 inline-flex items-center text-[10px] font-sans font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded">
                Parte {partStr}
              </span>
            )}
          </div>

          {/* Subtext: Artigos de Lei or Notas preview if any */}
          {p.artigosLei && (
            <div className="mt-1.5 text-[11px] text-zinc-500 flex items-center gap-1 line-clamp-1">
              <FileText className="w-3 h-3 text-zinc-400 shrink-0" />
              <span className="truncate">{p.artigosLei}</span>
            </div>
          )}
        </div>

        {/* Footer Actions: Leitura toggle, Questões toggle, Focus, Details */}
        <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (onUpdatePonto) {
                  onUpdatePonto(p.id, { lido: !p.lido });
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                p.lido
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 border border-zinc-200'
              }`}
              title="Alternar Leitura"
            >
              <span>{p.lido ? '✓' : '○'}</span>
              <span>Leitura</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onUpdatePonto) {
                  onUpdatePonto(p.id, { qFeitas: !p.qFeitas });
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                p.qFeitas
                  ? 'bg-blue-100 text-blue-900 border border-blue-300'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 border border-zinc-200'
              }`}
              title="Alternar Questões"
            >
              <span>{p.qFeitas ? '✓' : '○'}</span>
              <span>Questões</span>
            </button>

            {pctAcerto !== null && difInfo && (
              <span 
                className={`inline-flex items-center gap-1 font-mono font-bold text-[10px] px-2 py-0.5 rounded border ${difInfo.badgeClass}`}
                title={`Desempenho: ${pctAcerto}%`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${difInfo.dotColor}`} />
                <span>{pctAcerto}%</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {onStartFocus && (
              <button
                type="button"
                onClick={() => onStartFocus(p)}
                className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors cursor-pointer"
                title="Iniciar timer de foco neste tópico"
              >
                <Play className="w-3.5 h-3.5 fill-amber-700" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectPonto(p)}
              className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
              title="Abrir card completo para editar notas, revisões ou questões"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }
};
