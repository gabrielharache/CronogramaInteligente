import React, { useState, useMemo } from 'react';
import { PontoEstudo, TipoEstudo } from '../../types';
import { getTipoEstudoConfig } from '../../utils/helpers';
import { 
  X, 
  Layers, 
  Check, 
  CheckSquare, 
  Square, 
  Search, 
  BookOpen, 
  Scale, 
  Landmark, 
  ArrowRight,
  Sparkles,
  AlertCircle
} from 'lucide-react';

interface BulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  pontos: PontoEstudo[];
  allPontos: PontoEstudo[];
  materias: string[];
  materiasCores: Record<string, string>;
  onApplyBatch: (ids: string[], update: Partial<PontoEstudo>) => void;
  initialSelectedIds?: string[];
}

type ScopeMode = 'selection' | 'filtered' | 'materia' | 'tipo_atual';

export const BulkEditModal: React.FC<BulkEditModalProps> = ({
  isOpen,
  onClose,
  pontos,
  allPontos,
  materias,
  materiasCores,
  onApplyBatch,
  initialSelectedIds
}) => {
  const [scopeMode, setScopeMode] = useState<ScopeMode>(() => {
    return initialSelectedIds && initialSelectedIds.length > 0 ? 'selection' : 'filtered';
  });
  const [selectedMateria, setSelectedMateria] = useState<string>(materias[0] || '');
  const [selectedTipoAtual, setSelectedTipoAtual] = useState<TipoEstudo>('lei_seca');
  const [targetTipo, setTargetTipo] = useState<TipoEstudo>('doutrina');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Custom manual selection set
  const [manualSelection, setManualSelection] = useState<Set<string>>(() => {
    return new Set(initialSelectedIds || []);
  });

  // Keep manualSelection updated when modal opens with initialSelectedIds
  React.useEffect(() => {
    if (isOpen) {
      if (initialSelectedIds && initialSelectedIds.length > 0) {
        setManualSelection(new Set(initialSelectedIds));
        setScopeMode('selection');
      } else {
        setScopeMode('filtered');
      }
    }
  }, [isOpen, initialSelectedIds]);

  // Compute points eligible for batch edit based on selected scope
  const targetPoints = useMemo(() => {
    if (scopeMode === 'selection') {
      return allPontos.filter(p => manualSelection.has(p.id));
    }
    if (scopeMode === 'filtered') {
      return pontos;
    }
    if (scopeMode === 'materia') {
      return allPontos.filter(p => p.materia === selectedMateria);
    }
    if (scopeMode === 'tipo_atual') {
      return allPontos.filter(p => (p.tipoEstudo || 'doutrina') === selectedTipoAtual);
    }
    return [];
  }, [scopeMode, allPontos, pontos, manualSelection, selectedMateria, selectedTipoAtual]);

  // Filtered list for manual checklist view
  const manualList = useMemo(() => {
    let list = allPontos;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => 
        p.titulo.toLowerCase().includes(q) || 
        p.materia.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allPontos, searchQuery]);

  if (!isOpen) return null;

  const toggleSelectPoint = (id: string) => {
    setManualSelection(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllManual = () => {
    const next = new Set(manualList.map(p => p.id));
    setManualSelection(next);
  };

  const handleClearAllManual = () => {
    setManualSelection(new Set());
  };

  const handleApply = () => {
    const idsToUpdate = targetPoints.map(p => p.id);
    if (idsToUpdate.length === 0) return;

    onApplyBatch(idsToUpdate, { tipoEstudo: targetTipo });
    onClose();
  };

  const targetConfig = getTipoEstudoConfig(targetTipo);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div 
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-6 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 bg-zinc-50/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-zinc-900 text-white shadow-2xs">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-sans font-bold text-base sm:text-lg text-zinc-900 leading-tight">
                Alteração em Lote de Tipos de Estudo
              </h2>
              <p className="text-xs text-zinc-500">
                Altere múltiplos tópicos de uma vez entre Doutrina, Lei Seca e Jurisprudência
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Step 1: Choose Target Scope */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-2">
              1. Selecione quais tópicos serão alterados
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setScopeMode('filtered')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scopeMode === 'filtered'
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <div className="text-xs font-bold leading-tight">Filtrados na tela</div>
                <div className={`text-[11px] mt-1 ${scopeMode === 'filtered' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  {pontos.length} tópicos
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('materia')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scopeMode === 'materia'
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <div className="text-xs font-bold leading-tight">Por Matéria</div>
                <div className={`text-[11px] mt-1 ${scopeMode === 'materia' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Toda a matéria
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('tipo_atual')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scopeMode === 'tipo_atual'
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <div className="text-xs font-bold leading-tight">Por Tipo Atual</div>
                <div className={`text-[11px] mt-1 ${scopeMode === 'tipo_atual' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Mudar todos de X
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScopeMode('selection')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scopeMode === 'selection'
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                    : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <div className="text-xs font-bold leading-tight">Escolher na lista</div>
                <div className={`text-[11px] mt-1 ${scopeMode === 'selection' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  {manualSelection.size} selecionados
                </div>
              </button>
            </div>

            {/* Sub-controls based on chosen scope */}
            {scopeMode === 'materia' && (
              <div className="mt-3 p-3 bg-zinc-50 border border-zinc-200 rounded-xl flex items-center gap-3">
                <span className="text-xs font-semibold text-zinc-700 shrink-0">Matéria:</span>
                <select
                  value={selectedMateria}
                  onChange={(e) => setSelectedMateria(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 font-semibold focus:outline-hidden focus:border-zinc-900 cursor-pointer"
                >
                  {materias.map(m => {
                    const count = allPontos.filter(p => p.materia === m).length;
                    return (
                      <option key={m} value={m}>
                        {m} ({count} tópicos)
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {scopeMode === 'tipo_atual' && (
              <div className="mt-3 p-3 bg-zinc-50 border border-zinc-200 rounded-xl flex items-center gap-3">
                <span className="text-xs font-semibold text-zinc-700 shrink-0">Tipo Atual:</span>
                <div className="grid grid-cols-3 gap-2 flex-1">
                  {(['doutrina', 'lei_seca', 'jurisprudencia'] as TipoEstudo[]).map(t => {
                    const cfg = getTipoEstudoConfig(t);
                    const count = allPontos.filter(p => (p.tipoEstudo || 'doutrina') === t).length;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedTipoAtual(t)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          selectedTipoAtual === t
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                        }`}
                      >
                        <span>{cfg.label}</span>
                        <span className="text-[10px] opacity-75 font-mono">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {scopeMode === 'selection' && (
              <div className="mt-3 border border-zinc-200 rounded-xl p-3 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por tópico ou matéria..."
                      className="w-full pl-8 pr-3 py-1 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-800 placeholder-zinc-400 focus:outline-hidden"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllManual}
                      className="text-[11px] font-semibold text-zinc-700 hover:text-zinc-900 px-2 py-1 bg-white border border-zinc-200 rounded-md cursor-pointer"
                    >
                      Selecionar todos ({manualList.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllManual}
                      className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-800 px-2 py-1 hover:bg-white rounded-md cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-zinc-200/60 bg-white border border-zinc-200 rounded-lg">
                  {manualList.map(p => {
                    const isSelected = manualSelection.has(p.id);
                    const curCfg = getTipoEstudoConfig(p.tipoEstudo);
                    return (
                      <div
                        key={p.id}
                        onClick={() => toggleSelectPoint(p.id)}
                        className={`px-3 py-2 flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                          isSelected ? 'bg-zinc-100/80 font-medium' : 'hover:bg-zinc-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-zinc-900 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-400 shrink-0" />
                          )}
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: materiasCores[p.materia] || '#8C1C2C' }}
                          />
                          <span className="font-bold text-[11px] text-zinc-500 shrink-0">{p.materia}</span>
                          <span className="truncate text-zinc-800">{p.titulo}</span>
                        </div>

                        <span className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${curCfg.badgeBg} ${curCfg.badgeText} ${curCfg.badgeBorder}`}>
                          {curCfg.shortLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Choose New Destination Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-2">
              2. Escolha o novo tipo de estudo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Doutrina */}
              <button
                type="button"
                onClick={() => setTargetTipo('doutrina')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                  targetTipo === 'doutrina'
                    ? 'bg-zinc-900 border-zinc-900 text-white shadow-sm ring-1 ring-zinc-900'
                    : 'bg-white border-zinc-200 text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50/80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    targetTipo === 'doutrina' ? 'bg-zinc-800 text-orange-400' : 'bg-orange-50 text-[#EA580C]'
                  }`}>
                    <BookOpen className="w-4 h-4" />
                  </div>
                  {targetTipo === 'doutrina' && (
                    <span className="w-5 h-5 rounded-full bg-white text-zinc-900 flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className={`font-bold text-sm ${targetTipo === 'doutrina' ? 'text-white' : 'text-zinc-900'}`}>
                  Doutrina
                </div>
                <div className={`text-[11px] mt-1 line-clamp-1 ${targetTipo === 'doutrina' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Teoria, livros e sinopses
                </div>
              </button>

              {/* Lei Seca */}
              <button
                type="button"
                onClick={() => setTargetTipo('lei_seca')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                  targetTipo === 'lei_seca'
                    ? 'bg-zinc-900 border-zinc-900 text-white shadow-sm ring-1 ring-zinc-900'
                    : 'bg-white border-zinc-200 text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50/80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    targetTipo === 'lei_seca' ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-100 text-[#71717A]'
                  }`}>
                    <Scale className="w-4 h-4" />
                  </div>
                  {targetTipo === 'lei_seca' && (
                    <span className="w-5 h-5 rounded-full bg-white text-zinc-900 flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className={`font-bold text-sm ${targetTipo === 'lei_seca' ? 'text-white' : 'text-zinc-900'}`}>
                  Lei Seca
                </div>
                <div className={`text-[11px] mt-1 line-clamp-1 ${targetTipo === 'lei_seca' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Artigos, códigos e legislação
                </div>
              </button>

              {/* Jurisprudência */}
              <button
                type="button"
                onClick={() => setTargetTipo('jurisprudencia')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer relative ${
                  targetTipo === 'jurisprudencia'
                    ? 'bg-zinc-900 border-zinc-900 text-white shadow-sm ring-1 ring-zinc-900'
                    : 'bg-white border-zinc-200 text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50/80'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    targetTipo === 'jurisprudencia' ? 'bg-zinc-800 text-rose-300' : 'bg-rose-50 text-[#8C1C2C]'
                  }`}>
                    <Landmark className="w-4 h-4" />
                  </div>
                  {targetTipo === 'jurisprudencia' && (
                    <span className="w-5 h-5 rounded-full bg-white text-zinc-900 flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className={`font-bold text-sm ${targetTipo === 'jurisprudencia' ? 'text-white' : 'text-zinc-900'}`}>
                  Jurisprudência
                </div>
                <div className={`text-[11px] mt-1 line-clamp-1 ${targetTipo === 'jurisprudencia' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Súmulas e informativos STF/STJ
                </div>
              </button>
            </div>
          </div>

          {/* Step 3: Visual Preview & Confirmation Banner */}
          <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-white border border-zinc-200 text-zinc-700 shrink-0 mt-0.5">
              {targetTipo === 'doutrina' && <BookOpen className="w-4 h-4 text-[#EA580C]" />}
              {targetTipo === 'lei_seca' && <Scale className="w-4 h-4 text-[#71717A]" />}
              {targetTipo === 'jurisprudencia' && <Landmark className="w-4 h-4 text-[#8C1C2C]" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <span>Resumo da Operação</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white font-mono font-bold text-zinc-700 border border-zinc-200">
                  {targetPoints.length} {targetPoints.length === 1 ? 'tópico' : 'tópicos'}
                </span>
              </div>
              <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                Todos os <strong>{targetPoints.length} tópicos selecionados</strong> serão convertidos para <strong>{targetConfig.label}</strong> com seu respectivo ícone no cronograma e calendário.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-200 bg-zinc-50/80 shrink-0">
          <div className="text-xs text-zinc-500 font-medium">
            {targetPoints.length === 0 ? (
              <span className="text-amber-700 flex items-center gap-1 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> Nenhum tópico selecionado
              </span>
            ) : (
              <span>{targetPoints.length} tópicos prontos para alteração</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={targetPoints.length === 0}
              onClick={handleApply}
              className={`px-5 py-2 text-xs font-bold rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
                targetPoints.length > 0
                  ? 'bg-zinc-900 hover:bg-black text-white hover:shadow-md'
                  : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Aplicar a {targetPoints.length} tópicos</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
