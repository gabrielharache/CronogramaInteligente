import React, { useState, useEffect } from 'react';
import { AppState, Cronograma, Edital, PontoEstudo } from '../../types';
import {
  parseScheduleImport,
  ParsedScheduleImport,
  SIMPLE_MARKDOWN_TEMPLATE,
  SIMPLE_JSON_TEMPLATE,
  downloadTemplateFile,
  tipoEstudoToLabel
} from '../../utils/schedulePortability';
import {
  calcularDificuldadeAutomatica,
  calcularPercentualAcerto,
  formatarDataBr,
  getDificuldadeInfo,
  uid
} from '../../utils/helpers';
import {
  X,
  Upload,
  AlertCircle,
  CheckCircle2,
  FileJson,
  FileText,
  Copy,
  Check,
  Plus,
  Layers,
  Sparkles,
  Download,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Scale,
  Landmark,
  Calendar,
  ListChecks,
  RotateCcw
} from 'lucide-react';

export interface ImportScheduleDestination {
  type: 'new_cronograma' | 'append_current' | 'replace_current';
  newCronogramaNome?: string;
  newCronogramaDescricao?: string;
  newCronogramaDataProva?: string;
  newCronogramaCor?: string;
  newCronogramaEditalId?: string;
  targetCronogramaId?: string;
  materiasCores?: Record<string, string>;
}

interface ImportBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  cronogramas: Cronograma[];
  activeCronogramaId: string;
  editais: Edital[];
  targetEdital?: Edital | null;
  onImportFullBackup: (newState: AppState) => void;
  onImportPointsToSchedule: (
    points: PontoEstudo[],
    destination: ImportScheduleDestination
  ) => void;
}

export const ImportBackupModal: React.FC<ImportBackupModalProps> = ({
  isOpen,
  onClose,
  cronogramas,
  activeCronogramaId,
  editais,
  targetEdital,
  onImportFullBackup,
  onImportPointsToSchedule
}) => {
  const [content, setContent] = useState('');
  const [importMode, setImportMode] = useState<'append_current' | 'new_cronograma' | 'replace_current' | 'full_backup'>('new_cronograma');
  const [newCronogramaNome, setNewCronogramaNome] = useState('');
  const [newCronogramaEditalId, setNewCronogramaEditalId] = useState('');
  const [templateFormat, setTemplateFormat] = useState<'md' | 'json'>('md');
  const [showGuide, setShowGuide] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [parsedResult, setParsedResult] = useState<ParsedScheduleImport | null>(null);
  const [error, setError] = useState('');
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setContent('');
      setParsedResult(null);
      setError('');
      setCopiedTemplate(false);
      setShowGuide(false);
      setIsDragging(false);

      if (targetEdital) {
        const linkedCronograma = cronogramas.find(c => c.editalId === targetEdital.id);
        setImportMode(linkedCronograma ? 'append_current' : 'new_cronograma');
        setNewCronogramaNome(`${targetEdital.nome}${targetEdital.cargo ? ` (${targetEdital.cargo})` : ''}`);
        setNewCronogramaEditalId(targetEdital.id);
      } else {
        setImportMode('new_cronograma');
        setNewCronogramaNome('');
        setNewCronogramaEditalId('');
      }
    }
  }, [isOpen, targetEdital, cronogramas]);

  if (!isOpen) return null;

  const analyzeContent = (text: string, fallbackName?: string) => {
    setError('');
    const trimmed = text.trim();
    if (!trimmed) {
      setParsedResult(null);
      return;
    }

    const result = parseScheduleImport(text);
    setParsedResult(result);

    if (result.cards.length === 0 && !result.fullBackup) {
      setError('Não foi possível identificar cards ou backup válido no conteúdo. Veja o modelo rápido acima.');
      return;
    }

    if (result.fullBackup) {
      setImportMode('full_backup');
    } else if (importMode === 'full_backup') {
      setImportMode('new_cronograma');
    }

    // Auto-fill schedule name from metadata or file name when empty
    if (!newCronogramaNome.trim()) {
      const detectedName = result.cronogramaMeta?.nome || fallbackName;
      if (detectedName) {
        setNewCronogramaNome(detectedName);
      }
    }
  };

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = String(event.target?.result || '');
      const cleanFileName = file.name.replace(/\.(json|md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ').trim();
      setContent(text);
      analyzeContent(text, cleanFileName);
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleTextChange = (text: string) => {
    setContent(text);
    analyzeContent(text);
  };

  const activeTemplateText = templateFormat === 'md' ? SIMPLE_MARKDOWN_TEMPLATE : SIMPLE_JSON_TEMPLATE;

  const handleInsertTemplate = () => {
    setContent(activeTemplateText);
    analyzeContent(activeTemplateText, 'Concurso Exemplo 2026');
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(activeTemplateText);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApply = () => {
    if (!parsedResult) return;

    if (parsedResult.fullBackup && importMode === 'full_backup') {
      onImportFullBackup(parsedResult.fullBackup);
      onClose();
      return;
    }

    if (parsedResult.cards.length > 0) {
      if (importMode === 'new_cronograma' && !newCronogramaNome.trim()) {
        setError('Por favor, informe o nome do novo cronograma.');
        return;
      }

      const targetCronId = importMode === 'new_cronograma'
        ? `cronograma-${uid()}`
        : (activeCronogramaId === 'all' ? (cronogramas[0]?.id || 'cronograma-principal') : activeCronogramaId);

      // Assign targetCronId and ensure clean sequential `ordem` per subject where missing
      const subjectSeq: Record<string, number> = {};
      const preparedCards: PontoEstudo[] = parsedResult.cards.map((card, idx) => {
        subjectSeq[card.materia] = (subjectSeq[card.materia] || 0) + 1;
        return {
          ...card,
          id: `${uid()}-${idx}`,
          cronogramaId: targetCronId,
          ordem: typeof card.ordem === 'number' ? card.ordem : subjectSeq[card.materia],
          createdAt: Date.now() + idx,
          updatedAt: Date.now() + idx
        };
      });

      onImportPointsToSchedule(preparedCards, {
        type: importMode as 'new_cronograma' | 'append_current' | 'replace_current',
        newCronogramaNome: newCronogramaNome.trim() || parsedResult.cronogramaMeta?.nome || 'Novo Cronograma',
        newCronogramaDescricao: parsedResult.cronogramaMeta?.descricao,
        newCronogramaDataProva: parsedResult.cronogramaMeta?.dataProva,
        newCronogramaCor: parsedResult.cronogramaMeta?.cor,
        newCronogramaEditalId: newCronogramaEditalId || undefined,
        targetCronogramaId: targetCronId,
        materiasCores: parsedResult.materiasCores
      });

      onClose();
    }
  };

  const activeCronogramaObj = cronogramas.find(c => c.id === activeCronogramaId);
  const parsedCards = parsedResult?.cards || [];
  const fullBackupPreview = parsedResult?.fullBackup || null;

  const summary = {
    total: parsedCards.length,
    materias: new Set(parsedCards.map(c => c.materia)).size,
    concluidos: parsedCards.filter(c => c.lido).length,
    comQuestoes: parsedCards.filter(c => c.qFeitas && Number(c.qTotal) > 0).length,
    comData: parsedCards.filter(c => Boolean(c.data)).length
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-3xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-zinc-200 text-zinc-800">
              <Upload className="w-3.5 h-3.5" />
            </span>
            <div>
              <h2 className="font-sans font-semibold text-base text-zinc-900 leading-tight">
                Importar Cronograma (Markdown ou JSON)
              </h2>
              <p className="text-[11px] text-zinc-500">
                Aceita o formato simplificado de cards (.md / .json), tabelas, listas rápidas ou backup completo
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
          {/* File Dropzone + Quick Template Box */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`p-4 border-2 border-dashed rounded-xl text-center transition-colors flex flex-col items-center justify-center ${
                isDragging
                  ? 'border-zinc-900 bg-zinc-100'
                  : 'border-zinc-300 bg-zinc-50/50 hover:border-zinc-400'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4 text-zinc-500" />
                <FileJson className="w-4 h-4 text-zinc-500" />
              </div>
              <p className="text-[11px] text-zinc-500 mb-2">
                Arraste um arquivo <code className="font-mono text-zinc-800">.md</code> ou <code className="font-mono text-zinc-800">.json</code> aqui
              </p>
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-200 rounded-md text-xs font-semibold text-zinc-800 shadow-2xs hover:bg-zinc-50 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Escolher arquivo</span>
                </span>
                <input
                  type="file"
                  accept=".json,.md,.markdown,.txt,text/plain,text/markdown,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Template Switcher */}
            <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                  Modelos Prontos
                </span>
                <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTemplateFormat('md')}
                    className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                      templateFormat === 'md' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateFormat('json')}
                    className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                      templateFormat === 'json' ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    JSON (.json)
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-zinc-500 leading-snug">
                Estrutura simples contendo todos os campos de um card: data, tipo, matéria, nome, concluído, questões, lei seca, jurisprudência, notas, checklist e revisões.
              </p>

              <div className="flex items-center flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleInsertTemplate}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-zinc-200 rounded-md text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100 shadow-2xs transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-600" />
                  <span>Carregar exemplo</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-zinc-200 rounded-md text-[11px] font-medium text-zinc-700 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  {copiedTemplate ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedTemplate ? 'Copiado!' : 'Copiar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTemplateFile(templateFormat)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-zinc-200 rounded-md text-[11px] font-medium text-zinc-700 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Baixar .{templateFormat}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Structure Cheat Sheet */}
          <div className="border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50/40">
            <button
              type="button"
              onClick={() => setShowGuide(prev => !prev)}
              className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-zinc-700 hover:bg-zinc-100/70 transition-colors cursor-pointer"
            >
              <span>Ver guia rápido da estrutura de cards (Markdown e JSON)</span>
              {showGuide ? <ChevronUp className="w-4 h-4 text-zinc-500" /> : <ChevronDown className="w-4 h-4 text-zinc-500" />}
            </button>

            {showGuide && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-zinc-200 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className="space-y-1.5">
                  <div className="font-semibold text-zinc-800">Markdown (.md) — Blocos de Card</div>
                  <pre className="p-2.5 rounded-lg bg-white border border-zinc-200 font-mono text-[10px] text-zinc-700 overflow-x-auto leading-relaxed">
{`## Direito Constitucional

### [x] Nome do Card
- **Data:** 2026-09-01 (ou 01/09/2026)
- **Tipo:** Doutrina | Lei Seca | Jurisprudência
- **Questões:** 30/40
- **Lei Seca:** Art. 5º da CF/88
- **Jurisprudência:** ADI 5766 STF
- **Notas:** Resumo livre
- **Checklist:**
  - [x] Sub-tópico 1
- **Revisões:**
  - [ ] 7d | 2026-09-08`}
                  </pre>
                  <p className="text-[10px] text-zinc-500">
                    Também aceita tabelas Markdown (<code className="font-mono">| Data | Matéria | Nome | Tipo | Questões |</code>) e listas rápidas com <code className="font-mono">|</code>.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="font-semibold text-zinc-800">JSON (.json) — Estrutura Limpa</div>
                  <pre className="p-2.5 rounded-lg bg-white border border-zinc-200 font-mono text-[10px] text-zinc-700 overflow-x-auto leading-relaxed">
{`{
  "cronograma": { "nome": "Meu Concurso", "dataProva": "2026-11-29" },
  "cards": [
    {
      "data": "2026-09-01",
      "materia": "Constitucional",
      "nome": "Direitos Fundamentais",
      "tipo": "Doutrina",
      "concluido": true,
      "questoes": { "acertos": 30, "total": 40 },
      "artigosLei": "Art. 5º CF/88",
      "jurisprudencia": "ADI 5766",
      "notas": "Resumo livre"
    }
  ]
}`}
                  </pre>
                  <p className="text-[10px] text-zinc-500">
                    A dificuldade é calculada automaticamente pelas questões (≥70% Fácil, 46–69% Médio, ≤45% Difícil).
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Conteúdo do Arquivo / Texto
              </label>
              {parsedResult && parsedResult.format !== 'unknown' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-[10px] font-semibold text-zinc-700">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>{parsedResult.formatLabel}</span>
                </span>
              )}
            </div>
            <textarea
              value={content}
              onChange={(e) => handleTextChange(e.target.value)}
              rows={6}
              placeholder="Cole aqui seu Markdown (.md), JSON simplificado de cards ou backup completo..."
              className="w-full text-xs p-3 font-mono bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900 focus:bg-white leading-relaxed"
            />
          </div>

          {/* Error display */}
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Destination Selector */}
          {(parsedCards.length > 0 || fullBackupPreview) && (
            <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                Como deseja aplicar os dados importados?
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('new_cronograma')}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                    importMode === 'new_cronograma'
                      ? 'bg-white border-zinc-900 ring-1 ring-zinc-900/10 font-semibold text-zinc-900 shadow-2xs'
                      : 'bg-zinc-100/70 border-zinc-200 text-zinc-600 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-zinc-800 font-semibold">
                    <Plus className="w-3.5 h-3.5 text-zinc-900" />
                    <span>Novo Cronograma</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-normal">
                    Cria um cronograma separado com esses cards
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setImportMode('append_current')}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                    importMode === 'append_current'
                      ? 'bg-white border-zinc-900 ring-1 ring-zinc-900/10 font-semibold text-zinc-900 shadow-2xs'
                      : 'bg-zinc-100/70 border-zinc-200 text-zinc-600 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-zinc-800 font-semibold">
                    <Layers className="w-3.5 h-3.5 text-zinc-900" />
                    <span>Adicionar ao Atual</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-normal truncate">
                    Acrescenta em {activeCronogramaObj?.nome || 'Cronograma Atual'}
                  </p>
                </button>

                {fullBackupPreview ? (
                  <button
                    type="button"
                    onClick={() => setImportMode('full_backup')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      importMode === 'full_backup'
                        ? 'bg-white border-zinc-900 ring-1 ring-zinc-900/10 font-semibold text-zinc-900 shadow-2xs'
                        : 'bg-zinc-100/70 border-zinc-200 text-zinc-600 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 text-zinc-800 font-semibold">
                      <FileJson className="w-3.5 h-3.5 text-zinc-900" />
                      <span>Restaurar Backup</span>
                    </div>
                    <p className="text-[10px] text-zinc-500 font-normal">
                      Substitui todo o estado da aplicação
                    </p>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setImportMode('replace_current')}
                    className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      importMode === 'replace_current'
                        ? 'bg-white border-zinc-900 ring-1 ring-zinc-900/10 font-semibold text-zinc-900 shadow-2xs'
                        : 'bg-zinc-100/70 border-zinc-200 text-zinc-600 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 text-zinc-800 font-semibold">
                      <Upload className="w-3.5 h-3.5 text-zinc-900" />
                      <span>Substituir Atual</span>
                    </div>
                    <p className="text-[10px] text-zinc-500 font-normal">
                      Troca todos os cards do cronograma atual
                    </p>
                  </button>
                )}
              </div>

              {/* Options for New Cronograma */}
              {importMode === 'new_cronograma' && (
                <div className="pt-2.5 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-1">
                      Nome do novo cronograma *
                    </label>
                    <input
                      type="text"
                      required
                      value={newCronogramaNome}
                      onChange={(e) => setNewCronogramaNome(e.target.value)}
                      placeholder="Ex.: TJ-MA 2026 (Magistratura)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-hidden focus:border-zinc-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-1">
                      Vincular a um edital (opcional)
                    </label>
                    <select
                      value={newCronogramaEditalId}
                      onChange={(e) => setNewCronogramaEditalId(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-md text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
                    >
                      <option value="">Nenhum vínculo (Independente)</option>
                      {editais.map(e => (
                        <option key={e.id} value={e.id}>{e.nome} — {e.cargo || 'Geral'}</option>
                      ))}
                    </select>
                  </div>

                  {parsedResult?.cronogramaMeta?.dataProva && (
                    <div className="sm:col-span-2 text-[11px] text-zinc-600 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                      <span>
                        Data da prova detectada no arquivo: <strong className="font-mono text-zinc-900">{formatarDataBr(parsedResult.cronogramaMeta.dataProva)}</strong>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Rich Cards Preview */}
          {parsedCards.length > 0 && importMode !== 'full_backup' && (
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{summary.total} {summary.total === 1 ? 'card identificado' : 'cards identificados'}</span>
                </div>
                <div className="flex items-center flex-wrap gap-2 text-[11px] font-mono text-emerald-800">
                  <span>{summary.materias} matérias</span>
                  <span>•</span>
                  <span>{summary.comData} c/ data</span>
                  <span>•</span>
                  <span>{summary.concluidos} lidos</span>
                  <span>•</span>
                  <span>{summary.comQuestoes} c/ questões</span>
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto border border-emerald-200 rounded-lg bg-white divide-y divide-zinc-100">
                {parsedCards.slice(0, 15).map((pt, idx) => {
                  const pct = calcularPercentualAcerto(pt);
                  const dif = calcularDificuldadeAutomatica(pt);
                  const difInfo = getDificuldadeInfo(dif);
                  const hasQ = pt.qFeitas && Number(pt.qTotal) > 0;
                  const subCount = pt.subTopicos?.length || 0;
                  const revCount = pt.revisoesEspacadas?.length || 0;

                  return (
                    <div key={idx} className="p-2.5 space-y-1 text-[11px]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 flex items-start gap-2">
                          <span
                            className={`mt-0.5 w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 ${
                              pt.lido
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-zinc-300 bg-white'
                            }`}
                          >
                            {pt.lido && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="font-semibold text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded text-[10px]">
                                {pt.materia}
                              </span>
                              <span className={`font-medium text-zinc-900 ${pt.lido ? 'line-through text-zinc-400' : ''}`}>
                                {pt.titulo}
                              </span>
                            </div>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-zinc-100 text-zinc-700 shrink-0">
                          {pt.tipoEstudo === 'lei_seca' && <Scale className="w-3 h-3 text-zinc-600" />}
                          {pt.tipoEstudo === 'jurisprudencia' && <Landmark className="w-3 h-3 text-[#8C1C2C]" />}
                          {(pt.tipoEstudo || 'doutrina') === 'doutrina' && <BookOpen className="w-3 h-3 text-[#EA580C]" />}
                          <span>{tipoEstudoToLabel(pt.tipoEstudo)}</span>
                        </span>
                      </div>

                      <div className="pl-5 flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-zinc-500">
                        <span className="font-mono text-zinc-600">
                          {pt.datas && pt.datas.length > 1
                            ? `${pt.datas.map(formatarDataBr).join(', ')}`
                            : pt.data
                              ? formatarDataBr(pt.data)
                              : 'Sem data'}
                        </span>

                        {hasQ && (
                          <span className={`font-semibold px-1.5 py-0.2 rounded border ${difInfo.badgeClass}`}>
                            Questões {pt.qAcertos || 0}/{pt.qTotal} ({pct}% • {difInfo.label})
                          </span>
                        )}

                        {pt.artigosLei && (
                          <span className="text-zinc-600 truncate max-w-[180px]" title={pt.artigosLei}>
                            Lei: {pt.artigosLei}
                          </span>
                        )}

                        {pt.jurisprudenciaRef && (
                          <span className="text-zinc-600 truncate max-w-[180px]" title={pt.jurisprudenciaRef}>
                            Juris: {pt.jurisprudenciaRef}
                          </span>
                        )}

                        {subCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-zinc-600">
                            <ListChecks className="w-3 h-3" />
                            <span>{pt.subTopicos!.filter(s => s.concluido).length}/{subCount}</span>
                          </span>
                        )}

                        {revCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-indigo-700">
                            <RotateCcw className="w-3 h-3" />
                            <span>{revCount} rev.</span>
                          </span>
                        )}

                        {pt.notas && (
                          <span className="italic text-zinc-400 truncate max-w-[200px]" title={pt.notas}>
                            "{pt.notas}"
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {parsedCards.length > 15 && (
                  <div className="p-2 text-center text-zinc-400 font-mono text-[10px]">
                    + {parsedCards.length - 15} outros cards prontos para importar
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Full JSON Backup Preview */}
          {fullBackupPreview && importMode === 'full_backup' && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Backup Completo JSON Válido</span>
              </div>
              <p className="text-emerald-700">
                Contém <strong>{fullBackupPreview.pontos.length}</strong> cards de estudo,{' '}
                <strong>{fullBackupPreview.cronogramas?.length || 1}</strong> cronogramas e{' '}
                <strong>{fullBackupPreview.editais?.length || 0}</strong> editais.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 rounded-lg transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={parsedCards.length === 0 && !fullBackupPreview}
            onClick={handleApply}
            className="px-4 py-1.5 text-xs font-semibold bg-zinc-900 disabled:opacity-50 hover:bg-black text-white rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            {importMode === 'new_cronograma'
              ? `Criar Cronograma (${parsedCards.length} cards)`
              : importMode === 'append_current'
                ? `Adicionar ${parsedCards.length} cards`
                : importMode === 'replace_current'
                  ? `Substituir por ${parsedCards.length} cards`
                  : 'Restaurar Backup Completo'}
          </button>
        </div>
      </div>
    </div>
  );
};
