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
  BookOpen,
  ArrowRight,
  Scale,
  Gavel,
  ChevronDown,
  ChevronUp,
  Trash2
} from 'lucide-react';
import { Edital } from '../../types';
import { SmartEditalHierarchy, formatarDataBr } from '../../utils/helpers';
import {
  EDITAL_AI_PROMPT_JSON,
  EDITAL_AI_PROMPT_MD,
  EDITAL_TEMPLATE_JSON,
  EDITAL_TEMPLATE_MD,
  parseEditalAuto
} from '../../utils/editalParser';

interface EditalImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetEdital?: Edital | null;
  onProceedToStructurer: (hierarchy: SmartEditalHierarchy, existingEditalId?: string) => void;
}

export const EditalImportModal: React.FC<EditalImportModalProps> = ({
  isOpen,
  onClose,
  targetEdital,
  onProceedToStructurer
}) => {
  const [rawInput, setRawInput] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'prompt-json' | 'prompt-md' | null>(null);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [previewPromptFormat, setPreviewPromptFormat] = useState<'json' | 'md'>('json');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseState = useMemo(() => {
    if (!rawInput.trim()) return { result: null, error: null };
    try {
      const result = parseEditalAuto(rawInput, fileName || targetEdital?.nome);
      return { result, error: null };
    } catch (err: any) {
      return {
        result: null,
        error: err?.message || 'Não foi possível interpretar o conteúdo do edital.'
      };
    }
  }, [rawInput, fileName, targetEdital?.nome]);

  const stats = useMemo(() => {
    if (!parseState.result) return null;
    const h = parseState.result.hierarchy;
    let leiSeca = 0;
    let juris = 0;
    h.materias.forEach((m) => {
      m.topicos.forEach((t) => {
        if (t.tipoEstudo === 'lei_seca') leiSeca++;
        if (t.tipoEstudo === 'jurisprudencia') juris++;
      });
    });
    return { leiSeca, juris };
  }, [parseState.result]);

  if (!isOpen) return null;

  const readFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawInput(String(ev.target?.result || ''));
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const handleCopyPrompt = (fmt: 'json' | 'md') => {
    const text = fmt === 'json' ? EDITAL_AI_PROMPT_JSON : EDITAL_AI_PROMPT_MD;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(fmt === 'json' ? 'prompt-json' : 'prompt-md');
      setTimeout(() => setCopiedKey(null), 2400);
    }
  };

  const handleLoadTemplate = (fmt: 'json' | 'md') => {
    setFileName(fmt === 'json' ? 'exemplo_edital.json' : 'exemplo_edital.md');
    setRawInput(fmt === 'json' ? EDITAL_TEMPLATE_JSON : EDITAL_TEMPLATE_MD);
  };

  const handleContinue = () => {
    if (!parseState.result) return;
    const h = parseState.result.hierarchy;
    const mergedHierarchy: SmartEditalHierarchy = targetEdital
      ? {
          ...h,
          nome: h.nome && h.nome !== 'Novo Edital' ? h.nome : targetEdital.nome,
          cargo: h.cargo || targetEdital.cargo || '',
          banca: h.banca || targetEdital.banca || '',
          dataProva: h.dataProva || targetEdital.dataProva || '',
          status: targetEdital.status || h.status
        }
      : h;

    onProceedToStructurer(mergedHierarchy, targetEdital?.id);
    setRawInput('');
    setFileName(undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              {targetEdital
                ? `Importar conteúdo para: ${targetEdital.nome}`
                : 'Importar Edital (JSON ou Markdown)'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Suba um arquivo ou cole o edital estruturado para montar as matérias, tópicos e ciclo de estudos automaticamente — sem precisar de chave API.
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
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Zero-API PDF Conversion Workflow Box */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Tem o edital em PDF? Converta grátis em 1 minuto</span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  1. Copie o prompt abaixo · 2. Cole o prompt + PDF no Gemini, ChatGPT ou Claude · 3. Cole ou suba o resultado aqui.
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleCopyPrompt('json')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-black text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'prompt-json' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Prompt JSON copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Prompt p/ PDF (JSON)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyPrompt('md')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                  title="Copiar versão do prompt que gera arquivo Markdown (.md)"
                >
                  {copiedKey === 'prompt-md' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Prompt (.md)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPromptPreview((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer"
                >
                  <span>Ver prompt</span>
                  {showPromptPreview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {showPromptPreview && (
              <div className="pt-2 border-t border-zinc-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPreviewPromptFormat('json')}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        previewPromptFormat === 'json'
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      JSON (Recomendado)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewPromptFormat('md')}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        previewPromptFormat === 'md'
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      Markdown (.md)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(previewPromptFormat)}
                    className="text-[11px] font-semibold text-zinc-700 hover:text-zinc-900 hover:underline cursor-pointer"
                  >
                    Copiar texto abaixo
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-zinc-700 bg-white border border-zinc-200 rounded-lg p-3 max-h-44 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {previewPromptFormat === 'json' ? EDITAL_AI_PROMPT_JSON : EDITAL_AI_PROMPT_MD}
                </pre>
              </div>
            )}
          </div>

          {/* Upload & Quick Templates Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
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
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-zinc-300 text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Carregar arquivo (.json / .md)</span>
              </button>
              {fileName && (
                <span className="text-xs text-zinc-500 font-mono truncate max-w-[220px]">
                  {fileName}
                </span>
              )}
              {rawInput && (
                <button
                  type="button"
                  onClick={() => {
                    setRawInput('');
                    setFileName(undefined);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Limpar conteúdo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-zinc-400">Testar modelo:</span>
              <button
                type="button"
                onClick={() => handleLoadTemplate('json')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileJson className="w-3.5 h-3.5 text-zinc-600" />
                <span>Exemplo JSON</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadTemplate('md')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-zinc-600" />
                <span>Exemplo .md</span>
              </button>
            </div>
          </div>

          {/* Drag & Drop Textarea */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className="space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-zinc-700">
                Conteúdo do edital (cole o JSON ou Markdown, ou arraste o arquivo para cá)
              </label>
              <span className="text-[11px] text-zinc-400">
                Aceita resposta colada direto com blocos ```json
              </span>
            </div>
            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              rows={9}
              placeholder={`Cole aqui o JSON gerado pela IA ou o Markdown do seu edital...\n\nExemplo JSON:\n{\n  "nome": "TJ-SP 2026",\n  "cargo": "Escrevente",\n  "banca": "Vunesp",\n  "dataProva": "2026-10-18",\n  "materias": [\n    { "nome": "Direito Constitucional", "topicos": [{ "titulo": "Direitos Fundamentais", "tipoEstudo": "lei_seca", "artigosLei": "Art. 5º CF/88" }] }\n  ]\n}`}
              className={`w-full rounded-lg border px-3.5 py-2.5 text-xs font-mono text-zinc-800 focus:outline-none focus:ring-1 focus:ring-zinc-900 resize-y transition-colors ${
                isDragging
                  ? 'border-zinc-900 bg-zinc-100/90 border-dashed'
                  : 'border-zinc-200 bg-zinc-50/60'
              }`}
            />
          </div>

          {/* Parse Error */}
          {parseState.error && (
            <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Erro na leitura do edital</div>
                <p className="mt-0.5 text-rose-700">{parseState.error}</p>
              </div>
            </div>
          )}

          {/* Live Preview */}
          {parseState.result && (
            <div className="space-y-3 pt-3 border-t border-zinc-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center flex-wrap gap-2 text-xs font-semibold text-emerald-700">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {parseState.result.hierarchy.materias.length}{' '}
                    {parseState.result.hierarchy.materias.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                    {parseState.result.hierarchy.totalTopicos}{' '}
                    {parseState.result.hierarchy.totalTopicos === 1 ? 'tópico reconhecido' : 'tópicos reconhecidos'}
                  </span>
                  <span className="text-zinc-300" aria-hidden="true">·</span>
                  <span className="font-mono text-[11px] text-zinc-600 font-semibold">
                    {parseState.result.formatoDetectado.toUpperCase()}
                  </span>
                  {stats && stats.leiSeca > 0 && (
                    <>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                        <Scale className="w-3 h-3" />
                        {stats.leiSeca} Lei Seca
                      </span>
                    </>
                  )}
                  {stats && stats.juris > 0 && (
                    <>
                      <span className="text-zinc-300" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-purple-800 font-medium">
                        <Gavel className="w-3 h-3" />
                        {stats.juris} Jurisprudência
                      </span>
                    </>
                  )}
                </div>
              </div>

              {parseState.result.avisos.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Avisos ({parseState.result.avisos.length})</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
                    {parseState.result.avisos.slice(0, 4).map((av, idx) => (
                      <li key={idx}>{av}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Detected Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-3">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Concurso</span>
                  <span className="font-semibold text-zinc-900 truncate block">
                    {parseState.result.hierarchy.nome || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Cargo</span>
                  <span className="text-zinc-700 truncate block">
                    {parseState.result.hierarchy.cargo || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Banca</span>
                  <span className="text-zinc-700 truncate block">
                    {parseState.result.hierarchy.banca || 'Não informada'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Data da Prova</span>
                  <span className="font-mono text-zinc-700 block">
                    {parseState.result.hierarchy.dataProva
                      ? formatarDataBr(parseState.result.hierarchy.dataProva)
                      : 'A definir'}
                  </span>
                </div>
              </div>

              {/* Subjects Summary */}
              <div className="text-xs text-zinc-600 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="font-semibold text-zinc-800 inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Disciplinas:</span>
                </span>
                {parseState.result.hierarchy.materias.map((mat, idx) => (
                  <span key={mat.id} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span className="text-zinc-300 mr-0.5" aria-hidden="true">·</span>}
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: mat.cor }}
                    />
                    <span className="text-zinc-800">{mat.nome}</span>
                    <span className="font-mono text-zinc-400 tabular-nums">({mat.topicos.length})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500 hidden sm:inline">
            No próximo passo você pode revisar tópicos e escolher o ritmo do cronograma.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!parseState.result}
              onClick={handleContinue}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>
                Avançar para Estruturador
                {parseState.result ? ` (${parseState.result.hierarchy.totalTopicos} tópicos)` : ''}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
