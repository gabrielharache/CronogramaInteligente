import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ErroEstudo, OrigemErro, PontoEstudo, PrioridadeErro } from '../../types';
import { hojeStr } from '../../utils/helpers';
import {
  ORIGEM_ERRO_CONFIG,
  ORIGEM_ERRO_ORDER,
  PRIORIDADE_ERRO_CONFIG,
  PRIORIDADE_ERRO_ORDER,
  compressImageFileToDataUrl
} from '../../utils/erroConfig';
import { X, ImagePlus, Trash2, Check } from 'lucide-react';

export interface ErroFormPayload {
  id?: string;
  cronogramaId?: string;
  pontoId?: string;
  materia: string;
  topico: string;
  enunciado: string;
  correcao: string;
  imagemEnunciado?: string;
  imagemCorrecao?: string;
  banca?: string;
  fonte?: string;
  prioridade: PrioridadeErro;
  origem: OrigemErro;
  data: string;
}

export interface ErroPrefillContext {
  materia?: string;
  topico?: string;
  pontoId?: string;
  cronogramaId?: string;
}

interface ErroModalProps {
  isOpen: boolean;
  onClose: () => void;
  erro?: ErroEstudo | null;
  prefill?: ErroPrefillContext | null;
  materias: string[];
  pontos: PontoEstudo[];
  onSave: (payload: ErroFormPayload) => void;
}

export const ErroModal: React.FC<ErroModalProps> = ({
  isOpen,
  onClose,
  erro,
  prefill,
  materias,
  pontos,
  onSave
}) => {
  const [materia, setMateria] = useState('');
  const [customMateria, setCustomMateria] = useState('');
  const [useCustomMateria, setUseCustomMateria] = useState(false);
  const [pontoId, setPontoId] = useState('');
  const [topico, setTopico] = useState('');
  const [enunciado, setEnunciado] = useState('');
  const [correcao, setCorrecao] = useState('');
  const [imagemEnunciado, setImagemEnunciado] = useState<string | undefined>(undefined);
  const [imagemCorrecao, setImagemCorrecao] = useState<string | undefined>(undefined);
  const [banca, setBanca] = useState('');
  const [fonte, setFonte] = useState('');
  const [prioridade, setPrioridade] = useState<PrioridadeErro>('alta');
  const [origem, setOrigem] = useState<OrigemErro>('desconhecimento');
  const [data, setData] = useState(hojeStr());
  const [formError, setFormError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const enunciadoFileRef = useRef<HTMLInputElement>(null);
  const correcaoFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (erro) {
      const matExists = materias.includes(erro.materia);
      setUseCustomMateria(!matExists && materias.length > 0);
      setMateria(matExists ? erro.materia : materias[0] || '');
      setCustomMateria(!matExists ? erro.materia : '');
      setPontoId(erro.pontoId || '');
      setTopico(erro.topico || '');
      setEnunciado(erro.enunciado || '');
      setCorrecao(erro.correcao || '');
      setImagemEnunciado(erro.imagemEnunciado);
      setImagemCorrecao(erro.imagemCorrecao);
      setBanca(erro.banca || '');
      setFonte(erro.fonte || '');
      setPrioridade(erro.prioridade || 'alta');
      setOrigem(erro.origem || 'desconhecimento');
      setData(erro.data || hojeStr());
    } else {
      const initialMat = prefill?.materia || materias[0] || '';
      const matExists = initialMat ? materias.includes(initialMat) : false;
      setUseCustomMateria(Boolean(initialMat && !matExists) || materias.length === 0);
      setMateria(matExists ? initialMat : materias[0] || '');
      setCustomMateria(initialMat && !matExists ? initialMat : '');
      setPontoId(prefill?.pontoId || '');
      setTopico(prefill?.topico || '');
      setEnunciado('');
      setCorrecao('');
      setImagemEnunciado(undefined);
      setImagemCorrecao(undefined);
      setBanca('');
      setFonte('');
      setPrioridade('alta');
      setOrigem('desconhecimento');
      setData(hojeStr());
    }
  }, [isOpen, erro, prefill, materias]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const effectiveMateria = useCustomMateria ? customMateria.trim() : materia;

  const subjectPoints = useMemo(() => {
    if (!effectiveMateria) return [];
    return pontos.filter((p) => p.materia === effectiveMateria);
  }, [pontos, effectiveMateria]);

  if (!isOpen) return null;

  const handleImageFile = async (file: File, target: 'enunciado' | 'correcao') => {
    if (!file.type.startsWith('image/')) {
      setFormError('Selecione ou cole um arquivo de imagem válido (PNG, JPG, WebP).');
      return;
    }
    setIsCompressing(true);
    setFormError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (target === 'enunciado') setImagemEnunciado(dataUrl);
      else setImagemCorrecao(dataUrl);
    } catch {
      setFormError('Não foi possível processar a imagem. Tente outro arquivo.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handlePasteImage = (
    e: React.ClipboardEvent<HTMLTextAreaElement | HTMLDivElement>,
    target: 'enunciado' | 'correcao'
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          handleImageFile(file, target);
          return;
        }
      }
    }
  };

  const handleSelectLinkedPonto = (id: string) => {
    setPontoId(id);
    const found = pontos.find((p) => p.id === id);
    if (found) {
      setTopico(found.titulo);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matFinal = effectiveMateria || 'Geral';
    const topicoFinal = topico.trim() || 'Tópico geral';
    const hasEnunciado = Boolean(enunciado.trim() || imagemEnunciado);
    const hasCorrecao = Boolean(correcao.trim() || imagemCorrecao);

    if (!hasEnunciado) {
      setFormError('Informe o enunciado da questão ou cole um print do erro.');
      return;
    }
    if (!hasCorrecao) {
      setFormError('Informe a correção/gabarito ou cole um print da resposta.');
      return;
    }

    const linkedPoint = pontoId ? pontos.find((p) => p.id === pontoId) : undefined;

    onSave({
      id: erro?.id,
      cronogramaId: erro?.cronogramaId || linkedPoint?.cronogramaId || prefill?.cronogramaId,
      pontoId: pontoId || undefined,
      materia: matFinal,
      topico: topicoFinal,
      enunciado: enunciado.trim(),
      correcao: correcao.trim(),
      imagemEnunciado,
      imagemCorrecao,
      banca: banca.trim() || undefined,
      fonte: fonte.trim() || undefined,
      prioridade,
      origem,
      data: data || hojeStr()
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[1px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={erro ? 'Editar erro registrado' : 'Registrar novo erro'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white border border-zinc-200 rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 bg-zinc-50/70 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              {erro ? 'Editar erro' : 'Registrar erro'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Cole prints com Ctrl+V diretamente nos campos ou escreva a questão e a correção.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          {/* Matéria & Vínculo com Tópico */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-zinc-700">Matéria</label>
                {materias.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseCustomMateria((prev) => !prev)}
                    className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 hover:underline cursor-pointer"
                  >
                    {useCustomMateria ? 'Escolher existente' : 'Outra matéria'}
                  </button>
                )}
              </div>

              {useCustomMateria || materias.length === 0 ? (
                <input
                  type="text"
                  value={customMateria}
                  onChange={(e) => setCustomMateria(e.target.value)}
                  placeholder="Ex: Legislação, Direito Constitucional..."
                  required
                  className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
                />
              ) : (
                <select
                  value={materia}
                  onChange={(e) => {
                    setMateria(e.target.value);
                    setPontoId('');
                  }}
                  className="w-full px-3 py-2 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
                >
                  {materias.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Vincular a tópico do cronograma (opcional)
              </label>
              <select
                value={pontoId}
                onChange={(e) => handleSelectLinkedPonto(e.target.value)}
                disabled={subjectPoints.length === 0}
                className="w-full px-3 py-2 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900 cursor-pointer disabled:opacity-50"
              >
                <option value="">
                  {subjectPoints.length > 0
                    ? 'Digitar tópico manualmente...'
                    : 'Sem tópicos cadastrados nesta matéria'}
                </option>
                {subjectPoints.map((p) => (
                  <option key={p.id} value={p.id}>
                    {typeof p.ordem === 'number' ? `#${p.ordem} — ` : ''}
                    {p.titulo}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tópico */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Tópico / Assunto
            </label>
            <input
              type="text"
              value={topico}
              onChange={(e) => setTopico(e.target.value)}
              placeholder="Ex: 1.4.1 Lei Orgânica — Organização político-administrativa"
              required
              className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
            />
          </div>

          {/* Enunciado + Print */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-700">
                Enunciado / Pergunta que você errou
              </label>
              <button
                type="button"
                onClick={() => enunciadoFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{imagemEnunciado ? 'Trocar print' : 'Anexar print'}</span>
              </button>
              <input
                ref={enunciadoFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file, 'enunciado');
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              rows={3}
              value={enunciado}
              onChange={(e) => setEnunciado(e.target.value)}
              onPaste={(e) => handlePasteImage(e, 'enunciado')}
              placeholder="Cole o enunciado da questão ou pressione Ctrl+V aqui para colar um print..."
              className="w-full px-3 py-2 text-sm font-serif bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900 leading-relaxed"
            />

            {imagemEnunciado && (
              <div className="relative rounded-lg border border-zinc-200 bg-zinc-50 p-2">
                <img
                  src={imagemEnunciado}
                  alt="Print do enunciado"
                  referrerPolicy="no-referrer"
                  className="max-h-44 rounded object-contain mx-auto"
                />
                <button
                  type="button"
                  onClick={() => setImagemEnunciado(undefined)}
                  className="absolute top-2 right-2 p-1 rounded-md bg-white/95 border border-zinc-200 text-zinc-500 hover:text-rose-600 cursor-pointer"
                  title="Remover print do enunciado"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Correção + Print (blur-to-reveal target) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-700">
                Correção / Gabarito comentado (ficará oculto na revisão)
              </label>
              <button
                type="button"
                onClick={() => correcaoFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{imagemCorrecao ? 'Trocar print' : 'Anexar print da resposta'}</span>
              </button>
              <input
                ref={correcaoFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file, 'correcao');
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              rows={3}
              value={correcao}
              onChange={(e) => setCorrecao(e.target.value)}
              onPaste={(e) => handlePasteImage(e, 'correcao')}
              placeholder="Escreva a alternativa correta, fundamento legal ou cole um print grifado (Ctrl+V)..."
              className="w-full px-3 py-2 text-sm font-serif bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900 leading-relaxed"
            />

            {imagemCorrecao && (
              <div className="relative rounded-lg border border-zinc-200 bg-zinc-50 p-2">
                <img
                  src={imagemCorrecao}
                  alt="Print da correção"
                  referrerPolicy="no-referrer"
                  className="max-h-44 rounded object-contain mx-auto"
                />
                <button
                  type="button"
                  onClick={() => setImagemCorrecao(undefined)}
                  className="absolute top-2 right-2 p-1 rounded-md bg-white/95 border border-zinc-200 text-zinc-500 hover:text-rose-600 cursor-pointer"
                  title="Remover print da correção"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Prioridade & Origem */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Prioridade de revisão
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-lg">
                {PRIORIDADE_ERRO_ORDER.map((pId) => {
                  const cfg = PRIORIDADE_ERRO_CONFIG[pId];
                  const active = prioridade === pId;
                  return (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => setPrioridade(pId)}
                      className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                        active
                          ? 'bg-white text-zinc-900 shadow-2xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cfg.dotColor }}
                      />
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Origem do erro
              </label>
              <select
                value={origem}
                onChange={(e) => setOrigem(e.target.value as OrigemErro)}
                className="w-full px-3 py-2 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
              >
                {ORIGEM_ERRO_ORDER.map((oId) => (
                  <option key={oId} value={oId}>
                    {ORIGEM_ERRO_CONFIG[oId].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Metadata: Banca, Fonte, Data */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Banca (opcional)
              </label>
              <input
                type="text"
                value={banca}
                onChange={(e) => setBanca(e.target.value)}
                placeholder="Ex: FGV, Cebraspe"
                className="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Referência / Fonte (opcional)
              </label>
              <input
                type="text"
                value={fonte}
                onChange={(e) => setFonte(e.target.value)}
                placeholder="Ex: Art. 66 CF, QConcursos"
                className="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">Data</label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-zinc-500">
            {isCompressing ? 'Otimizando imagem...' : 'Salvo no seu cronograma'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 rounded-lg hover:bg-zinc-200/60 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isCompressing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{erro ? 'Salvar alterações' : 'Registrar erro'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
