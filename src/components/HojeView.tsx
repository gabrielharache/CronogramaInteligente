import React, { useState, useMemo } from 'react';
import {
  PontoEstudo,
  ErroEstudo,
  BlocoHorario,
  SessaoEstudo,
  Simulado,
  TabMode
} from '../types';
import {
  hojeStr,
  formatarDataBr,
  calcularStatusRevisao,
  REVISOES_ESPACADAS_CONFIG
} from '../utils/helpers';
import { calcularResultadoSimulado } from '../utils/simuladoParser';
import {
  Check,
  Play,
  RotateCcw,
  BookX,
  CalendarDays,
  Eye,
  EyeOff,
  Plus,
  ChevronRight,
  Edit3,
  ListChecks
} from 'lucide-react';

interface HojeViewProps {
  pontos: PontoEstudo[];
  erros: ErroEstudo[];
  gradeSemanal: BlocoHorario[];
  sessoesEstudo: SessaoEstudo[];
  simulados: Simulado[];
  materiasCores: Record<string, string>;
  metaDiariaMinutos: number;
  onUpdateMetaDiaria: (minutos: number) => void;
  onUpdatePonto: (id: string, updated: Partial<PontoEstudo>) => void;
  onUpdateErro: (id: string, updated: Partial<ErroEstudo>) => void;
  onStartFocus: (ponto: PontoEstudo) => void;
  onStartQuickFocus: (config: {
    materia: string;
    assunto: string;
    tipoEstudo?: 'doutrina' | 'lei_seca' | 'jurisprudencia';
  }) => void;
  onOpenDetailPonto: (ponto: PontoEstudo) => void;
  onNavigateTab: (tab: TabMode) => void;
  onNewPonto: () => void;
  onNewErro: () => void;
  onOpenImportSimulado: () => void;
}

export const HojeView: React.FC<HojeViewProps> = ({
  pontos,
  erros,
  gradeSemanal,
  sessoesEstudo,
  simulados,
  materiasCores,
  metaDiariaMinutos,
  onUpdateMetaDiaria,
  onUpdatePonto,
  onUpdateErro,
  onStartFocus,
  onStartQuickFocus,
  onOpenDetailPonto,
  onNavigateTab,
  onNewPonto,
  onNewErro,
  onOpenImportSimulado
}) => {
  const hoje = hojeStr();
  const [showOverdue, setShowOverdue] = useState(true);
  const [revealedErroIds, setRevealedErroIds] = useState<Record<string, boolean>>({});
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaInput, setMetaInput] = useState(String(metaDiariaMinutos));

  const todayFormatted = useMemo(() => {
    const parts = hoje.split('-');
    const d = new Date(
      parseInt(parts[0], 10),
      parseInt(parts[1], 10) - 1,
      parseInt(parts[2], 10),
      12,
      0,
      0
    );
    return d.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  }, [hoje]);

  // 1. Liquid study time today
  const tempoHojeSegundos = useMemo(() => {
    return sessoesEstudo
      .filter((s) => s.data === hoje)
      .reduce((acc, s) => acc + s.duracaoSegundos, 0);
  }, [sessoesEstudo, hoje]);

  const tempoHojeMinutos = Math.floor(tempoHojeSegundos / 60);
  const metaPct =
    metaDiariaMinutos > 0
      ? Math.min(100, Math.round((tempoHojeMinutos / metaDiariaMinutos) * 100))
      : 0;

  const formatMin = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  // 2. Topics scheduled today + overdue
  const { pontosHoje, pontosAtrasados } = useMemo(() => {
    const isToday = (p: PontoEstudo) =>
      p.data === hoje || (Array.isArray(p.datas) && p.datas.includes(hoje));

    const todayList = pontos.filter(isToday);
    const overdueList = pontos
      .filter((p) => !p.lido && Boolean(p.data) && p.data < hoje && !isToday(p))
      .sort((a, b) => (a.data || '').localeCompare(b.data || ''));

    return { pontosHoje: todayList, pontosAtrasados: overdueList };
  }, [pontos, hoje]);

  const pontosHojeConcluidos = pontosHoje.filter((p) => p.lido).length;

  // 3. Spaced revisions due today or overdue
  const revisoesPendentes = useMemo(() => {
    const list: Array<{
      ponto: PontoEstudo;
      revisaoId: string;
      tipo: string;
      dataPrevista: string;
      statusLabel: string;
      isOverdue: boolean;
    }> = [];

    pontos.forEach((p) => {
      (p.revisoesEspacadas || []).forEach((rev) => {
        if (!rev.concluida && rev.dataPrevista && rev.dataPrevista <= hoje) {
          const info = calcularStatusRevisao(rev, hoje);
          const cfg = REVISOES_ESPACADAS_CONFIG[rev.tipo] || { label: rev.tipo };
          list.push({
            ponto: p,
            revisaoId: rev.id,
            tipo: cfg.label,
            dataPrevista: rev.dataPrevista,
            statusLabel: info.label,
            isOverdue: info.status === 'atrasada'
          });
        }
      });
    });

    return list.sort((a, b) => a.dataPrevista.localeCompare(b.dataPrevista));
  }, [pontos, hoje]);

  // 4. Priority errors for quick daily active recall
  const errosPrioritarios = useMemo(() => {
    const rank = { alta: 0, media: 1, baixa: 2 };
    return [...erros]
      .filter((e) => !e.superado)
      .sort((a, b) => {
        if (rank[a.prioridade] !== rank[b.prioridade]) {
          return rank[a.prioridade] - rank[b.prioridade];
        }
        return (a.revisoesFeitas || 0) - (b.revisoesFeitas || 0);
      })
      .slice(0, 4);
  }, [erros]);

  const totalErrosAtivos = useMemo(() => erros.filter((e) => !e.superado).length, [erros]);

  // 5. Today's weekly schedule blocks
  const currentWeekday = new Date().getDay();
  const currentHour = new Date().getHours();
  const blocosHoje = useMemo(() => {
    return [...gradeSemanal]
      .filter((b) => b.diaSemana === currentWeekday)
      .sort((a, b) => a.horaInicio - b.horaInicio);
  }, [gradeSemanal, currentWeekday]);

  // 6. Pending or latest Simulado
  const simuladoDestaque = useMemo(() => {
    const pendente = simulados.find((s) => s.status !== 'finalizado');
    if (pendente) return pendente;
    return simulados[0] || null;
  }, [simulados]);

  const handleConcluirRevisao = (ponto: PontoEstudo, revisaoId: string) => {
    const next = (ponto.revisoesEspacadas || []).map((r) =>
      r.id === revisaoId ? { ...r, concluida: true, concluidaEm: hoje } : r
    );
    onUpdatePonto(ponto.id, { revisoesEspacadas: next });
  };

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-xs text-zinc-500 capitalize">{todayFormatted}</div>
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight mt-0.5">
            Central de Estudos de Hoje
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onNewPonto}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tópico</span>
          </button>
          <button
            type="button"
            onClick={onNewErro}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookX className="w-3.5 h-3.5" />
            <span>Erro</span>
          </button>
          <button
            type="button"
            onClick={onOpenImportSimulado}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Novo Simulado</span>
          </button>
        </div>
      </div>

      {/* Unified 4-Column KPI Strip */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-zinc-200/80">
          {/* KPI 1: Tempo Líquido Hoje + Editable Meta */}
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>Estudo líquido hoje</span>
              {!editingMeta ? (
                <button
                  type="button"
                  onClick={() => {
                    setMetaInput(String(metaDiariaMinutos));
                    setEditingMeta(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-900 cursor-pointer"
                  title="Alterar meta diária"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Meta {formatMin(metaDiariaMinutos)}</span>
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = parseInt(metaInput, 10);
                    if (!isNaN(v) && v >= 15) onUpdateMetaDiaria(v);
                    setEditingMeta(false);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="number"
                    min={15}
                    max={960}
                    value={metaInput}
                    onChange={(e) => setMetaInput(e.target.value)}
                    className="w-14 px-1.5 py-0.5 text-[11px] font-mono border border-zinc-300 rounded"
                    autoFocus
                  />
                  <span className="text-[10px]">min</span>
                  <button
                    type="submit"
                    className="text-[11px] font-semibold text-zinc-900 hover:underline cursor-pointer"
                  >
                    OK
                  </button>
                </form>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                {formatMin(tempoHojeMinutos)}
              </span>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">{metaPct}%</span>
            </div>
            <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-zinc-900 rounded-full transition-all duration-300"
                style={{ width: `${metaPct}%` }}
              />
            </div>
          </div>

          {/* KPI 2: Tópicos de Hoje */}
          <button
            type="button"
            onClick={() => onNavigateTab('pontos')}
            className="p-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
          >
            <div className="text-xs text-zinc-500">Tópicos de hoje</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
              {pontosHojeConcluidos}/{pontosHoje.length}
            </div>
            <div className="text-xs text-zinc-500 mt-1">
              {pontosAtrasados.length > 0
                ? `${pontosAtrasados.length} ${pontosAtrasados.length === 1 ? 'atrasado' : 'atrasados'}`
                : 'Em dia com o cronograma'}
            </div>
          </button>

          {/* KPI 3: Revisões Pendentes */}
          <button
            type="button"
            onClick={() => onNavigateTab('revisao')}
            className="p-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
          >
            <div className="text-xs text-zinc-500">Revisões espaçadas</div>
            <div
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                revisoesPendentes.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {revisoesPendentes.length}
            </div>
            <div className="text-xs text-zinc-500 mt-1">
              {revisoesPendentes.length > 0 ? 'Para hoje ou vencidas' : 'Nenhuma pendente hoje'}
            </div>
          </button>

          {/* KPI 4: Erros Ativos */}
          <button
            type="button"
            onClick={() => onNavigateTab('caderno_erros')}
            className="p-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
          >
            <div className="text-xs text-zinc-500">Caderno de Erros</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
              {totalErrosAtivos}
            </div>
            <div className="text-xs text-zinc-500 mt-1">Erros ativos para superar</div>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols): Execution Queue */}
        <div className="lg:col-span-8 space-y-6">
          {/* Section 1: Tópicos Previstos Hoje + Atrasados */}
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-900">Tópicos Previstos para Hoje</h3>
                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  {pontosHojeConcluidos}/{pontosHoje.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('pontos')}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <span>Ver cronograma</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pontosHoje.length === 0 ? (
              <div className="px-5 py-6 text-xs text-zinc-500">
                Nenhum tópico agendado especificamente para hoje. Aproveite para zerar pendências, revisar erros ou fazer um simulado.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {pontosHoje.map((p) => {
                  const cor = materiasCores[p.materia] || '#52525b';
                  return (
                    <div
                      key={p.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onUpdatePonto(p.id, { lido: !p.lido })}
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            p.lido
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'border-zinc-300 hover:border-zinc-900'
                          }`}
                          aria-label={p.lido ? 'Desmarcar como lido' : 'Marcar como lido'}
                        >
                          {p.lido && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetailPonto(p)}
                            className={`text-left text-sm font-semibold hover:underline block truncate max-w-full cursor-pointer ${
                              p.lido ? 'line-through text-zinc-400' : 'text-zinc-900'
                            }`}
                          >
                            {p.titulo}
                          </button>
                          <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: cor }}
                              />
                              <span>{p.materia}</span>
                            </span>
                            {p.artigosLei && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{p.artigosLei}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onStartFocus(p)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-900 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Foco</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Overdue collapsible sub-list */}
            {pontosAtrasados.length > 0 && (
              <div className="border-t border-zinc-200/80 bg-zinc-50/40">
                <button
                  type="button"
                  onClick={() => setShowOverdue((v) => !v)}
                  className="w-full px-5 py-2.5 flex items-center justify-between text-xs font-semibold text-amber-800 hover:bg-zinc-100/60 transition-colors cursor-pointer"
                >
                  <span>
                    Pendências atrasadas ({pontosAtrasados.length})
                  </span>
                  <span className="text-[11px] font-normal text-zinc-500">
                    {showOverdue ? 'Ocultar' : 'Mostrar'}
                  </span>
                </button>
                {showOverdue && (
                  <div className="divide-y divide-zinc-200/60 border-t border-zinc-200/60">
                    {pontosAtrasados.slice(0, 5).map((p) => {
                      const cor = materiasCores[p.materia] || '#52525b';
                      return (
                        <div
                          key={p.id}
                          className="px-5 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onUpdatePonto(p.id, { lido: true })}
                              className="mt-0.5 w-4 h-4 rounded border border-zinc-300 hover:border-zinc-900 shrink-0 cursor-pointer"
                              aria-label="Concluir pendência"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onOpenDetailPonto(p)}
                                className="text-left text-xs font-semibold text-zinc-800 hover:underline truncate block max-w-full cursor-pointer"
                              >
                                {p.titulo}
                              </button>
                              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cor }}
                                />
                                <span>{p.materia}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-amber-700">
                                  Previsto {formatarDataBr(p.data)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onStartFocus(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-200/70 transition-colors cursor-pointer shrink-0"
                          >
                            <Play className="w-3 h-3" />
                            <span>Foco</span>
                          </button>
                        </div>
                      );
                    })}
                    {pontosAtrasados.length > 5 && (
                      <div className="px-5 py-2.5 text-xs text-zinc-500">
                        + {pontosAtrasados.length - 5} outras pendências no Cronograma.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 2: Revisões Espaçadas Pendentes */}
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-zinc-500" />
                <h3 className="text-sm font-bold text-zinc-900">
                  Revisões Espaçadas (Hoje & Vencidas)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('revisao')}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <span>Central de revisões</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {revisoesPendentes.length === 0 ? (
              <div className="px-5 py-6 text-xs text-zinc-500">
                Nenhuma revisão espaçada (24h / 7d / 30d / 60d) pendente para hoje.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {revisoesPendentes.slice(0, 6).map((item) => (
                  <div
                    key={item.revisaoId}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetailPonto(item.ponto)}
                        className="text-left text-xs sm:text-sm font-semibold text-zinc-900 hover:underline truncate block max-w-full cursor-pointer"
                      >
                        {item.ponto.titulo}
                      </button>
                      <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500 mt-0.5">
                        <span>{item.ponto.materia}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-zinc-700">{item.tipo}</span>
                        <span aria-hidden="true">·</span>
                        <span className={item.isOverdue ? 'text-rose-700 font-medium' : 'text-amber-700 font-medium'}>
                          {item.statusLabel}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleConcluirRevisao(item.ponto, item.revisaoId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Concluir</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 3: Revisão Ativa Rápida — Caderno de Erros */}
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookX className="w-4 h-4 text-zinc-500" />
                <h3 className="text-sm font-bold text-zinc-900">
                  Revisão Rápida de Erros Prioritários
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('caderno_erros')}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <span>Abrir caderno</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {errosPrioritarios.length === 0 ? (
              <div className="px-5 py-6 text-xs text-zinc-500">
                Nenhum erro ativo pendente de revisão. Excelente trabalho!
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {errosPrioritarios.map((erro) => {
                  const revealed = Boolean(revealedErroIds[erro.id]);
                  return (
                    <div key={erro.id} className="px-5 py-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                        <div className="flex items-center flex-wrap gap-2 min-w-0">
                          <span className="font-semibold text-zinc-800">{erro.materia}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{erro.topico}</span>
                          {erro.prioridade === 'alta' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-rose-700 font-semibold">Alta prioridade</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedErroIds((prev) => ({ ...prev, [erro.id]: !revealed }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 hover:text-zinc-900 cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{revealed ? 'Ocultar resposta' : 'Ver correção'}</span>
                        </button>
                      </div>

                      <p className="text-sm text-zinc-900 font-serif leading-relaxed">
                        {erro.enunciado}
                      </p>

                      {revealed && (
                        <div className="bg-zinc-50 border border-zinc-200/80 rounded-lg p-3.5 space-y-2.5">
                          <p className="text-xs text-zinc-800 leading-relaxed whitespace-pre-line">
                            {erro.correcao}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70">
                            <span className="text-[11px] text-zinc-500">
                              {erro.fonte || erro.banca || 'Caderno de Erros'}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateErro(erro.id, {
                                    revisoesFeitas: (erro.revisoesFeitas || 0) + 1,
                                    ultimaRevisaoEm: hoje
                                  })
                                }
                                className="px-2.5 py-1 rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                              >
                                Revisado (+1)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateErro(erro.id, {
                                    superado: true,
                                    superadoEm: hoje,
                                    revisoesFeitas: (erro.revisoesFeitas || 0) + 1,
                                    ultimaRevisaoEm: hoje
                                  })
                                }
                                className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                              >
                                Marcar superado
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): Routine & Quick Legislation */}
        <div className="lg:col-span-4 space-y-6">
          {/* Today's Weekly Schedule Blocks */}
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-zinc-500" />
                <h3 className="text-sm font-bold text-zinc-900">Grade de Hoje</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('organizacao_semanal')}
                className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Editar grade
              </button>
            </div>

            {blocosHoje.length === 0 ? (
              <div className="p-4 text-xs text-zinc-500">
                Nenhum bloco configurado para hoje na Grade Semanal.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100">
                {blocosHoje.map((bloco) => {
                  const isNow =
                    currentHour >= bloco.horaInicio && currentHour < bloco.horaFim;
                  const isEstudo = bloco.categoria === 'estudo';
                  return (
                    <div
                      key={bloco.id}
                      className={`px-4 py-3 flex items-center justify-between gap-3 ${
                        isNow ? 'bg-zinc-100/80' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500 tabular-nums">
                          <span>
                            {String(bloco.horaInicio).padStart(2, '0')}h–
                            {String(bloco.horaFim).padStart(2, '0')}h
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">
                            {bloco.categoria === 'estudo'
                              ? 'Estudo'
                              : bloco.categoria === 'trabalho'
                                ? 'Trabalho'
                                : 'Rotina'}
                          </span>
                          {isNow && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans font-semibold text-zinc-900">Agora</span>
                            </>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-zinc-900 truncate mt-0.5">
                          {bloco.titulo}
                        </div>
                      </div>

                      {isEstudo && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartQuickFocus({
                              materia: bloco.materia || bloco.titulo,
                              assunto: bloco.titulo,
                              tipoEstudo: bloco.tipoEstudo
                            })
                          }
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer shrink-0"
                          title="Iniciar Modo Foco neste bloco"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Simulados Quick Glance */}
          <section className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-zinc-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-zinc-500" />
                <h3 className="text-sm font-bold text-zinc-900">Simulados</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('simulados')}
                className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Ver todos
              </button>
            </div>

            {simuladoDestaque ? (
              <div className="p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <span className="font-medium text-zinc-700">
                    {simuladoDestaque.status === 'finalizado'
                      ? 'Último simulado'
                      : simuladoDestaque.status === 'em_andamento'
                        ? 'Simulado em andamento'
                        : 'Simulado pronto'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {simuladoDestaque.questoes.length} Qs
                  </span>
                </div>
                <div className="text-xs font-semibold text-zinc-900">
                  {simuladoDestaque.titulo}
                </div>
                {simuladoDestaque.status === 'finalizado' && (() => {
                  const res = calcularResultadoSimulado(simuladoDestaque);
                  return (
                    <div className="text-xs font-mono text-zinc-500 tabular-nums">
                      Nota líquida: <strong className="text-zinc-900">{res.pctLiquido}%</strong> ({res.acertos}C · {res.erros}E)
                    </div>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => onNavigateTab('simulados')}
                  className="text-xs font-semibold text-zinc-800 hover:underline cursor-pointer inline-block"
                >
                  {simuladoDestaque.status === 'finalizado' ? 'Ver correção e erros' : 'Abrir simulado'}
                </button>
              </div>
            ) : (
              <div className="p-4 space-y-2">
                <p className="text-xs text-zinc-500">
                  Importe um simulado em JSON ou Markdown para praticar e enviar erros automaticamente ao caderno.
                </p>
                <button
                  type="button"
                  onClick={onOpenImportSimulado}
                  className="text-xs font-semibold text-zinc-900 hover:underline cursor-pointer"
                >
                  + Importar simulado
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
