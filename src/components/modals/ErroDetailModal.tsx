import React, { useState, useEffect } from 'react';
import { ErroEstudo, OrigemErro, PrioridadeErro } from '../../types';
import { formatarDataBr, hojeStr } from '../../utils/helpers';
import {
  ORIGEM_ERRO_CONFIG,
  ORIGEM_ERRO_ORDER,
  PRIORIDADE_ERRO_CONFIG,
  PRIORIDADE_ERRO_ORDER
} from '../../utils/erroConfig';
import {
  X,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
  Edit3,
  Trash2,
  ExternalLink
} from 'lucide-react';

interface ErroDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  erro: ErroEstudo | null;
  materiaCor: string;
  onUpdate: (id: string, updated: Partial<ErroEstudo>) => void;
  onEdit: (erro: ErroEstudo) => void;
  onDelete: (id: string) => void;
  onOpenLinkedPonto?: (pontoId: string) => void;
}

export const ErroDetailModal: React.FC<ErroDetailModalProps> = ({
  isOpen,
  onClose,
  erro,
  materiaCor,
  onUpdate,
  onEdit,
  onDelete,
  onOpenLinkedPonto
}) => {
  const [isRevealed, setIsRevealed] = useState(false);
  const [deleteArmed, setDeleteArmed] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsRevealed(false);
      setDeleteArmed(false);
    }
  }, [isOpen, erro?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !erro) return null;

  const prioCfg = PRIORIDADE_ERRO_CONFIG[erro.prioridade] || PRIORIDADE_ERRO_CONFIG.alta;
  const origemCfg = ORIGEM_ERRO_CONFIG[erro.origem] || ORIGEM_ERRO_CONFIG.nao_classificado;

  const handleToggleSuperado = () => {
    const next = !erro.superado;
    onUpdate(erro.id, {
      superado: next,
      superadoEm: next ? hojeStr() : undefined,
      ultimaRevisaoEm: hojeStr(),
      revisoesFeitas: (erro.revisoesFeitas || 0) + (next ? 1 : 0)
    });
  };

  const handleLogReviewPass = () => {
    onUpdate(erro.id, {
      revisoesFeitas: (erro.revisoesFeitas || 0) + 1,
      ultimaRevisaoEm: hojeStr()
    });
  };

  const handleDeleteClick = () => {
    if (deleteArmed) {
      onDelete(erro.id);
      onClose();
    } else {
      setDeleteArmed(true);
      setTimeout(() => setDeleteArmed(false), 3500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Detalhes do erro"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between gap-3 bg-zinc-50/70 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs text-zinc-600">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: materiaCor }}
            />
            <span className="font-semibold text-zinc-800 truncate">{erro.materia}</span>
            <span className="text-zinc-300" aria-hidden="true">·</span>
            <span className="font-mono text-zinc-500 tabular-nums shrink-0">
              {formatarDataBr(erro.data)}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(erro);
              }}
              className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-md transition-colors cursor-pointer"
              title="Editar erro"
            >
              <Edit3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDeleteClick}
              className={`px-2 py-1.5 rounded-md transition-colors cursor-pointer text-xs font-semibold ${
                deleteArmed
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'text-zinc-500 hover:text-rose-600 hover:bg-rose-50'
              }`}
              title={deleteArmed ? 'Clique novamente para excluir' : 'Excluir erro'}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Topic & Quiet Metadata */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-serif text-lg font-bold text-zinc-900 leading-snug">
                {erro.topico}
              </h2>
              {erro.pontoId && onOpenLinkedPonto && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLinkedPonto(erro.pontoId!);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline cursor-pointer shrink-0"
                >
                  <span>Abrir tópico</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-zinc-500">
              <span className={`font-semibold ${prioCfg.textClass}`}>
                Prioridade {prioCfg.label}
              </span>
              <span className="text-zinc-300" aria-hidden="true">·</span>
              <span>{origemCfg.label}</span>
              {erro.banca && (
                <>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span>{erro.banca}</span>
                </>
              )}
              {erro.fonte && (
                <>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span>{erro.fonte}</span>
                </>
              )}
              <span className="text-zinc-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {erro.revisoesFeitas || 0}{' '}
                {(erro.revisoesFeitas || 0) === 1 ? 'revisão' : 'revisões'}
              </span>
            </div>
          </div>

          {/* Enunciado */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-zinc-500">Enunciado</div>
            {erro.enunciado && (
              <p className="font-serif text-[15px] text-zinc-900 leading-relaxed whitespace-pre-wrap">
                {erro.enunciado}
              </p>
            )}
            {erro.imagemEnunciado && (
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
                <img
                  src={erro.imagemEnunciado}
                  alt="Imagem do enunciado"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-96 object-contain rounded"
                />
              </div>
            )}
          </div>

          {/* Blur-to-Reveal Correção */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500">
                Correção / Gabarito comentado
              </span>
              <button
                type="button"
                onClick={() => setIsRevealed((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-zinc-900 cursor-pointer"
              >
                {isRevealed ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Ocultar correção</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver correção</span>
                  </>
                )}
              </button>
            </div>

            <div className="relative rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 overflow-hidden">
              <div
                className={`space-y-3 transition-all duration-200 ${
                  isRevealed
                    ? 'blur-0 opacity-100'
                    : 'blur-md opacity-60 select-none pointer-events-none'
                }`}
              >
                {erro.correcao && (
                  <p className="font-serif text-[15px] text-zinc-900 leading-relaxed whitespace-pre-wrap">
                    {erro.correcao}
                  </p>
                )}
                {erro.imagemCorrecao && (
                  <img
                    src={erro.imagemCorrecao}
                    alt="Imagem da correção"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-96 object-contain rounded border border-zinc-200 bg-white"
                  />
                )}
              </div>

              {!isRevealed && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setIsRevealed(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white shadow-md transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver correção</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Inline Classification Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200/80">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Prioridade</label>
              <select
                value={erro.prioridade}
                onChange={(e) =>
                  onUpdate(erro.id, { prioridade: e.target.value as PrioridadeErro })
                }
                className="w-full px-3 py-2 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 cursor-pointer"
              >
                {PRIORIDADE_ERRO_ORDER.map((pId) => (
                  <option key={pId} value={pId}>
                    {PRIORIDADE_ERRO_CONFIG[pId].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">
                Origem do erro
              </label>
              <select
                value={erro.origem}
                onChange={(e) => onUpdate(erro.id, { origem: e.target.value as OrigemErro })}
                className="w-full px-3 py-2 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 cursor-pointer"
              >
                {ORIGEM_ERRO_ORDER.map((oId) => (
                  <option key={oId} value={oId}>
                    {ORIGEM_ERRO_CONFIG[oId].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tip for this error cause */}
          <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 leading-relaxed">
            <span className="font-semibold text-zinc-800">Recomendação ({origemCfg.label}): </span>
            {origemCfg.tip}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleLogReviewPass}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-zinc-200 hover:border-zinc-300 text-zinc-700 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Registrar revisão (+1)</span>
          </button>

          <button
            type="button"
            onClick={handleToggleSuperado}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              erro.superado
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                : 'bg-zinc-900 hover:bg-black text-white'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{erro.superado ? 'Erro superado (reabrir)' : 'Marcar como superado'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
