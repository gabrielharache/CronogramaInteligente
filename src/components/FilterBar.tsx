import React, { useState } from 'react';
import { ViewMode, TipoEstudo, Cronograma } from '../types';
import {
  Search,
  Plus,
  X,
  SlidersHorizontal,
  Settings,
  Trash2,
  CalendarRange,
  CalendarDays,
  Layers,
  Palette,
  Upload,
  Download,
  Sliders
} from 'lucide-react';

interface FilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedMateria: string;
  onMateriaChange: (materia: string) => void;
  materias: string[];
  materiasCores: Record<string, string>;
  materiasCounts: Record<string, number>;
  cronogramas: Cronograma[];
  activeCronogramaId: string;
  onCronogramaChange: (id: string) => void;
  onOpenCronogramaManager: () => void;
  tipoEstudoFilter: TipoEstudo | 'todos';
  onTipoEstudoFilterChange: (tipo: TipoEstudo | 'todos') => void;
  tipoEstudoCounts: {
    todos: number;
    doutrina: number;
    lei_seca: number;
    jurisprudencia: number;
  };
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  diffFilter: string;
  onDiffFilterChange: (val: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (view: ViewMode) => void;
  onNovoPonto: () => void;
  totalFiltrados: number;
  totalGeral: number;
  onClearDates?: (scope: 'cronograma' | 'filtrados') => void;
  onOpenReorganize?: () => void;
  onOpenSubjectManager?: () => void;
  onOpenBulkEditModal?: () => void;
  onOpenImport?: () => void;
  onOpenExport?: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  search,
  onSearchChange,
  selectedMateria,
  onMateriaChange,
  materias,
  materiasCounts,
  onOpenCronogramaManager,
  tipoEstudoFilter,
  onTipoEstudoFilterChange,
  tipoEstudoCounts,
  statusFilter,
  onStatusFilterChange,
  diffFilter,
  onDiffFilterChange,
  viewMode,
  onViewModeChange,
  onNovoPonto,
  totalFiltrados,
  totalGeral,
  onClearDates,
  onOpenReorganize,
  onOpenSubjectManager,
  onOpenBulkEditModal,
  onOpenImport,
  onOpenExport
}) => {
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);

  const activeFilterCount =
    (selectedMateria !== 'todas' ? 1 : 0) +
    (statusFilter !== 'todos' ? 1 : 0) +
    (diffFilter !== 'todas' ? 1 : 0) +
    (tipoEstudoFilter !== 'todos' ? 1 : 0);

  const handleClearAllFilters = () => {
    onSearchChange('');
    onMateriaChange('todas');
    onStatusFilterChange('todos');
    onDiffFilterChange('todas');
    onTipoEstudoFilterChange('todos');
  };

  const tipoLabelMap: Record<TipoEstudo, string> = {
    doutrina: 'Doutrina',
    lei_seca: 'Lei Seca',
    jurisprudencia: 'Jurisprudência'
  };

  const statusLabelMap: Record<string, string> = {
    'pendentes-leitura': 'Pendentes',
    lidos: 'Estudados',
    'questoes-feitas': 'Com questões',
    '100-concluido': '100% concluídos'
  };

  const diffLabelMap: Record<string, string> = {
    facil: 'Fácil',
    medio: 'Médio',
    dificil: 'Difícil',
    sem: 'Sem questões'
  };

  return (
    <div className="space-y-3 mb-5">
      {/* Main Unified Toolbar Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        {/* Left: Segmented View Switcher */}
        <div className="inline-flex items-center p-0.5 bg-zinc-200/70 rounded-lg self-start shrink-0">
          {(
            [
              { id: 'materias', label: 'Matérias' },
              { id: 'semanal', label: 'Semanas' },
              { id: 'calendario', label: 'Mês' }
            ] as Array<{ id: ViewMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onViewModeChange(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === tab.id
                  ? 'bg-white text-zinc-900 shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right: Search + Filters Button + Tools Menu + Primary CTA */}
        <div className="flex items-center gap-2 flex-1 md:justify-end">
          {/* Compact Search */}
          <div className="relative flex-1 md:max-w-[260px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar tópico, lei ou nota..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-900"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filters Toggle Button */}
          <button
            type="button"
            onClick={() => setIsFiltersOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isFiltersOpen || activeFilterCount > 0
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:text-zinc-900'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filtros</span>
            {activeFilterCount > 0 && (
              <span className="font-mono text-[10px] bg-white/20 px-1.5 py-0.2 rounded tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Unified Cronograma Tools Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsToolsOpen((prev) => !prev)}
              className="inline-flex items-center justify-center p-1.5 bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300 rounded-lg transition-colors cursor-pointer"
              title="Ferramentas do cronograma"
              aria-label="Ferramentas do cronograma"
            >
              <Settings className="w-4 h-4" />
            </button>

            {isToolsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsToolsOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-60 bg-white border border-zinc-200 rounded-lg shadow-xl py-1.5 z-50 text-xs">
                  <div className="px-3 py-1 text-[11px] font-semibold text-zinc-400">
                    Organização
                  </div>

                  {onOpenReorganize && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenReorganize();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                    >
                      <CalendarDays className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Reorganizar datas</span>
                    </button>
                  )}

                  {onOpenSubjectManager && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenSubjectManager();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Cores e matérias</span>
                    </button>
                  )}

                  {onOpenBulkEditModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsToolsOpen(false);
                        onOpenBulkEditModal();
                      }}
                      className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Alterar tipos em lote</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsOpen(false);
                      onOpenCronogramaManager();
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Gerenciar cronogramas</span>
                  </button>

                  {(onOpenImport || onOpenExport) && (
                    <>
                      <div className="my-1 border-t border-zinc-100" />
                      <div className="px-3 py-1 text-[11px] font-semibold text-zinc-400">
                        Dados e Backup
                      </div>
                      {onOpenImport && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsToolsOpen(false);
                            onOpenImport();
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Importar (MD / JSON)</span>
                        </button>
                      )}
                      {onOpenExport && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsToolsOpen(false);
                            onOpenExport();
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Exportar cronograma</span>
                        </button>
                      )}
                    </>
                  )}

                  {onClearDates && (
                    <>
                      <div className="my-1 border-t border-zinc-100" />
                      {totalFiltrados < totalGeral && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsToolsOpen(false);
                            onClearDates('filtrados');
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <CalendarRange className="w-3.5 h-3.5" />
                          <span>Limpar datas filtradas ({totalFiltrados})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsOpen(false);
                          onClearDates('cronograma');
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Limpar todas as datas</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Primary CTA: Novo Ponto */}
          <button
            type="button"
            onClick={onNovoPonto}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-black text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo ponto</span>
          </button>
        </div>
      </div>

      {/* Collapsible Filter Panel (Shown on demand) */}
      {isFiltersOpen && (
        <div className="p-3.5 bg-white border border-zinc-200 rounded-xl space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Matéria
              </label>
              <select
                value={selectedMateria}
                onChange={(e) => onMateriaChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
              >
                <option value="todas">Todas as matérias</option>
                {materias.map((m) => (
                  <option key={m} value={m}>
                    {m} ({materiasCounts[m] || 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => onStatusFilterChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
              >
                <option value="todos">Todos os status</option>
                <option value="pendentes-leitura">Apenas pendentes</option>
                <option value="lidos">Apenas estudados</option>
                <option value="questoes-feitas">Com questões registradas</option>
                <option value="100-concluido">100% concluídos</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                Dificuldade (por acertos)
              </label>
              <select
                value={diffFilter}
                onChange={(e) => onDiffFilterChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-hidden focus:border-zinc-900 cursor-pointer"
              >
                <option value="todas">Todas as dificuldades</option>
                <option value="facil">Fácil (≥ 70%)</option>
                <option value="medio">Médio (46% a 69%)</option>
                <option value="dificil">Difícil (≤ 45%)</option>
                <option value="sem">Sem questões</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
            <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'todos', label: 'Todos', count: tipoEstudoCounts.todos },
                  { id: 'doutrina', label: 'Doutrina', count: tipoEstudoCounts.doutrina },
                  { id: 'lei_seca', label: 'Lei Seca', count: tipoEstudoCounts.lei_seca },
                  {
                    id: 'jurisprudencia',
                    label: 'Jurisprudência',
                    count: tipoEstudoCounts.jurisprudencia
                  }
                ] as Array<{ id: TipoEstudo | 'todos'; label: string; count: number }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onTipoEstudoFilterChange(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tipoEstudoFilter === opt.id
                      ? 'bg-white text-zinc-900 font-semibold shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="ml-1 font-mono text-[10px] text-zinc-400 tabular-nums">
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 hover:underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quiet Active Filter Summary Line */}
      {(activeFilterCount > 0 || search.trim()) && (
        <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-zinc-500">
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="font-mono text-zinc-700 font-semibold tabular-nums">
              {totalFiltrados} de {totalGeral} tópicos
            </span>
            {selectedMateria !== 'todas' && (
              <>
                <span className="text-zinc-300">·</span>
                <span>{selectedMateria}</span>
              </>
            )}
            {tipoEstudoFilter !== 'todos' && (
              <>
                <span className="text-zinc-300">·</span>
                <span>{tipoLabelMap[tipoEstudoFilter]}</span>
              </>
            )}
            {statusFilter !== 'todos' && (
              <>
                <span className="text-zinc-300">·</span>
                <span>{statusLabelMap[statusFilter] || statusFilter}</span>
              </>
            )}
            {diffFilter !== 'todas' && (
              <>
                <span className="text-zinc-300">·</span>
                <span>{diffLabelMap[diffFilter] || diffFilter}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleClearAllFilters}
            className="text-xs font-semibold text-zinc-700 hover:text-zinc-900 hover:underline cursor-pointer"
          >
            Limpar tudo
          </button>
        </div>
      )}
    </div>
  );
};
