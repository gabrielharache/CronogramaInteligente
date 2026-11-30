import React, { useState, useMemo, useEffect } from 'react';
import {
  Simulado,
  QuestaoSimulado,
  ErroEstudo,
  OrigemErro,
  PrioridadeErro
} from '../types';
import {
  calcularResultadoSimulado,
  isQuestaoCertoErrado,
  normalizarGabaritoParaQuestao
} from '../utils/simuladoParser';
import { formatarDataBr, hojeStr } from '../utils/helpers';
import { ORIGEM_ERRO_CONFIG, ORIGEM_ERRO_ORDER } from '../utils/erroConfig';
import {
  Plus,
  Play,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ArrowLeft,
  Clock,
  Flag,
  BookX,
  Trash2,
  RotateCcw,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  FileText,
  TrendingUp,
  Download,
  Slash
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from 'recharts';
import confetti from 'canvas-confetti';

interface SimuladosViewProps {
  simulados: Simulado[];
  materiasCores: Record<string, string>;
  onOpenImportModal: () => void;
  onUpdateSimulado: (id: string, updated: Partial<Simulado>) => void;
  onDeleteSimulado: (id: string) => void;
  onSyncErrorsToCaderno: (
    simulado: Simulado,
    questoesIds: string[],
    options: { origem: OrigemErro; prioridade: PrioridadeErro }
  ) => number;
  onNavigateToCadernoErros: () => void;
}

type ActiveSubView = 'lista' | 'resolver' | 'resultado';

export const SimuladosView: React.FC<SimuladosViewProps> = ({
  simulados,
  materiasCores,
  onOpenImportModal,
  onUpdateSimulado,
  onDeleteSimulado,
  onSyncErrorsToCaderno,
  onNavigateToCadernoErros
}) => {
  const [subView, setSubView] = useState<ActiveSubView>('lista');
  const [activeSimuladoId, setActiveSimuladoId] = useState<string | null>(null);
  const [deleteArmedId, setDeleteArmedId] = useState<string | null>(null);

  // Runner state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [runnerMode, setRunnerMode] = useState<'prova' | 'gabarito_rapido'>('prova');
  const [examTimerRunning, setExamTimerRunning] = useState(false);
  const [examSeconds, setExamSeconds] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);

  // Result view state
  const [resultFilter, setResultFilter] = useState<'todas' | 'erros' | 'branco' | 'acertos'>('erros');
  const [selectedForCaderno, setSelectedForCaderno] = useState<Record<string, boolean>>({});
  const [syncOrigem, setSyncOrigem] = useState<OrigemErro>('desconhecimento');
  const [syncPrioridade, setSyncPrioridade] = useState<PrioridadeErro>('alta');
  const [includeBrancoInSync, setIncludeBrancoInSync] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const activeSimulado = useMemo(
    () => simulados.find((s) => s.id === activeSimuladoId) || null,
    [simulados, activeSimuladoId]
  );

  // Exam timer tick
  useEffect(() => {
    if (subView !== 'resolver' || !examTimerRunning) return;
    const interval = setInterval(() => {
      setExamSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [subView, examTimerRunning]);

  // Pre-select unsynced wrong questions when opening results
  useEffect(() => {
    if (subView === 'resultado' && activeSimulado) {
      const nextSel: Record<string, boolean> = {};
      activeSimulado.questoes.forEach((q) => {
        const resp = q.respostaUsuario?.trim().toUpperCase() || '';
        const gab = normalizarGabaritoParaQuestao(q.gabarito, q.alternativas);
        const isWrong = Boolean(resp) && resp !== gab;
        const isBlank = !resp;
        if (!q.enviadoCadernoErros && (isWrong || (includeBrancoInSync && isBlank))) {
          nextSel[q.id] = true;
        }
      });
      setSelectedForCaderno(nextSel);
    }
  }, [subView, activeSimulado?.id, includeBrancoInSync]);

  // Global stats for list dashboard
  const globalStats = useMemo(() => {
    const finalizados = simulados.filter((s) => s.status === 'finalizado');
    let totalQuestoes = 0;
    let somaPct = 0;
    let melhorPct = 0;

    const evolutionData = [...finalizados]
      .sort((a, b) => (a.data || '').localeCompare(b.data || ''))
      .map((s) => {
        const res = calcularResultadoSimulado(s);
        totalQuestoes += res.total;
        somaPct += res.pctLiquido;
        if (res.pctLiquido > melhorPct) melhorPct = res.pctLiquido;
        return {
          nome: s.titulo.length > 18 ? s.titulo.slice(0, 18) + '…' : s.titulo,
          tituloCompleto: s.titulo,
          data: formatarDataBr(s.data),
          nota: res.pctLiquido,
          corte: s.notaCorteAlvo || 75
        };
      });

    return {
      totalSimulados: simulados.length,
      finalizadosCount: finalizados.length,
      mediaPct: finalizados.length > 0 ? Math.round(somaPct / finalizados.length) : null,
      melhorPct: finalizados.length > 0 ? melhorPct : null,
      totalQuestoesResolvidas: totalQuestoes,
      evolutionData
    };
  }, [simulados]);

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleOpenRunner = (simulado: Simulado, mode: 'prova' | 'gabarito_rapido' = 'prova') => {
    setActiveSimuladoId(simulado.id);
    setCurrentIdx(0);
    setRunnerMode(mode);
    setExamSeconds(simulado.tempoGastoSegundos || 0);
    setExamTimerRunning(mode === 'prova');
    setConfirmFinish(false);
    if (simulado.status === 'nao_iniciado') {
      onUpdateSimulado(simulado.id, { status: 'em_andamento' });
    }
    setSubView('resolver');
  };

  const handleOpenResults = (simulado: Simulado) => {
    setActiveSimuladoId(simulado.id);
    setResultFilter('erros');
    setSyncFeedback(null);
    setSubView('resultado');
  };

  const handleSetAnswer = (questaoId: string, answer: string | null) => {
    if (!activeSimulado) return;
    const nextQuestoes = activeSimulado.questoes.map((q) =>
      q.id === questaoId
        ? {
            ...q,
            respostaUsuario: q.respostaUsuario === answer ? null : answer
          }
        : q
    );
    onUpdateSimulado(activeSimulado.id, {
      questoes: nextQuestoes,
      tempoGastoSegundos: examSeconds,
      status: activeSimulado.status === 'nao_iniciado' ? 'em_andamento' : activeSimulado.status
    });
  };

  const handleToggleStrike = (questaoId: string, letra: string) => {
    if (!activeSimulado) return;
    const nextQuestoes = activeSimulado.questoes.map((q) => {
      if (q.id !== questaoId) return q;
      const current = q.riscadas || [];
      const exists = current.includes(letra);
      return {
        ...q,
        riscadas: exists ? current.filter((l) => l !== letra) : [...current, letra]
      };
    });
    onUpdateSimulado(activeSimulado.id, { questoes: nextQuestoes });
  };

  const handleToggleFlag = (questaoId: string) => {
    if (!activeSimulado) return;
    const nextQuestoes = activeSimulado.questoes.map((q) =>
      q.id === questaoId ? { ...q, marcadaRevisao: !q.marcadaRevisao } : q
    );
    onUpdateSimulado(activeSimulado.id, { questoes: nextQuestoes });
  };

  const handleFinishSimulado = () => {
    if (!activeSimulado) return;
    setExamTimerRunning(false);
    const updatedSimulado: Simulado = {
      ...activeSimulado,
      status: 'finalizado',
      tempoGastoSegundos: examSeconds,
      finalizadoEm: hojeStr()
    };
    onUpdateSimulado(activeSimulado.id, {
      status: 'finalizado',
      tempoGastoSegundos: examSeconds,
      finalizadoEm: hojeStr()
    });

    const resumo = calcularResultadoSimulado(updatedSimulado);
    if (resumo.aprovadoCorte) {
      try {
        confetti({
          particleCount: 55,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch (_) {}
    }

    setConfirmFinish(false);
    setResultFilter(resumo.erros > 0 ? 'erros' : 'todas');
    setSyncFeedback(null);
    setSubView('resultado');
  };

  const handleRedoSimulado = (simulado: Simulado) => {
    const resetQuestoes = simulado.questoes.map((q) => ({
      ...q,
      respostaUsuario: null,
      riscadas: [],
      marcadaRevisao: false
    }));
    onUpdateSimulado(simulado.id, {
      status: 'em_andamento',
      tempoGastoSegundos: 0,
      finalizadoEm: undefined,
      questoes: resetQuestoes
    });
    setActiveSimuladoId(simulado.id);
    setCurrentIdx(0);
    setExamSeconds(0);
    setExamTimerRunning(true);
    setSubView('resolver');
  };

  const handleExportSimuladoJson = (simulado: Simulado) => {
    const blob = new Blob([JSON.stringify(simulado, null, 2)], {
      type: 'application/json;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${simulado.titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkSyncErrors = () => {
    if (!activeSimulado) return;
    const ids = Object.entries(selectedForCaderno)
      .filter(([, checked]) => checked)
      .map(([id]) => id);
    if (ids.length === 0) return;

    const addedCount = onSyncErrorsToCaderno(activeSimulado, ids, {
      origem: syncOrigem,
      prioridade: syncPrioridade
    });

    setSelectedForCaderno({});
    setSyncFeedback(
      addedCount > 0
        ? `${addedCount} ${addedCount === 1 ? 'questão cadastrada' : 'questões cadastradas'} automaticamente no Caderno de Erros.`
        : 'Todas as questões selecionadas já haviam sido enviadas ao Caderno de Erros.'
    );
  };

  const handleSingleSyncError = (questaoId: string) => {
    if (!activeSimulado) return;
    const addedCount = onSyncErrorsToCaderno(activeSimulado, [questaoId], {
      origem: syncOrigem,
      prioridade: syncPrioridade
    });
    if (addedCount > 0) {
      setSelectedForCaderno((prev) => {
        const next = { ...prev };
        delete next[questaoId];
        return next;
      });
      setSyncFeedback('Questão enviada ao Caderno de Erros.');
    }
  };

  // =========================================================================
  // VIEW 1: RESOLVER SIMULADO (MODO PROVA / FOLHA DE RESPOSTAS)
  // =========================================================================
  if (subView === 'resolver' && activeSimulado) {
    const questoes = activeSimulado.questoes;
    const safeIdx = Math.min(currentIdx, Math.max(0, questoes.length - 1));
    const currentQ = questoes[safeIdx];
    const respondidasCount = questoes.filter((q) => Boolean(q.respostaUsuario)).length;
    const faltamCount = questoes.length - respondidasCount;

    return (
      <div className="space-y-5">
        {/* Top Runner Bar */}
        <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setExamTimerRunning(false);
                onUpdateSimulado(activeSimulado.id, { tempoGastoSegundos: examSeconds });
                setSubView('lista');
              }}
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
              title="Salvar progresso e voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 truncate">
                {activeSimulado.titulo}
              </h2>
              <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500 mt-0.5">
                {activeSimulado.banca && (
                  <>
                    <span>{activeSimulado.banca}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>
                  {activeSimulado.modeloCorrecao === 'cebraspe_liquida'
                    ? 'Cebraspe (1 errada anula 1 certa)'
                    : 'Correção padrão'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {respondidasCount}/{questoes.length} respondidas
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
              <button
                type="button"
                onClick={() => setRunnerMode('prova')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  runnerMode === 'prova'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Modo Prova
              </button>
              <button
                type="button"
                onClick={() => setRunnerMode('gabarito_rapido')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  runnerMode === 'gabarito_rapido'
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Cartão-Resposta
              </button>
            </div>

            {/* Stopwatch */}
            <button
              type="button"
              onClick={() => setExamTimerRunning((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-mono font-semibold text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer tabular-nums whitespace-nowrap"
              title={examTimerRunning ? 'Pausar cronômetro da prova' : 'Retomar cronômetro da prova'}
            >
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              <span>{formatTimer(examSeconds)}</span>
            </button>

            {/* Finish Button */}
            {!confirmFinish ? (
              <button
                type="button"
                onClick={() => setConfirmFinish(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finalizar e Corrigir</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleFinishSimulado}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    Confirmar{faltamCount > 0 ? ` (${faltamCount} em branco)` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmFinish(false)}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  Voltar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* MODE A: FULL QUESTION BY QUESTION */}
        {runnerMode === 'prova' && currentQ && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Main Question Panel */}
            <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-5">
              {/* Question Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500">
                  <span className="font-mono font-bold text-zinc-900 tabular-nums">
                    Questão {currentQ.numero}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-zinc-700">{currentQ.materia}</span>
                  {currentQ.topico && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{currentQ.topico}</span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleFlag(currentQ.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    currentQ.marcadaRevisao
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{currentQ.marcadaRevisao ? 'Marcada para revisão' : 'Marcar revisão'}</span>
                </button>
              </div>

              {/* Statement */}
              <div className="text-[15px] leading-relaxed text-zinc-900 whitespace-pre-line font-serif">
                {currentQ.enunciado}
              </div>

              {/* Alternatives or Certo/Errado */}
              {isQuestaoCertoErrado(currentQ) ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  {(['CERTO', 'ERRADO'] as const).map((opt) => {
                    const isSelected = currentQ.respostaUsuario === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSetAnswer(currentQ.id, opt)}
                        className={`px-4 py-3 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50'
                        }`}
                      >
                        {opt === 'CERTO' ? 'Certo (C)' : 'Errado (E)'}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => handleSetAnswer(currentQ.id, null)}
                    className={`px-4 py-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      !currentQ.respostaUsuario
                        ? 'bg-zinc-100 border-zinc-300 text-zinc-800'
                        : 'bg-white border-zinc-200 text-zinc-500 hover:bg-zinc-50'
                    }`}
                  >
                    Deixar em branco
                  </button>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  {(currentQ.alternativas || []).map((alt) => {
                    const isSelected = currentQ.respostaUsuario === alt.letra;
                    const isStruck = (currentQ.riscadas || []).includes(alt.letra);
                    return (
                      <div
                        key={alt.letra}
                        className={`flex items-start gap-2 rounded-lg border transition-colors ${
                          isSelected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white border-zinc-200 hover:border-zinc-300 text-zinc-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSetAnswer(currentQ.id, alt.letra)}
                          className="flex-1 flex items-start gap-3 px-4 py-3 text-left cursor-pointer"
                        >
                          <span
                            className={`font-mono text-xs font-bold mt-0.5 shrink-0 ${
                              isSelected ? 'text-zinc-300' : 'text-zinc-500'
                            }`}
                          >
                            {alt.letra})
                          </span>
                          <span
                            className={`text-sm leading-relaxed ${
                              isStruck && !isSelected ? 'line-through opacity-45' : ''
                            }`}
                          >
                            {alt.texto}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStrike(currentQ.id, alt.letra)}
                          className={`p-2.5 m-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                            isSelected
                              ? 'text-zinc-400 hover:text-white'
                              : isStruck
                                ? 'text-zinc-800 bg-zinc-100'
                                : 'text-zinc-300 hover:text-zinc-600 hover:bg-zinc-50'
                          }`}
                          title={isStruck ? 'Restaurar alternativa' : 'Riscar alternativa eliminada'}
                          aria-label="Riscar alternativa"
                        >
                          <Slash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Navigation Footer */}
              <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>

                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  {safeIdx + 1} / {questoes.length}
                </span>

                <button
                  type="button"
                  disabled={safeIdx === questoes.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questoes.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Question Grid Navigator */}
            <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-900">Mapa da Prova</span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {respondidasCount}/{questoes.length}
                </span>
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-1.5 max-h-[360px] overflow-y-auto pr-0.5">
                {questoes.map((q, idx) => {
                  const isCurrent = idx === safeIdx;
                  const answered = Boolean(q.respostaUsuario);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`relative h-9 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer tabular-nums border ${
                        isCurrent
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : answered
                            ? 'bg-zinc-100 text-zinc-900 border-zinc-300 hover:border-zinc-500'
                            : 'bg-white text-zinc-500 border-zinc-200 hover:border-zinc-400'
                      }`}
                    >
                      {q.numero}
                      {q.marcadaRevisao && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
                <span>Preenchida: cinza</span>
                <span>Revisão: ponto âmbar</span>
              </div>
            </div>
          </div>
        )}

        {/* MODE B: CARTÃO-RESPOSTA RÁPIDO (FOR PAPER/PDF SOLVERS) */}
        {runnerMode === 'gabarito_rapido' && (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Cartão-Resposta Rápido
                </h3>
                <p className="text-xs text-zinc-500">
                  Ideal se você resolveu o simulado no papel ou PDF e quer lançar suas marcações para correção e envio dos erros.
                </p>
              </div>
            </div>

            <div className="divide-y divide-zinc-100">
              {questoes.map((q) => {
                const isCE = isQuestaoCertoErrado(q);
                const opts = isCE
                  ? ['CERTO', 'ERRADO']
                  : (q.alternativas || []).map((a) => a.letra);

                return (
                  <div
                    key={q.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-zinc-900 tabular-nums">
                          Q{String(q.numero).padStart(2, '0')}
                        </span>
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        <span className="font-medium text-zinc-700">{q.materia}</span>
                        {q.topico && (
                          <>
                            <span className="text-zinc-300" aria-hidden="true">·</span>
                            <span className="text-zinc-500 truncate">{q.topico}</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{q.enunciado}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opts.map((opt) => {
                        const selected = q.respostaUsuario === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleSetAnswer(q.id, opt)}
                            className={`min-w-[36px] h-8 px-2.5 rounded-lg font-mono text-xs font-bold border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-zinc-900 text-white border-zinc-900'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                            }`}
                          >
                            {opt === 'CERTO' ? 'C' : opt === 'ERRADO' ? 'E' : opt}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleSetAnswer(q.id, null)}
                        className={`h-8 px-2 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                          !q.respostaUsuario
                            ? 'bg-zinc-100 text-zinc-700 border-zinc-300'
                            : 'bg-white text-zinc-400 border-zinc-200 hover:text-zinc-700'
                        }`}
                        title="Deixar em branco"
                      >
                        Branco
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: RESULTADO, CORREÇÃO COMENTADA & CADASTRO AUTOMÁTICO DE ERROS
  // =========================================================================
  if (subView === 'resultado' && activeSimulado) {
    const resumo = calcularResultadoSimulado(activeSimulado);

    const questoesClassificadas = activeSimulado.questoes.map((q) => {
      const resp = q.respostaUsuario?.trim().toUpperCase() || '';
      const gab = normalizarGabaritoParaQuestao(q.gabarito, q.alternativas);
      const status: 'acerto' | 'erro' | 'branco' = !resp
        ? 'branco'
        : resp === gab
          ? 'acerto'
          : 'erro';
      return { q, resp, gab, status };
    });

    const filteredQuestoes = questoesClassificadas.filter((item) => {
      if (resultFilter === 'erros') return item.status === 'erro';
      if (resultFilter === 'branco') return item.status === 'branco';
      if (resultFilter === 'acertos') return item.status === 'acerto';
      return true;
    });

    const pendingErrorsCount = questoesClassificadas.filter(
      (i) =>
        !i.q.enviadoCadernoErros &&
        (i.status === 'erro' || (includeBrancoInSync && i.status === 'branco'))
    ).length;

    const selectedIdsCount = Object.values(selectedForCaderno).filter(Boolean).length;

    return (
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSubView('lista')}
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
              title="Voltar à lista de simulados"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 truncate">
                {activeSimulado.titulo}
              </h2>
              <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500">
                {activeSimulado.banca && (
                  <>
                    <span>{activeSimulado.banca}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{formatarDataBr(activeSimulado.finalizadoEm || activeSimulado.data)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeSimulado.modeloCorrecao === 'cebraspe_liquida'
                    ? 'Nota Líquida (Cebraspe)'
                    : 'Correção Padrão'}
                </span>
                {activeSimulado.tempoGastoSegundos ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Tempo: {formatTimer(activeSimulado.tempoGastoSegundos)}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleRedoSimulado(activeSimulado)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refazer</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportSimuladoJson(activeSimulado)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>
          </div>
        </div>

        {/* Unified Scoreboard Strip (single elevation, hairline dividers) */}
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-zinc-200/80">
            <div className="p-4 sm:p-5">
              <div className="text-xs text-zinc-500">Aproveitamento líquido</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                    resumo.aprovadoCorte === true
                      ? 'text-emerald-700'
                      : resumo.aprovadoCorte === false
                        ? 'text-rose-700'
                        : 'text-zinc-900'
                  }`}
                >
                  {resumo.pctLiquido}%
                </span>
                <span className="font-mono text-xs text-zinc-500 tabular-nums">
                  ({resumo.notaLiquida}/{resumo.notaMaxima} pts)
                </span>
              </div>
              {activeSimulado.notaCorteAlvo ? (
                <div className="text-xs text-zinc-500 mt-1">
                  Corte alvo: {activeSimulado.notaCorteAlvo}% —{' '}
                  <span
                    className={
                      resumo.aprovadoCorte
                        ? 'text-emerald-700 font-semibold'
                        : 'text-rose-700 font-semibold'
                    }
                  >
                    {resumo.aprovadoCorte ? 'Acima do corte' : 'Abaixo do corte'}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="p-4 sm:p-5">
              <div className="text-xs text-zinc-500">Acertos</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
                {resumo.acertos}
              </div>
              <div className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                {resumo.pctAcertos}% de acertos brutos
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="text-xs text-zinc-500">Erros</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-rose-700 tabular-nums">
                {resumo.erros}
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                {activeSimulado.modeloCorrecao === 'cebraspe_liquida'
                  ? `Anularam ${resumo.erros} acertos`
                  : 'Prontos para o Caderno de Erros'}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="text-xs text-zinc-500">Em branco</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-zinc-700 tabular-nums">
                {resumo.emBranco}
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                De {resumo.total} questões totais
              </div>
            </div>
          </div>
        </div>

        {/* Auto-Sync to Caderno de Erros Bar */}
        {(resumo.erros > 0 || resumo.emBranco > 0) && (
          <div className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <BookX className="w-4 h-4 text-rose-600" />
                  <span>Cadastro automático no Caderno de Erros</span>
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Envie automaticamente o enunciado, gabarito oficial e resolução comentada dos erros deste simulado para o seu Caderno de Erros.
                </p>
              </div>

              <button
                type="button"
                onClick={onNavigateToCadernoErros}
                className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                Abrir Caderno de Erros
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100">
              <div className="flex items-center gap-2 text-xs">
                <label className="text-zinc-500 font-medium">Origem padrão:</label>
                <select
                  value={syncOrigem}
                  onChange={(e) => setSyncOrigem(e.target.value as OrigemErro)}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-800 cursor-pointer"
                >
                  {ORIGEM_ERRO_ORDER.map((orig) => (
                    <option key={orig} value={orig}>
                      {ORIGEM_ERRO_CONFIG[orig].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="text-zinc-500 font-medium">Prioridade:</label>
                <select
                  value={syncPrioridade}
                  onChange={(e) => setSyncPrioridade(e.target.value as PrioridadeErro)}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs text-zinc-800 cursor-pointer"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
              </div>

              {resumo.emBranco > 0 && (
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBrancoInSync}
                    onChange={(e) => setIncludeBrancoInSync(e.target.checked)}
                    className="rounded border-zinc-300"
                  />
                  <span>Incluir {resumo.emBranco} em branco</span>
                </label>
              )}

              <button
                type="button"
                disabled={selectedIdsCount === 0}
                onClick={handleBulkSyncErrors}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookX className="w-3.5 h-3.5" />
                <span>
                  {selectedIdsCount > 0
                    ? `Cadastrar ${selectedIdsCount} ${selectedIdsCount === 1 ? 'erro' : 'erros'} no Caderno`
                    : pendingErrorsCount === 0
                      ? 'Erros já cadastrados'
                      : 'Selecione questões abaixo'}
                </span>
              </button>
            </div>

            {syncFeedback && (
              <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{syncFeedback}</span>
              </div>
            )}
          </div>
        )}

        {/* Subject Breakdown Table */}
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-100">
            <h3 className="text-sm font-semibold text-zinc-900">Desempenho por Matéria</h3>
          </div>
          <div className="divide-y divide-zinc-100">
            {resumo.porMateria.map((m) => {
              const cor = materiasCores[m.materia] || '#52525b';
              return (
                <div
                  key={m.materia}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cor }}
                    />
                    <span className="text-xs font-semibold text-zinc-900 truncate">
                      {m.materia}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono tabular-nums">
                      {m.acertos}C · {m.erros}E{m.emBranco > 0 ? ` · ${m.emBranco}B` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 sm:w-56">
                    <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          m.pct >= 70
                            ? 'bg-emerald-600'
                            : m.pct >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-600'
                        }`}
                        style={{ width: `${m.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold text-zinc-900 tabular-nums w-10 text-right">
                      {m.pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Question-by-Question Commented Review */}
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-zinc-900">
              Gabarito Comentado e Resoluções
            </h3>
            <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
              {(
                [
                  { id: 'erros', label: `Erros (${resumo.erros})` },
                  { id: 'branco', label: `Em branco (${resumo.emBranco})` },
                  { id: 'acertos', label: `Acertos (${resumo.acertos})` },
                  { id: 'todas', label: `Todas (${resumo.total})` }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setResultFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    resultFilter === tab.id
                      ? 'bg-white text-zinc-900 shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredQuestoes.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              Nenhuma questão neste filtro.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/80">
              {filteredQuestoes.map(({ q, resp, gab, status }) => {
                const isSelected = Boolean(selectedForCaderno[q.id]);
                return (
                  <div key={q.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center flex-wrap gap-2 text-xs">
                        {status !== 'acerto' && !q.enviadoCadernoErros && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) =>
                              setSelectedForCaderno((prev) => ({
                                ...prev,
                                [q.id]: e.target.checked
                              }))
                            }
                            className="rounded border-zinc-300 cursor-pointer"
                            aria-label={`Selecionar questão ${q.numero} para Caderno de Erros`}
                          />
                        )}
                        <span className="font-mono font-bold text-zinc-900 tabular-nums">
                          Questão {q.numero}
                        </span>
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        <span className="font-semibold text-zinc-700">{q.materia}</span>
                        {q.topico && (
                          <>
                            <span className="text-zinc-300" aria-hidden="true">·</span>
                            <span className="text-zinc-500">{q.topico}</span>
                          </>
                        )}
                        <span className="text-zinc-300" aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            status === 'acerto'
                              ? 'text-emerald-700'
                              : status === 'erro'
                                ? 'text-rose-700'
                                : 'text-zinc-500'
                          }`}
                        >
                          {status === 'acerto' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {status === 'erro' && <XCircle className="w-3.5 h-3.5" />}
                          {status === 'branco' && <MinusCircle className="w-3.5 h-3.5" />}
                          <span>
                            {status === 'acerto'
                              ? `Acerto (${gab})`
                              : status === 'erro'
                                ? `Você marcou ${resp} · Gabarito ${gab}`
                                : `Em branco · Gabarito ${gab}`}
                          </span>
                        </span>
                      </div>

                      <div>
                        {q.enviadoCadernoErros ? (
                          <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>No Caderno de Erros</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSingleSyncError(q.id)}
                            className="text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            + Enviar ao Caderno de Erros
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-zinc-900 font-serif leading-relaxed whitespace-pre-line">
                      {q.enunciado}
                    </p>

                    {q.alternativas && q.alternativas.length > 0 && (
                      <div className="space-y-1 text-xs pl-1">
                        {q.alternativas.map((alt) => {
                          const isGab = alt.letra === gab;
                          const isUserWrong = alt.letra === resp && resp !== gab;
                          return (
                            <div
                              key={alt.letra}
                              className={`px-2.5 py-1.5 rounded-md ${
                                isGab
                                  ? 'bg-emerald-50 text-emerald-900 font-medium'
                                  : isUserWrong
                                    ? 'bg-rose-50 text-rose-900'
                                    : 'text-zinc-600'
                              }`}
                            >
                              <span className="font-mono font-bold mr-2">{alt.letra})</span>
                              <span>{alt.texto}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(q.resolucao || q.fonte) && (
                      <div className="bg-zinc-50 border border-zinc-200/80 rounded-lg p-3.5 text-xs space-y-1.5">
                        {q.resolucao && (
                          <div>
                            <span className="font-semibold text-zinc-900">Resolução: </span>
                            <span className="text-zinc-700 leading-relaxed whitespace-pre-line">
                              {q.resolucao}
                            </span>
                          </div>
                        )}
                        {q.fonte && (
                          <div className="text-zinc-500">
                            <span className="font-semibold text-zinc-700">Fonte: </span>
                            <span>{q.fonte}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: LISTA DE SIMULADOS E EVOLUÇÃO DE NOTAS
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">Simulados Completos</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Importe provas em JSON ou Markdown com gabarito e resolução, simule o tempo real e registre automaticamente os erros no Caderno de Erros.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenImportModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Importar Simulado (JSON / MD)</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-zinc-200/80">
          <div className="p-4">
            <div className="text-xs text-zinc-500">Simulados finalizados</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
              {globalStats.finalizadosCount}
              <span className="text-xs font-normal text-zinc-400 ml-1">
                / {globalStats.totalSimulados}
              </span>
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Média líquida geral</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
              {globalStats.mediaPct !== null ? `${globalStats.mediaPct}%` : '—'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Melhor desempenho</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {globalStats.melhorPct !== null ? `${globalStats.melhorPct}%` : '—'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500">Questões em simulados</div>
            <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
              {globalStats.totalQuestoesResolvidas}
            </div>
          </div>
        </div>
      </div>

      {/* Score Evolution Chart (only when >= 2 finished exams) */}
      {globalStats.evolutionData.length >= 2 && (
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-zinc-500" />
                <span>Evolução da Nota Líquida</span>
              </h3>
              <p className="text-xs text-zinc-500">
                Comparação percentual das suas provas finalizadas frente à nota de corte alvo.
              </p>
            </div>
          </div>
          <div className="w-full h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={globalStats.evolutionData}
                margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                <XAxis dataKey="nome" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  stroke="#71717a"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'Nota líquida']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e4e4e7',
                    fontSize: '12px'
                  }}
                />
                <ReferenceLine y={75} stroke="#d4d4d8" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="nota"
                  stroke="#18181b"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#18181b' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* List of Simulados */}
      {simulados.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-3">
          <ListChecks className="w-8 h-8 text-zinc-300 mx-auto" />
          <div className="text-sm font-semibold text-zinc-900">
            Nenhum simulado cadastrado ainda
          </div>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Importe seu primeiro simulado em JSON ou Markdown com questões, gabarito e resolução. Ao concluir a prova, seus erros podem ser enviados automaticamente ao Caderno de Erros.
          </p>
          <button
            type="button"
            onClick={onOpenImportModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Importar primeiro simulado</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-200/80 overflow-hidden">
          {simulados.map((sim) => {
            const resumo = calcularResultadoSimulado(sim);
            const errosNaoEnviados = sim.questoes.filter((q) => {
              const resp = q.respostaUsuario?.trim().toUpperCase() || '';
              const gab = normalizarGabaritoParaQuestao(q.gabarito, q.alternativas);
              return Boolean(resp) && resp !== gab && !q.enviadoCadernoErros;
            }).length;

            return (
              <div
                key={sim.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-50/50 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500">
                    <span
                      className={`font-semibold ${
                        sim.status === 'finalizado'
                          ? 'text-emerald-700'
                          : sim.status === 'em_andamento'
                            ? 'text-amber-700'
                            : 'text-zinc-600'
                      }`}
                    >
                      {sim.status === 'finalizado'
                        ? 'Finalizado'
                        : sim.status === 'em_andamento'
                          ? 'Em andamento'
                          : 'Não iniciado'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatarDataBr(sim.data)}</span>
                    {sim.banca && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sim.banca}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{sim.questoes.length} questões</span>
                    {sim.modeloCorrecao === 'cebraspe_liquida' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Cebraspe líquida</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-[15px] font-bold text-zinc-900 truncate">
                    {sim.titulo}
                  </h3>

                  {sim.status === 'finalizado' && (
                    <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-500 font-mono tabular-nums">
                      <span
                        className={`font-bold ${
                          resumo.aprovadoCorte === true
                            ? 'text-emerald-700'
                            : resumo.aprovadoCorte === false
                              ? 'text-rose-700'
                              : 'text-zinc-900'
                        }`}
                      >
                        Nota líquida: {resumo.pctLiquido}% ({resumo.notaLiquida}/{resumo.notaMaxima})
                      </span>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span>
                        {resumo.acertos} acertos / {resumo.erros} erros
                      </span>
                      {errosNaoEnviados > 0 && (
                        <>
                          <span className="text-zinc-300" aria-hidden="true">·</span>
                          <span className="text-rose-700 font-sans font-medium">
                            {errosNaoEnviados} {errosNaoEnviados === 1 ? 'erro pendente' : 'erros pendentes'} para o Caderno
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {sim.status === 'finalizado' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenResults(sim)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Ver Correção & Erros</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenRunner(sim, 'prova')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {sim.status === 'em_andamento' ? 'Continuar Prova' : 'Iniciar Simulado'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRunner(sim, 'gabarito_rapido')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap"
                        title="Lançar respostas rapidamente a partir do papel/PDF"
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        <span>Cartão-Resposta</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (deleteArmedId === sim.id) {
                        onDeleteSimulado(sim.id);
                        setDeleteArmedId(null);
                      } else {
                        setDeleteArmedId(sim.id);
                        setTimeout(() => setDeleteArmedId(null), 3500);
                      }
                    }}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      deleteArmedId === sim.id
                        ? 'bg-rose-600 text-white'
                        : 'text-zinc-400 hover:text-rose-600 hover:bg-zinc-100'
                    }`}
                    title={deleteArmedId === sim.id ? 'Clique novamente para excluir' : 'Excluir simulado'}
                    aria-label="Excluir simulado"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
