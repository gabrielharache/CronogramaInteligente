import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Upload,
  FileJson,
  FileText,
  Check,
  AlertTriangle,
  Copy,
  Sparkles,
  BookOpen
} from 'lucide-react';
import { ModeloCorrecaoSimulado, Simulado } from '../../types';
import {
  parseSimuladoAuto,
  SIMULADO_TEMPLATE_JSON,
  SIMULADO_TEMPLATE_MD
} from '../../utils/simuladoParser';
import { hojeStr, uid } from '../../utils/helpers';

interface SimuladoImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCronogramaId: string;
  onImportSimulado: (simulado: Simulado) => void;
}

export const SimuladoImportModal: React.FC<SimuladoImportModalProps> = ({
  isOpen,
  onClose,
  activeCronogramaId,
  onImportSimulado
}) => {
  const [rawInput, setRawInput] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [customTitulo, setCustomTitulo] = useState('');
  const [customBanca, setCustomBanca] = useState('');
  const [customData, setCustomData] = useState(hojeStr());
  const [customModelo, setCustomModelo] = useState<ModeloCorrecaoSimulado | 'auto'>('auto');
  const [customCorte, setCustomCorte] = useState<string>('75');
  const [copiedFormat, setCopiedFormat] = useState<'json' | 'md' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseState = useMemo(() => {
    if (!rawInput.trim()) return { parsed: null, error: null };
    try {
      const parsed = parseSimuladoAuto(rawInput, fileName);
      return { parsed, error: null };
    } catch (err: any) {
      return { parsed: null, error: err?.message || 'Não foi possível interpretar o arquivo.' };
    }
  }, [rawInput, fileName]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      setRawInput(text);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadTemplate = (fmt: 'json' | 'md') => {
    setFileName(undefined);
    setRawInput(fmt === 'json' ? SIMULADO_TEMPLATE_JSON : SIMULADO_TEMPLATE_MD);
  };

  const handleCopyTemplate = (fmt: 'json' | 'md') => {
    const text = fmt === 'json' ? SIMULADO_TEMPLATE_JSON : SIMULADO_TEMPLATE_MD;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedFormat(fmt);
      setTimeout(() => setCopiedFormat(null), 2000);
    }
  };

  const handleConfirm = () => {
    if (!parseState.parsed) return;
    const p = parseState.parsed;
    const now = Date.now();

    const finalModelo: ModeloCorrecaoSimulado =
      customModelo === 'auto' ? p.modeloCorrecao : customModelo;
    const corteNum = parseInt(customCorte, 10);

    const novoSimulado: Simulado = {
      id: `simulado-${uid()}`,
      cronogramaId: activeCronogramaId !== 'all' ? activeCronogramaId : undefined,
      titulo: customTitulo.trim() || p.titulo,
      banca: customBanca.trim() || p.banca || undefined,
      data: customData || p.data || hojeStr(),
      modeloCorrecao: finalModelo,
      notaCorteAlvo: !isNaN(corteNum) && corteNum > 0 ? Math.min(100, corteNum) : p.notaCorteAlvo,
      tempoLimiteMinutos: p.tempoLimiteMinutos,
      tempoGastoSegundos: 0,
      status: 'nao_iniciado',
      questoes: p.questoes,
      createdAt: now,
      updatedAt: now
    };

    onImportSimulado(novoSimulado);
    setRawInput('');
    setFileName(undefined);
    setCustomTitulo('');
    setCustomBanca('');
    setCustomModelo('auto');
    onClose();
  };

  const materiasResumo = useMemo(() => {
    if (!parseState.parsed) return [];
    const counts = new Map<string, number>();
    parseState.parsed.questoes.forEach((q) => {
      counts.set(q.materia, (counts.get(q.materia) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [parseState.parsed]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              Importar Simulado (JSON ou Markdown)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Envie ou cole questões com gabarito e resolução para resolver no app e cadastrar os erros automaticamente no Caderno de Erros.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Upload & Quick Templates Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.md,.markdown,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Carregar arquivo (.json / .md)</span>
              </button>
              {fileName && (
                <span className="text-xs text-zinc-500 font-mono truncate max-w-[200px]">
                  {fileName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-zinc-400">Modelos:</span>
              <button
                type="button"
                onClick={() => handleLoadTemplate('json')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>Exemplo JSON</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadTemplate('md')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Exemplo Markdown</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyTemplate('md')}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                title="Copiar modelo Markdown para gerar simulados"
              >
                {copiedFormat === 'md' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedFormat === 'md' ? 'Copiado' : 'Copiar MD'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyTemplate('json')}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                title="Copiar modelo JSON para gerar simulados"
              >
                {copiedFormat === 'json' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedFormat === 'json' ? 'Copiado' : 'Copiar JSON'}</span>
              </button>
            </div>
          </div>

          {/* Textarea */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-zinc-700">
              Conteúdo do simulado (JSON ou Markdown)
            </label>
            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              rows={10}
              placeholder={`Cole aqui seu JSON ou Markdown...\n\nExemplo Markdown:\n# Simulado PGE #01\nBanca: FGV\n## Constitucional\n### Questão 1 — Controle de Constitucionalidade\nEnunciado...\nA) Alternativa A\nB) Alternativa B\nGabarito: B\nResolução: Explicação completa...`}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 text-xs font-mono text-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-900 resize-y"
            />
          </div>

          {/* Parse Error */}
          {parseState.error && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Erro na leitura do conteúdo</div>
                <p className="mt-0.5 text-rose-700">{parseState.error}</p>
              </div>
            </div>
          )}

          {/* Live Preview & Optional Overrides */}
          {parseState.parsed && (
            <div className="space-y-4 pt-2 border-t border-zinc-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-700 font-semibold">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {parseState.parsed.questoes.length}{' '}
                    {parseState.parsed.questoes.length === 1 ? 'questão reconhecida' : 'questões reconhecidas'}
                  </span>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="text-zinc-500 font-normal">
                    Formato {parseState.parsed.formatoDetectado.toUpperCase()}
                  </span>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="text-zinc-500 font-normal">
                    {parseState.parsed.questoes.filter((q) => q.resolucao).length} com resolução
                  </span>
                </div>
              </div>

              {parseState.parsed.avisos.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Atenção ({parseState.parsed.avisos.length})</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
                    {parseState.parsed.avisos.slice(0, 5).map((av, idx) => (
                      <li key={idx}>{av}</li>
                    ))}
                    {parseState.parsed.avisos.length > 5 && (
                      <li>... e mais {parseState.parsed.avisos.length - 5} avisos.</li>
                    )}
                  </ul>
                </div>
              )}

              {/* Metadata override grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold text-zinc-500">
                    Título do simulado
                  </label>
                  <input
                    type="text"
                    value={customTitulo}
                    onChange={(e) => setCustomTitulo(e.target.value)}
                    placeholder={parseState.parsed.titulo}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-zinc-500">Banca</label>
                  <input
                    type="text"
                    value={customBanca}
                    onChange={(e) => setCustomBanca(e.target.value)}
                    placeholder={parseState.parsed.banca || 'Ex: FGV, Cebraspe'}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-zinc-500">Data</label>
                  <input
                    type="date"
                    value={customData}
                    onChange={(e) => setCustomData(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 font-mono"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold text-zinc-500">
                    Regra de correção
                  </label>
                  <select
                    value={customModelo}
                    onChange={(e) => setCustomModelo(e.target.value as any)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 cursor-pointer"
                  >
                    <option value="auto">
                      Automático ({parseState.parsed.modeloCorrecao === 'cebraspe_liquida' ? 'Cebraspe — 1 errada anula 1 certa' : 'Padrão — acertos simples'})
                    </option>
                    <option value="padrao">Padrão (cada acerto vale 1 ponto)</option>
                    <option value="cebraspe_liquida">Cebraspe Líquida (1 errada anula 1 certa)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-zinc-500">
                    Nota de corte alvo (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={customCorte}
                    onChange={(e) => setCustomCorte(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 text-xs text-zinc-900 font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Subjects detected */}
              <div className="text-xs text-zinc-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-zinc-800 inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Matérias detectadas:</span>
                </span>
                {materiasResumo.map(([mat, count], idx) => (
                  <span key={mat} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-zinc-300 mr-1" aria-hidden="true">·</span>}
                    <span>{mat}</span>
                    <span className="font-mono text-zinc-400 tabular-nums">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!parseState.parsed}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              Cadastrar Simulado
              {parseState.parsed ? ` (${parseState.parsed.questoes.length} Qs)` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
