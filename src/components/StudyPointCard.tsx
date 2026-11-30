import React, { useState, useMemo } from 'react';
import { PontoEstudo } from '../types';
import {
  hojeStr,
  calcularPercentualAcerto,
  calcularDificuldadeAutomatica,
  getDificuldadeInfo,
  getTipoEstudoConfig
} from '../utils/helpers';
import {
  Check,
  Play,
  GripVertical,
  MoreHorizontal,
  Edit3,
  Trash2,
  Copy,
  Layers,
  Calendar,
  ChevronUp,
  ChevronDown,
  FileText,
  Target
} from 'lucide-react';
import { DetailDrawerTab } from './modals/DetailPontoModal';

interface StudyPointCardProps {
  ponto: PontoEstudo;
  materiaCor: string;
  onUpdate: (updated: Partial<PontoEstudo>) => void;
  onDelete: () => void;
  onEdit: () => void;
  onOpenDetail?: (tab?: DetailDrawerTab) => void;
  overrideDate?: string;
  onDuplicate?: () => void;
  onSplit?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onStartFocus?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  dragHandleProps?: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
  };
}

export const StudyPointCard: React.FC<StudyPointCardProps> = ({
  ponto,
  materiaCor,
  onUpdate,
  onDelete,
  onEdit,
  onOpenDetail,
  overrideDate,
  onDuplicate,
  onSplit,
  onMoveUp,
  onMoveDown,
  onStartFocus,
  draggable,
  onDragStart,
  onDragOver,
  onDragEnd,
  dragHandleProps
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isChangingDate, setIsChangingDate] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);

  const hoje = hojeStr();
  const displayDate = overrideDate || ponto.data;
  const isHoje = displayDate === hoje;
  const isConcluido = ponto.lido && ponto.qFeitas;

  const pctAcerto = calcularPercentualAcerto(ponto);
  const difAuto = calcularDificuldadeAutomatica(ponto);
  const difInfo = getDificuldadeInfo(difAuto);
  const tipoCfg = useMemo(() => getTipoEstudoConfig(ponto.tipoEstudo), [ponto.tipoEstudo]);

  const revisoesEspacadas = ponto.revisoesEspacadas || [];
  const subTopicos = ponto.subTopicos || [];
  const doneSub = subTopicos.filter((s) => s.concluido).length;
  const doneRev = revisoesEspacadas.filter((r) => r.concluida).length;
  const hasQuestionsDone = Boolean(ponto.qFeitas && ponto.qTotal && Number(ponto.qTotal) > 0);
  const hasNotes = Boolean(ponto.notas || ponto.artigosLei || ponto.jurisprudenciaRef);

  const getDayInfo = (dateStr: string) => {
    if (!dateStr) return { weekday: '—', dayMonth: '—' };
    const parts = dateStr.split('-');
    if (parts.length < 3) return { weekday: '—', dayMonth: '—' };
    const d = new Date(
      parseInt(parts[0], 10),
      parseInt(parts[1], 10) - 1,
      parseInt(parts[2], 10),
      12,
      0,
      0
    );
    const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    return {
      weekday: weekdays[d.getDay()],
      dayMonth: `${parts[2]}/${parts[1]}`
    };
  };

  const getPartString = () => {
    if (!ponto.datas || ponto.datas.length <= 1) return '';
    const dateToFind = overrideDate || ponto.data;
    const idx = ponto.datas.indexOf(dateToFind);
    return idx !== -1 ? `${idx + 1}/${ponto.datas.length}` : '';
  };

  const dayInfo = getDayInfo(displayDate);
  const partStr = getPartString();

  const toggleMainCheck = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdate({ lido: !ponto.lido });
  };

  const handleOpenDetail = (tab: DetailDrawerTab = 'resumo') => {
    if (onOpenDetail) {
      onOpenDetail(tab);
    } else {
      onEdit();
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (deleteArmed) {
      setIsMenuOpen(false);
      onDelete();
    } else {
      setDeleteArmed(true);
      setTimeout(() => setDeleteArmed(false), 3500);
    }
  };

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      className={`group relative px-4 sm:px-5 py-3 transition-colors border-b border-zinc-200/70 last:border-b-0 ${
        isConcluido ? 'bg-zinc-50/60' : 'bg-white hover:bg-zinc-50/70'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Optional Drag Handle */}
        {dragHandleProps && (
          <div
            {...dragHandleProps}
            onClick={(e) => e.stopPropagation()}
            className="p-1 -ml-1.5 cursor-grab active:cursor-grabbing text-zinc-300 hover:text-zinc-600 rounded transition-colors shrink-0 mt-0.5"
            title="Arrastar para reordenar"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        )}

        {/* Compact Date Column */}
        <div className="w-12 shrink-0 pt-0.5 text-left">
          {!overrideDate && ponto.datas && ponto.datas.length > 1 ? (
            <div className="space-y-1">
              {ponto.datas.slice(0, 2).map((dStr, idx) => {
                const info = getDayInfo(dStr);
                return (
                  <div key={idx} className="leading-tight">
                    <span className="text-[11px] font-mono font-semibold text-zinc-700 tabular-nums">
                      {info.dayMonth}
                    </span>
                  </div>
                );
              })}
              {ponto.datas.length > 2 && (
                <div className="text-[10px] font-mono text-zinc-400">
                  +{ponto.datas.length - 2}d
                </div>
              )}
            </div>
          ) : displayDate ? (
            <div className="leading-tight">
              <div
                className={`text-[11px] font-medium ${
                  isHoje ? 'text-[#8C1C2C] font-semibold' : 'text-zinc-400'
                }`}
              >
                {isHoje ? 'Hoje' : dayInfo.weekday}
              </div>
              <div
                className={`text-xs font-mono font-semibold tabular-nums ${
                  isHoje ? 'text-[#8C1C2C]' : 'text-zinc-700'
                }`}
              >
                {dayInfo.dayMonth}
              </div>
            </div>
          ) : (
            <div className="leading-tight">
              <div className="text-[11px] text-zinc-400">Sem</div>
              <div className="text-xs font-mono text-zinc-400">data</div>
            </div>
          )}
        </div>

        {/* Clean Checkbox */}
        <button
          type="button"
          onClick={toggleMainCheck}
          className={`w-5 h-5 rounded-xs shrink-0 mt-0.5 border flex items-center justify-center transition-colors cursor-pointer ${
            ponto.lido
              ? 'bg-[#15803d] border-[#15803d] text-white'
              : 'border-zinc-300 bg-white hover:border-zinc-500'
          }`}
          title={ponto.lido ? 'Marcar como pendente' : 'Marcar como estudado'}
          aria-label={ponto.lido ? 'Marcar como pendente' : 'Marcar como estudado'}
        >
          {ponto.lido && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </button>

        {/* Center Scannable Content */}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => handleOpenDetail('resumo')}
        >
          {/* Quiet Unboxed Metadata Line */}
          <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-zinc-500 leading-none mb-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: materiaCor || '#8C1C2C' }}
              />
              <span className="truncate max-w-[200px]">{ponto.materia}</span>
            </span>

            <span className="text-zinc-300" aria-hidden="true">·</span>
            <span>{tipoCfg.label}</span>

            {typeof ponto.ordem === 'number' && (
              <>
                <span className="text-zinc-300" aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  #{ponto.ordem}
                </span>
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
          <h3
            className={`font-serif text-[15px] sm:text-base font-semibold leading-snug tracking-tight transition-colors ${
              ponto.lido
                ? 'line-through text-zinc-400'
                : 'text-zinc-900 group-hover:text-black'
            }`}
          >
            {ponto.titulo}
          </h3>

          {/* Populated Summary Indicators Only (Zero Clutter When Empty) */}
          {(hasQuestionsDone || subTopicos.length > 0 || revisoesEspacadas.length > 0 || hasNotes) && (
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 mt-1.5 text-xs text-zinc-500">
              {hasQuestionsDone && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDetail('questoes');
                  }}
                  className={`font-mono text-[11px] font-semibold hover:underline cursor-pointer tabular-nums ${difInfo.badgeText}`}
                >
                  {ponto.qAcertos || 0}/{ponto.qTotal} ({pctAcerto}% · {difInfo.label})
                </button>
              )}

              {subTopicos.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDetail('checklist');
                  }}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 hover:underline cursor-pointer font-mono tabular-nums"
                >
                  Checklist {doneSub}/{subTopicos.length}
                </button>
              )}

              {revisoesEspacadas.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDetail('revisoes');
                  }}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 hover:underline cursor-pointer font-mono tabular-nums"
                >
                  Revisões {doneRev}/{revisoesEspacadas.length}
                </button>
              )}

              {hasNotes && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDetail('resumo');
                  }}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 hover:underline cursor-pointer truncate max-w-[260px]"
                >
                  {ponto.artigosLei || ponto.jurisprudenciaRef || ponto.notas}
                </button>
              )}
            </div>
          )}

          {/* Inline quick date picker when triggered from menu */}
          {isChangingDate && (
            <div
              className="mt-2 inline-flex items-center gap-1.5 bg-zinc-100 px-2 py-1 rounded-md border border-zinc-200"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="text-[11px] font-medium text-zinc-600">Nova data:</span>
              <input
                type="date"
                value={ponto.data || ''}
                onChange={(e) => {
                  onUpdate({ data: e.target.value });
                  setIsChangingDate(false);
                }}
                className="bg-white border border-zinc-200 rounded px-1.5 py-0.5 text-xs text-zinc-800"
              />
              <button
                type="button"
                onClick={() => setIsChangingDate(false)}
                className="text-xs text-zinc-500 hover:text-zinc-900 px-1 cursor-pointer"
              >
                Fechar
              </button>
            </div>
          )}
        </div>

        {/* Right Primary Actions: Foco + Questões + Overflow Menu (⋯) */}
        <div className="flex items-center gap-1 shrink-0 pt-0.5">
          {onStartFocus && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartFocus();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              title="Iniciar sessão de foco neste tópico"
            >
              <Play className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
              <span className="hidden sm:inline">Foco</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDetail('questoes');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
            title="Registrar ou ver histórico de questões"
          >
            <Target className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden md:inline">Questões</span>
          </button>

          {/* Overflow Menu (⋯) */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen((prev) => !prev);
                setDeleteArmed(false);
              }}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Mais ações"
              aria-label="Mais ações do tópico"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {isMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                  }}
                />
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1 w-48 bg-white border border-zinc-200 rounded-lg shadow-lg py-1 z-40 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleOpenDetail('resumo');
                    }}
                    className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Abrir detalhes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsChangingDate(true);
                    }}
                    className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Mudar o dia</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onEdit();
                    }}
                    className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Editar tópico</span>
                  </button>

                  {onSplit && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onSplit();
                      }}
                      className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Dividir assunto</span>
                    </button>
                  )}

                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onDuplicate();
                      }}
                      className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Duplicar revisão (+7d)</span>
                    </button>
                  )}

                  {(onMoveUp || onMoveDown) && (
                    <div className="my-1 border-t border-zinc-100 pt-1">
                      {onMoveUp && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMenuOpen(false);
                            onMoveUp();
                          }}
                          className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                        >
                          <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Subir na ordem</span>
                        </button>
                      )}
                      {onMoveDown && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMenuOpen(false);
                            onMoveDown();
                          }}
                          className="w-full px-3 py-2 text-left text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 flex items-center gap-2 cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Descer na ordem</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="my-1 border-t border-zinc-100 pt-1">
                    <button
                      type="button"
                      onClick={handleDeleteClick}
                      className={`w-full px-3 py-2 text-left flex items-center gap-2 cursor-pointer transition-colors ${
                        deleteArmed
                          ? 'bg-rose-600 text-white font-semibold'
                          : 'text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deleteArmed ? 'Confirmar exclusão' : 'Excluir tópico'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
