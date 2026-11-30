import React, { useState, useMemo, useEffect } from 'react';
import {
  PontoEstudo,
  TipoEstudo,
  BateriaQuestoes,
  RevisaoAgendada,
  TipoRevisaoEspacada
} from '../../types';
import {
  formatarDataBr,
  hojeStr,
  calcularPercentualAcerto,
  calcularDificuldadeAutomatica,
  getDificuldadeInfo,
  addDays,
  uid,
  calcularEvolucaoQuestoes,
  calcularStatusRevisao,
  REVISOES_ESPACADAS_CONFIG,
  getTipoEstudoConfig
} from '../../utils/helpers';
import {
  X,
  Check,
  Play,
  Edit3,
  Trash2,
  Copy,
  Layers,
  Calendar,
  BookOpen,
  Scale,
  Landmark,
  FileText,
  ListChecks,
  TrendingUp,
  RotateCcw,
  Plus,
  CalendarClock,
  BookX
} from 'lucide-react';

export type DetailDrawerTab = 'resumo' | 'checklist' | 'questoes' | 'revisoes';

interface DetailPontoModalProps {
  isOpen: boolean;
  onClose: () => void;
  ponto: PontoEstudo | null;
  materiaCor: string;
  initialTab?: DetailDrawerTab;
  onUpdatePonto: (id: string, updated: Partial<PontoEstudo>) => void;
  onDeletePonto: (id: string) => void;
  onEditPonto: (ponto: PontoEstudo) => void;
  onDuplicatePonto?: (ponto: PontoEstudo) => void;
  onSplitPonto?: (ponto: PontoEstudo) => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
  onRegisterErrorForPonto?: (ponto: PontoEstudo) => void;
}

export const DetailPontoModal: React.FC<DetailPontoModalProps> = ({
  isOpen,
  onClose,
  ponto,
  materiaCor,
  initialTab = 'resumo',
  onUpdatePonto,
  onDeletePonto,
  onEditPonto,
  onDuplicatePonto,
  onSplitPonto,
  onStartFocus,
  onRegisterErrorForPonto
}) => {
  const [activeTab, setActiveTab] = useState<DetailDrawerTab>(initialTab);
  const [copiedNote, setCopiedNote] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);

  // New question batch form state
  const [isAddingNewBatch, setIsAddingNewBatch] = useState(false);
  const [newBatchAcertos, setNewBatchAcertos] = useState<number | ''>('');
  const [newBatchTotal, setNewBatchTotal] = useState<number | ''>('');
  const [newBatchData, setNewBatchData] = useState<string>(hojeStr());
  const [newBatchTipo, setNewBatchTipo] = useState<string>('');
  const [newBatchNotas, setNewBatchNotas] = useState<string>('');

  // Spaced repetition custom date
  const [isAddingCustomRevision, setIsAddingCustomRevision] = useState(false);
  const [customRevisionDate, setCustomRevisionDate] = useState<string>(addDays(hojeStr(), 14));

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setDeleteArmed(false);
      setIsAddingNewBatch(false);
      setIsAddingCustomRevision(false);
    }
  }, [isOpen, initialTab, ponto?.id]);

  // Escape key to close drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const hoje = hojeStr();

  const historicoQuestoes = useMemo<BateriaQuestoes[]>(() => {
    if (!ponto) return [];
    if (ponto.historicoQuestoes && ponto.historicoQuestoes.length > 0) {
      return ponto.historicoQuestoes;
    }
    if (ponto.qFeitas && ponto.qTotal && Number(ponto.qTotal) > 0) {
      const acertos =
        typeof ponto.qAcertos === 'number'
          ? ponto.qAcertos
          : parseInt(String(ponto.qAcertos), 10) || 0;
      const total =
        typeof ponto.qTotal === 'number'
          ? ponto.qTotal
          : parseInt(String(ponto.qTotal), 10) || 1;
      const pct = Math.round((Math.min(acertos, total) / total) * 100);
      return [
        {
          id: 'initial-' + ponto.id,
          data: ponto.data || hoje,
          qAcertos: acertos,
          qTotal: total,
          pct,
          dif: ponto.dif || calcularDificuldadeAutomatica(ponto),
          tipo: '1ª Bateria (Base)',
          createdAt: ponto.createdAt || Date.now()
        }
      ];
    }
    return [];
  }, [ponto, hoje]);

  const evolucao = useMemo(() => calcularEvolucaoQuestoes(historicoQuestoes), [historicoQuestoes]);

  if (!isOpen || !ponto) return null;

  const revisoesEspacadas = ponto.revisoesEspacadas || [];
  const subTopicos = ponto.subTopicos || [];
  const pctAcerto = calcularPercentualAcerto(ponto);
  const difAuto = calcularDificuldadeAutomatica(ponto);
  const difInfo = getDificuldadeInfo(difAuto);
  const tipoCfg = getTipoEstudoConfig(ponto.tipoEstudo);

  const handleUpdate = (updated: Partial<PontoEstudo>) => {
    onUpdatePonto(ponto.id, updated);
  };

  const handleCopyNote = () => {
    if (!ponto.notas) return;
    navigator.clipboard.writeText(ponto.notas);
    setCopiedNote(true);
    setTimeout(() => setCopiedNote(false), 2000);
  };

  const handleDeleteClick = () => {
    if (deleteArmed) {
      onDeletePonto(ponto.id);
      onClose();
    } else {
      setDeleteArmed(true);
      setTimeout(() => setDeleteArmed(false), 3500);
    }
  };

  const handleSaveNewBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const acertos =
      typeof newBatchAcertos === 'number'
        ? newBatchAcertos
        : parseInt(String(newBatchAcertos), 10) || 0;
    const total =
      typeof newBatchTotal === 'number'
        ? newBatchTotal
        : parseInt(String(newBatchTotal), 10) || 0;
    if (total <= 0) return;

    const acertosReal = Math.min(acertos, total);
    const pct = Math.round((acertosReal / total) * 100);
    const dif = calcularDificuldadeAutomatica({ qAcertos: acertosReal, qTotal: total });

    const novaBateria: BateriaQuestoes = {
      id: uid(),
      data: newBatchData || hoje,
      qAcertos: acertosReal,
      qTotal: total,
      pct,
      dif,
      tipo: newBatchTipo.trim() || `Bateria #${historicoQuestoes.length + 1}`,
      notas: newBatchNotas.trim() || undefined,
      createdAt: Date.now()
    };

    const nextHistorico = [...historicoQuestoes, novaBateria];
    handleUpdate({
      historicoQuestoes: nextHistorico,
      qAcertos: acertosReal,
      qTotal: total,
      qFeitas: true,
      dif,
      updatedAt: Date.now()
    });

    setNewBatchAcertos('');
    setNewBatchTotal('');
    setNewBatchTipo('');
    setNewBatchNotas('');
    setIsAddingNewBatch(false);
  };

  const handleDeleteBatch = (batchId: string) => {
    const nextHistorico = historicoQuestoes.filter((b) => b.id !== batchId);
    if (nextHistorico.length === 0) {
      handleUpdate({
        historicoQuestoes: [],
        qAcertos: '',
        qTotal: '',
        qFeitas: false,
        dif: null,
        updatedAt: Date.now()
      });
    } else {
      const last = nextHistorico[nextHistorico.length - 1];
      handleUpdate({
        historicoQuestoes: nextHistorico,
        qAcertos: last.qAcertos,
        qTotal: last.qTotal,
        qFeitas: true,
        dif: last.dif || calcularDificuldadeAutomatica(last),
        updatedAt: Date.now()
      });
    }
  };

  const handleToggleSpacedReview = (tipo: TipoRevisaoEspacada) => {
    const existing = revisoesEspacadas.find((r) => r.tipo === tipo);
    if (existing) {
      const nextConcluida = !existing.concluida;
      const nextList = revisoesEspacadas.map((r) =>
        r.id === existing.id
          ? { ...r, concluida: nextConcluida, concluidaEm: nextConcluida ? hoje : undefined }
          : r
      );
      handleUpdate({ revisoesEspacadas: nextList, updatedAt: Date.now() });
    } else {
      const config = REVISOES_ESPACADAS_CONFIG[tipo];
      const baseDate = ponto.data || hoje;
      const nova: RevisaoAgendada = {
        id: uid(),
        tipo,
        dataPrevista: addDays(baseDate, config.dias),
        concluida: false,
        createdAt: Date.now()
      };
      handleUpdate({
        revisoesEspacadas: [...revisoesEspacadas, nova],
        updatedAt: Date.now()
      });
    }
  };

  const handleScheduleFullCycle = () => {
    const baseDate = ponto.data || hoje;
    const tipos: TipoRevisaoEspacada[] = ['24h', '7d', '30d', '60d'];
    const existingTipos = new Set(revisoesEspacadas.map((r) => r.tipo));
    const novos: RevisaoAgendada[] = [];

    tipos.forEach((t) => {
      if (!existingTipos.has(t)) {
        const config = REVISOES_ESPACADAS_CONFIG[t];
        novos.push({
          id: uid(),
          tipo: t,
          dataPrevista: addDays(baseDate, config.dias),
          concluida: false,
          createdAt: Date.now()
        });
      }
    });

    handleUpdate({
      revisoesEspacadas: [...revisoesEspacadas, ...novos],
      updatedAt: Date.now()
    });
  };

  const handleRemoveSpacedReview = (id: string) => {
    handleUpdate({
      revisoesEspacadas: revisoesEspacadas.filter((r) => r.id !== id),
      updatedAt: Date.now()
    });
  };

  const handleAddCustomSpacedReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customRevisionDate) return;
    const nova: RevisaoAgendada = {
      id: uid(),
      tipo: 'personalizada',
      dataPrevista: customRevisionDate,
      concluida: false,
      createdAt: Date.now()
    };
    handleUpdate({
      revisoesEspacadas: [...revisoesEspacadas, nova],
      updatedAt: Date.now()
    });
    setIsAddingCustomRevision(false);
  };

  const doneChecklist = subTopicos.filter((s) => s.concluido).length;
  const doneReviews = revisoesEspacadas.filter((r) => r.concluida).length;

  const tabs: Array<{
    id: DetailDrawerTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: string;
  }> = [
    { id: 'resumo', label: 'Resumo', icon: FileText },
    {
      id: 'checklist',
      label: 'Checklist',
      icon: ListChecks,
      count: subTopicos.length > 0 ? `${doneChecklist}/${subTopicos.length}` : undefined
    },
    {
      id: 'questoes',
      label: 'Questões',
      icon: TrendingUp,
      count: pctAcerto !== null ? `${pctAcerto}%` : undefined
    },
    {
      id: 'revisoes',
      label: 'Revisões',
      icon: RotateCcw,
      count: revisoesEspacadas.length > 0 ? `${doneReviews}/${revisoesEspacadas.length}` : undefined
    }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={ponto.titulo}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
      >
        {/* Top Drawer Bar */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 bg-zinc-50/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs text-zinc-600">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: materiaCor || '#8C1C2C' }}
            />
            <span className="font-semibold text-zinc-800 truncate">{ponto.materia}</span>
            {typeof ponto.ordem === 'number' && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="font-mono text-zinc-500 tabular-nums">#{ponto.ordem}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditPonto(ponto);
              }}
              className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors cursor-pointer"
              title="Editar informações completas"
            >
              <Edit3 className="w-4 h-4" />
            </button>

            {onSplitPonto && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSplitPonto(ponto);
                }}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors cursor-pointer"
                title="Dividir assunto em sessões"
              >
                <Layers className="w-4 h-4" />
              </button>
            )}

            {onDuplicatePonto && (
              <button
                type="button"
                onClick={() => {
                  onDuplicatePonto(ponto);
                  onClose();
                }}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors cursor-pointer"
                title="Duplicar como revisão (+7 dias)"
              >
                <Copy className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleDeleteClick}
              className={`px-2 py-1.5 rounded-md transition-colors cursor-pointer text-xs font-semibold ${
                deleteArmed
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'text-zinc-500 hover:text-rose-600 hover:bg-rose-50'
              }`}
              title={deleteArmed ? 'Clique novamente para excluir' : 'Excluir ponto'}
            >
              {deleteArmed ? 'Confirmar?' : <Trash2 className="w-4 h-4" />}
            </button>

            <div className="w-px h-4 bg-zinc-200 mx-1" />

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors cursor-pointer"
              aria-label="Fechar painel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Title & Primary Controls */}
        <div className="px-5 py-4 border-b border-zinc-200 space-y-3.5 shrink-0 bg-white">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-zinc-900 leading-snug tracking-tight">
            {ponto.titulo}
          </h2>

          {/* Primary Actions Row */}
          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleUpdate({ lido: !ponto.lido })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                ponto.lido
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-zinc-900 hover:bg-black text-white'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{ponto.lido ? 'Estudado' : 'Marcar como estudado'}</span>
            </button>

            {onStartFocus && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartFocus(ponto);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-amber-600 text-amber-600" />
                <span>Iniciar Foco</span>
              </button>
            )}
          </div>

          {/* Quick Inline Properties: Date & Study Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <label className="flex items-center gap-2 text-xs text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-zinc-500 shrink-0">Data:</span>
              <input
                type="date"
                value={ponto.data || ''}
                onChange={(e) => handleUpdate({ data: e.target.value })}
                className="flex-1 min-w-0 bg-transparent border-0 text-xs font-mono font-medium text-zinc-900 focus:outline-hidden"
              />
            </label>

            <div className="flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-lg p-1">
              {(
                [
                  { id: 'doutrina', label: 'Doutrina', icon: BookOpen },
                  { id: 'lei_seca', label: 'Lei Seca', icon: Scale },
                  { id: 'jurisprudencia', label: 'Juris.', icon: Landmark }
                ] as Array<{ id: TipoEstudo; label: string; icon: React.FC<{ className?: string }> }>
              ).map((opt) => {
                const Icon = opt.icon;
                const active = (ponto.tipoEstudo || 'doutrina') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleUpdate({ tipoEstudo: opt.id })}
                    className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-zinc-900 font-semibold shadow-2xs border border-zinc-200'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                    title={`Tipo: ${tipoCfg.label}`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Drawer Tabs */}
        <div className="px-5 border-b border-zinc-200 flex items-center gap-4 bg-zinc-50/40 shrink-0 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-xs font-semibold flex items-center gap-1.5 relative whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-zinc-900 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-zinc-900'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count && (
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: RESUMO & ANOTAÇÕES */}
          {activeTab === 'resumo' && (
            <div className="space-y-4">
              {(ponto.artigosLei || ponto.jurisprudenciaRef) && (
                <div className="space-y-2 pb-3 border-b border-zinc-100 text-xs">
                  {ponto.artigosLei && (
                    <div>
                      <span className="text-zinc-500 font-medium">Artigos / Legislação: </span>
                      <span className="font-serif text-zinc-800">{ponto.artigosLei}</span>
                    </div>
                  )}
                  {ponto.jurisprudenciaRef && (
                    <div>
                      <span className="text-zinc-500 font-medium">Jurisprudência: </span>
                      <span className="font-serif text-zinc-800">{ponto.jurisprudenciaRef}</span>
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700">
                    Anotações e Resumo
                  </label>
                  {ponto.notas && (
                    <button
                      type="button"
                      onClick={handleCopyNote}
                      className="text-xs text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedNote ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedNote ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  )}
                </div>
                <textarea
                  value={ponto.notas || ''}
                  onChange={(e) => handleUpdate({ notas: e.target.value })}
                  placeholder="Escreva resumos, pontos de atenção, artigos-chave ou pegadinhas de banca..."
                  rows={10}
                  className="w-full text-sm p-3 bg-zinc-50 border border-zinc-200 rounded-lg font-serif text-zinc-800 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900 focus:bg-white transition-colors resize-y leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* TAB 2: CHECKLIST */}
          {activeTab === 'checklist' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700">Sub-tópicos do assunto</span>
                {subTopicos.length > 0 && (
                  <span className="text-xs font-mono text-zinc-500 tabular-nums">
                    {doneChecklist}/{subTopicos.length} (
                    {Math.round((doneChecklist / subTopicos.length) * 100)}%)
                  </span>
                )}
              </div>

              {subTopicos.length > 0 && (
                <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${(doneChecklist / subTopicos.length) * 100}%` }}
                  />
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const input = form.elements.namedItem('newSubtask') as HTMLInputElement;
                  const title = input.value.trim();
                  if (!title) return;
                  const newSub = {
                    id: Math.random().toString(36).slice(2, 9),
                    titulo: title,
                    concluido: false
                  };
                  handleUpdate({ subTopicos: [...subTopicos, newSub] });
                  input.value = '';
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  name="newSubtask"
                  placeholder="Adicionar tarefa (ex: Ler PDF, Resolver 20 questões...)"
                  className="flex-1 text-xs px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900 focus:bg-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-zinc-900 text-white text-xs font-semibold rounded-lg hover:bg-black transition-colors cursor-pointer shrink-0"
                >
                  Adicionar
                </button>
              </form>

              {subTopicos.length > 0 ? (
                <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden bg-white">
                  {subTopicos.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-zinc-50 transition-colors"
                    >
                      <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={st.concluido}
                          onChange={() => {
                            const updatedList = subTopicos.map((item) =>
                              item.id === st.id ? { ...item, concluido: !item.concluido } : item
                            );
                            handleUpdate({ subTopicos: updatedList });
                          }}
                          className="w-4 h-4 rounded-xs border-zinc-300 text-zinc-900 cursor-pointer"
                        />
                        <span
                          className={`text-sm text-zinc-800 ${
                            st.concluido ? 'line-through text-zinc-400' : ''
                          }`}
                        >
                          {st.titulo}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate({ subTopicos: subTopicos.filter((item) => item.id !== st.id) })
                        }
                        className="p-1 text-zinc-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                        title="Remover sub-tópico"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 border border-dashed border-zinc-200 rounded-lg">
                  <p className="text-xs text-zinc-500">
                    Nenhum sub-tópico cadastrado. Divida o assunto em pequenas etapas acima.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: QUESTÕES & EVOLUÇÃO */}
          {activeTab === 'questoes' && (
            <div className="space-y-5">
              {/* Quick Score Input */}
              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-800">Desempenho atual</span>
                  {pctAcerto !== null && (
                    <span className={`text-xs font-semibold tabular-nums ${difInfo.badgeText}`}>
                      {pctAcerto}% · {difInfo.label}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Acertos
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Ex: 16"
                      value={ponto.qAcertos}
                      onChange={(e) => {
                        const val =
                          e.target.value === ''
                            ? ''
                            : Math.max(0, parseInt(e.target.value, 10) || 0);
                        const newDif = calcularDificuldadeAutomatica({
                          qAcertos: val,
                          qTotal: ponto.qTotal
                        });
                        handleUpdate({ qAcertos: val, qFeitas: true, dif: newDif });
                      }}
                      className="w-full px-3 py-1.5 text-sm font-mono font-semibold bg-white border border-zinc-200 rounded-md focus:outline-hidden focus:border-zinc-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Total de questões
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Ex: 20"
                      value={ponto.qTotal}
                      onChange={(e) => {
                        const val =
                          e.target.value === ''
                            ? ''
                            : Math.max(0, parseInt(e.target.value, 10) || 0);
                        const newDif = calcularDificuldadeAutomatica({
                          qAcertos: ponto.qAcertos,
                          qTotal: val
                        });
                        handleUpdate({ qTotal: val, qFeitas: true, dif: newDif });
                      }}
                      className="w-full px-3 py-1.5 text-sm font-mono font-semibold bg-white border border-zinc-200 rounded-md focus:outline-hidden focus:border-zinc-900 tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Historical Batches Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-800">
                      Histórico de baterias
                    </h3>
                    {evolucao.mediaGeral !== null && (
                      <p className="text-[11px] text-zinc-500 font-mono tabular-nums mt-0.5">
                        Média geral: {evolucao.mediaGeral}% ({evolucao.totalAcertos}/
                        {evolucao.totalQuestoes})
                        {evolucao.totalBaterias > 1 && evolucao.delta !== null
                          ? ` · Evolução ${evolucao.delta > 0 ? `+${evolucao.delta}%` : `${evolucao.delta}%`}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onRegisterErrorForPonto && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onRegisterErrorForPonto(ponto);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:text-zinc-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        title="Registrar questão errada no Caderno de Erros"
                      >
                        <BookX className="w-3.5 h-3.5" />
                        <span>Registrar erro</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsAddingNewBatch((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAddingNewBatch ? 'Fechar' : 'Nova bateria'}</span>
                    </button>
                  </div>
                </div>

                {isAddingNewBatch && (
                  <form
                    onSubmit={handleSaveNewBatch}
                    className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Acertos
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          placeholder="16"
                          value={newBatchAcertos}
                          onChange={(e) =>
                            setNewBatchAcertos(
                              e.target.value === ''
                                ? ''
                                : Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold bg-white border border-zinc-200 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Total
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          placeholder="20"
                          value={newBatchTotal}
                          onChange={(e) =>
                            setNewBatchTotal(
                              e.target.value === ''
                                ? ''
                                : Math.max(1, parseInt(e.target.value, 10) || 1)
                            )
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold bg-white border border-zinc-200 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Data
                        </label>
                        <input
                          type="date"
                          value={newBatchData}
                          onChange={(e) => setNewBatchData(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Contexto
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Revisão R7d, Simulado"
                          value={newBatchTipo}
                          onChange={(e) => setNewBatchTipo(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="Observação opcional (ex: revisar art. 205)"
                      value={newBatchNotas}
                      onChange={(e) => setNewBatchNotas(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsAddingNewBatch(false)}
                        className="px-3 py-1.5 text-xs text-zinc-600 hover:text-zinc-900 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-md hover:bg-black cursor-pointer"
                      >
                        Salvar bateria
                      </button>
                    </div>
                  </form>
                )}

                {historicoQuestoes.length > 0 ? (
                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg overflow-hidden bg-white">
                    {historicoQuestoes.map((b, idx) => {
                      const info = getDificuldadeInfo(b.dif || calcularDificuldadeAutomatica(b));
                      return (
                        <div
                          key={b.id || idx}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5 text-xs">
                              <span className="font-mono font-bold text-zinc-900 tabular-nums">
                                {b.qAcertos}/{b.qTotal} ({b.pct}%)
                              </span>
                              <span className="text-zinc-300">·</span>
                              <span className={`font-medium ${info.badgeText}`}>{info.label}</span>
                              <span className="text-zinc-300">·</span>
                              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                                {formatarDataBr(b.data)}
                              </span>
                            </div>
                            {(b.tipo || b.notas) && (
                              <p className="text-xs text-zinc-500 mt-0.5 truncate">
                                {b.tipo ? <span className="font-medium text-zinc-700">{b.tipo}</span> : null}
                                {b.tipo && b.notas ? ' — ' : ''}
                                {b.notas}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteBatch(b.id)}
                            className="p-1 text-zinc-400 hover:text-rose-600 rounded transition-colors cursor-pointer shrink-0"
                            title="Remover bateria"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6 border border-dashed border-zinc-200 rounded-lg">
                    <p className="text-xs text-zinc-500">
                      Nenhuma bateria registrada no histórico.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: REVISÃO ESPAÇADA */}
          {activeTab === 'revisoes' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-800">
                    Régua de repetição espaçada
                  </h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    As revisões aparecem automaticamente na aba Revisões na data prevista.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleScheduleFullCycle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Agendar ciclo completo</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(['24h', '7d', '30d', '60d'] as TipoRevisaoEspacada[]).map((tipo) => {
                  const config = REVISOES_ESPACADAS_CONFIG[tipo];
                  const existing = revisoesEspacadas.find((r) => r.tipo === tipo);

                  if (existing) {
                    const statusInfo = calcularStatusRevisao(existing);
                    return (
                      <div
                        key={tipo}
                        className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                          existing.concluida
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : statusInfo.status === 'atrasada'
                              ? 'bg-rose-50/50 border-rose-200'
                              : statusInfo.status === 'hoje'
                                ? 'bg-amber-50/60 border-amber-300'
                                : 'bg-white border-zinc-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-zinc-900">
                            {config.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSpacedReview(existing.id)}
                            className="p-0.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                            title="Remover revisão"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-xs font-mono text-zinc-600 tabular-nums">
                          {formatarDataBr(existing.dataPrevista)}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-medium text-zinc-600 truncate">
                            {statusInfo.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleSpacedReview(tipo)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                              existing.concluida
                                ? 'bg-emerald-700 text-white'
                                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800'
                            }`}
                          >
                            {existing.concluida ? 'Feita' : 'Concluir'}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  const previewDate = addDays(ponto.data || hoje, config.dias);
                  return (
                    <div
                      key={tipo}
                      className="p-3 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/40 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-zinc-700">
                          {config.label}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">+{config.dias}d</span>
                      </div>
                      <div className="text-xs font-mono text-zinc-500 tabular-nums">
                        {formatarDataBr(previewDate)}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleSpacedReview(tipo)}
                        className="w-full py-1.5 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-md transition-colors cursor-pointer"
                      >
                        Agendar
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Custom scheduled revisions list */}
              {revisoesEspacadas.filter((r) => r.tipo === 'personalizada').length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-xs font-semibold text-zinc-700">
                    Revisões personalizadas
                  </span>
                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg bg-white">
                    {revisoesEspacadas
                      .filter((r) => r.tipo === 'personalizada')
                      .map((rev) => (
                        <div
                          key={rev.id}
                          className="flex items-center justify-between px-3 py-2 text-xs"
                        >
                          <span className="font-mono text-zinc-700 tabular-nums">
                            {formatarDataBr(rev.dataPrevista)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const nextList = revisoesEspacadas.map((r) =>
                                  r.id === rev.id
                                    ? {
                                        ...r,
                                        concluida: !r.concluida,
                                        concluidaEm: !r.concluida ? hoje : undefined
                                      }
                                    : r
                                );
                                handleUpdate({ revisoesEspacadas: nextList });
                              }}
                              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                rev.concluida
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                              }`}
                            >
                              {rev.concluida ? 'Feita' : 'Concluir'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSpacedReview(rev.id)}
                              className="p-1 text-zinc-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Custom Date Trigger */}
              <div className="pt-1">
                {!isAddingCustomRevision ? (
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomRevision(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agendar data personalizada</span>
                  </button>
                ) : (
                  <form
                    onSubmit={handleAddCustomSpacedReview}
                    className="flex items-center gap-2 flex-wrap bg-zinc-50 p-2.5 rounded-lg border border-zinc-200"
                  >
                    <input
                      type="date"
                      required
                      value={customRevisionDate}
                      onChange={(e) => setCustomRevisionDate(e.target.value)}
                      className="text-xs bg-white border border-zinc-200 rounded px-2 py-1"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 text-xs font-semibold bg-zinc-900 text-white rounded hover:bg-black cursor-pointer"
                    >
                      Agendar
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingCustomRevision(false)}
                      className="px-2 py-1 text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
