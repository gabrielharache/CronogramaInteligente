import React, { useState, useMemo, useEffect } from 'react';
import { AppState, Cronograma, PontoEstudo } from '../../types';
import {
  serializeScheduleToMarkdown,
  serializeScheduleToSimpleJSON,
  downloadScheduleAsMarkdown,
  downloadScheduleAsJSON
} from '../../utils/schedulePortability';
import { exportBackup } from '../../utils/storage';
import {
  X,
  Download,
  FileText,
  FileJson,
  Database,
  Copy,
  Check,
  Eye
} from 'lucide-react';

interface ExportScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: AppState;
  filteredPontos?: PontoEstudo[];
  hasActiveFilters?: boolean;
}

type ExportFormat = 'markdown' | 'simple_json' | 'full_backup';

export const ExportScheduleModal: React.FC<ExportScheduleModalProps> = ({
  isOpen,
  onClose,
  state,
  filteredPontos,
  hasActiveFilters = false
}) => {
  const [format, setFormat] = useState<ExportFormat>('markdown');
  const [selectedCronogramaId, setSelectedCronogramaId] = useState<string>(state.activeCronogramaId || 'all');
  const [onlyFiltered, setOnlyFiltered] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedCronogramaId(state.activeCronogramaId || 'all');
      setOnlyFiltered(false);
      setCopied(false);
    }
  }, [isOpen, state.activeCronogramaId]);

  const targetCronograma: Cronograma | null = useMemo(() => {
    if (selectedCronogramaId === 'all') {
      return {
        id: 'all',
        nome: 'Todos os Cronogramas',
        descricao: 'Exportação consolidada de todos os cronogramas'
      };
    }
    return state.cronogramas.find(c => c.id === selectedCronogramaId) || null;
  }, [selectedCronogramaId, state.cronogramas]);

  const targetPontos: PontoEstudo[] = useMemo(() => {
    if (onlyFiltered && hasActiveFilters && filteredPontos) {
      return filteredPontos;
    }
    if (selectedCronogramaId === 'all') {
      return state.pontos;
    }
    return state.pontos.filter(p => p.cronogramaId === selectedCronogramaId);
  }, [onlyFiltered, hasActiveFilters, filteredPontos, selectedCronogramaId, state.pontos]);

  const generatedContent = useMemo(() => {
    if (!isOpen) return '';
    if (format === 'markdown') {
      return serializeScheduleToMarkdown(targetPontos, targetCronograma, state.materiaOrder);
    }
    if (format === 'simple_json') {
      return serializeScheduleToSimpleJSON(targetPontos, targetCronograma, state.materiasCores);
    }
    return JSON.stringify(state, null, 2);
  }, [isOpen, format, targetPontos, targetCronograma, state]);

  if (!isOpen) return null;

  const stats = (() => {
    const materias = new Set(targetPontos.map(p => p.materia)).size;
    const concluidos = targetPontos.filter(p => p.lido).length;
    const comQuestoes = targetPontos.filter(p => p.qFeitas && Number(p.qTotal) > 0).length;
    return { total: targetPontos.length, materias, concluidos, comQuestoes };
  })();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownload = () => {
    if (format === 'markdown') {
      downloadScheduleAsMarkdown(targetPontos, targetCronograma, state.materiaOrder);
    } else if (format === 'simple_json') {
      downloadScheduleAsJSON(targetPontos, targetCronograma, state.materiasCores);
    } else {
      exportBackup(state);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-zinc-200 text-zinc-800">
              <Download className="w-3.5 h-3.5" />
            </span>
            <div>
              <h2 className="font-sans font-semibold text-base text-zinc-900 leading-tight">
                Exportar Cronograma
              </h2>
              <p className="text-[11px] text-zinc-500">
                Arquivos limpos e completos com todos os campos de cada card
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Format Selection */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              1. Escolha o formato do arquivo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setFormat('markdown')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'markdown'
                    ? 'bg-zinc-50 border-zinc-900 ring-1 ring-zinc-900/10 shadow-2xs'
                    : 'bg-white border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <FileText className={`w-4 h-4 ${format === 'markdown' ? 'text-zinc-900' : 'text-zinc-400'}`} />
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    .md
                  </span>
                </div>
                <div className="text-xs font-bold text-zinc-900">Markdown Simples</div>
                <p className="text-[10px] text-zinc-500 mt-0.5 leading-snug">
                  Fácil de ler e editar à mão, no Notion, Obsidian ou IA.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFormat('simple_json')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'simple_json'
                    ? 'bg-zinc-50 border-zinc-900 ring-1 ring-zinc-900/10 shadow-2xs'
                    : 'bg-white border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <FileJson className={`w-4 h-4 ${format === 'simple_json' ? 'text-zinc-900' : 'text-zinc-400'}`} />
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                    .json
                  </span>
                </div>
                <div className="text-xs font-bold text-zinc-900">JSON de Cards</div>
                <p className="text-[10px] text-zinc-500 mt-0.5 leading-snug">
                  Estrutura limpa em português, sem dados internos do app.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFormat('full_backup')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'full_backup'
                    ? 'bg-zinc-50 border-zinc-900 ring-1 ring-zinc-900/10 shadow-2xs'
                    : 'bg-white border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Database className={`w-4 h-4 ${format === 'full_backup' ? 'text-zinc-900' : 'text-zinc-400'}`} />
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                    backup
                  </span>
                </div>
                <div className="text-xs font-bold text-zinc-900">Backup Completo</div>
                <p className="text-[10px] text-zinc-500 mt-0.5 leading-snug">
                  Estado total: cronogramas, editais, grade semanal e timer.
                </p>
              </button>
            </div>
          </div>

          {/* Schedule Scope Selector (for Markdown & Simple JSON) */}
          {format !== 'full_backup' && (
            <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                  2. Cronograma a exportar
                </label>
                <div className="flex items-center gap-2 text-[11px] text-zinc-500 font-mono">
                  <span><strong className="text-zinc-800">{stats.total}</strong> cards</span>
                  <span>•</span>
                  <span><strong className="text-zinc-800">{stats.materias}</strong> matérias</span>
                  <span>•</span>
                  <span><strong className="text-emerald-700">{stats.concluidos}</strong> lidos</span>
                  <span>•</span>
                  <span><strong className="text-zinc-800">{stats.comQuestoes}</strong> c/ questões</span>
                </div>
              </div>

              <select
                value={selectedCronogramaId}
                onChange={(e) => {
                  setSelectedCronogramaId(e.target.value);
                  setOnlyFiltered(false);
                }}
                className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
              >
                <option value="all">Todos os cronogramas combinados ({state.pontos.length} cards)</option>
                {state.cronogramas.map(c => {
                  const count = state.pontos.filter(p => p.cronogramaId === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.nome} ({count} cards)
                    </option>
                  );
                })}
              </select>

              {hasActiveFilters && filteredPontos && selectedCronogramaId === state.activeCronogramaId && (
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={onlyFiltered}
                    onChange={(e) => setOnlyFiltered(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-sm border-zinc-300"
                  />
                  <span>
                    Exportar apenas os <strong>{filteredPontos.length}</strong> cards filtrados atualmente
                  </span>
                </label>
              )}

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Inclui automaticamente: <strong>Data</strong> (e datas divididas), <strong>Matéria</strong>, <strong>Nome</strong>, <strong>Tipo</strong> (Doutrina, Lei Seca ou Jurisprudência), <strong>Concluído</strong>, <strong>Questões</strong> (acertos, total e histórico), <strong>Lei Seca</strong>, <strong>Jurisprudência</strong>, <strong>Notas</strong>, <strong>Checklist</strong> e <strong>Revisões Espaçadas</strong>.
              </p>
            </div>
          )}

          {/* Live Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <Eye className="w-3.5 h-3.5" />
                <span>Pré-visualização do arquivo</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 px-2 py-0.5 rounded transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copiado!' : 'Copiar conteúdo'}</span>
              </button>
            </div>
            <pre className="w-full max-h-56 overflow-auto text-[11px] leading-relaxed p-3 font-mono bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-800 whitespace-pre">
              {generatedContent.length > 12000
                ? `${generatedContent.slice(0, 12000)}\n\n... (${generatedContent.length.toLocaleString('pt-BR')} caracteres no total — clique em Baixar para ver o arquivo completo)`
                : generatedContent}
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/50 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado!' : 'Copiar'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 rounded-lg transition-colors cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={format !== 'full_backup' && targetPontos.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-zinc-900 disabled:opacity-50 hover:bg-black text-white rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {format === 'markdown'
                  ? 'Baixar Markdown (.md)'
                  : format === 'simple_json'
                    ? 'Baixar JSON (.json)'
                    : 'Baixar Backup Completo (.json)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
