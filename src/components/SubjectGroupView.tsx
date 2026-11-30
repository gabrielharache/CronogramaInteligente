import React, { useState, useMemo } from 'react';
import { PontoEstudo } from '../types';
import { StudyPointCard } from './StudyPointCard';
import { DetailDrawerTab } from './modals/DetailPontoModal';
import { ChevronDown, ChevronRight, Plus, GripVertical } from 'lucide-react';

interface SubjectGroupViewProps {
  pontos: PontoEstudo[];
  materiasCores: Record<string, string>;
  onUpdatePonto: (id: string, updated: Partial<PontoEstudo>) => void;
  onDeletePonto: (id: string) => void;
  onEditPonto: (ponto: PontoEstudo) => void;
  onOpenDetail?: (ponto: PontoEstudo, tab?: DetailDrawerTab) => void;
  onDuplicatePonto: (ponto: PontoEstudo) => void;
  onSplitPonto?: (ponto: PontoEstudo) => void;
  onNovoPontoNaMateria: (materia: string) => void;
  onMovePonto?: (id: string, direction: 'up' | 'down') => void;
  onStartFocus?: (ponto: PontoEstudo) => void;
  materiaOrder?: string[];
  onUpdateMateriaOrder?: (newOrder: string[]) => void;
  onReorderPontos?: (
    materia: string,
    cronogramaId: string | undefined,
    orderedIds: string[]
  ) => void;
}

export const SubjectGroupView: React.FC<SubjectGroupViewProps> = ({
  pontos,
  materiasCores,
  onUpdatePonto,
  onDeletePonto,
  onEditPonto,
  onOpenDetail,
  onDuplicatePonto,
  onSplitPonto,
  onNovoPontoNaMateria,
  onMovePonto,
  onStartFocus,
  materiaOrder,
  onUpdateMateriaOrder,
  onReorderPontos
}) => {
  const grouped: Record<string, PontoEstudo[]> = {};
  (pontos || []).forEach((p) => {
    if (!grouped[p.materia]) grouped[p.materia] = [];
    grouped[p.materia].push(p);
  });

  const subjectNames = useMemo(() => {
    const rawNames = Object.keys(grouped);
    if (materiaOrder && materiaOrder.length > 0) {
      const orderMap = new Map<string, number>(materiaOrder.map((m, idx) => [m, idx]));
      return [...rawNames].sort((a, b) => {
        const idxA = orderMap.has(a) ? orderMap.get(a)! : 9999;
        const idxB = orderMap.has(b) ? orderMap.get(b)! : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return a.localeCompare(b, 'pt');
      });
    }
    return [...rawNames].sort((a, b) => a.localeCompare(b, 'pt'));
  }, [grouped, materiaOrder]);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [draggedSubject, setDraggedSubject] = useState<string | null>(null);
  const [dragEnabledSubject, setDragEnabledSubject] = useState<string | null>(null);
  const [draggedTopicId, setDraggedTopicId] = useState<string | null>(null);
  const [dragEnabledTopic, setDragEnabledTopic] = useState<string | null>(null);

  const toggleSubject = (materia: string) => {
    setCollapsed((prev) => ({ ...prev, [materia]: !prev[materia] }));
  };

  const handleExpandAll = () => setCollapsed({});
  const handleCollapseAll = () => {
    const next: Record<string, boolean> = {};
    subjectNames.forEach((m) => {
      next[m] = true;
    });
    setCollapsed(next);
  };

  const handleSubjectDragStart = (e: React.DragEvent, materia: string) => {
    setDraggedSubject(materia);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleSubjectDragOver = (e: React.DragEvent, targetMateria: string) => {
    e.preventDefault();
    if (!draggedSubject || draggedSubject === targetMateria) return;
    const currentIndex = subjectNames.indexOf(draggedSubject);
    const targetIndex = subjectNames.indexOf(targetMateria);
    if (currentIndex !== -1 && targetIndex !== -1) {
      const newOrder = [...subjectNames];
      newOrder.splice(currentIndex, 1);
      newOrder.splice(targetIndex, 0, draggedSubject);
      onUpdateMateriaOrder?.(newOrder);
    }
  };

  const handleSubjectDragEnd = () => {
    setDraggedSubject(null);
    setDragEnabledSubject(null);
  };

  const handleTopicDragStart = (e: React.DragEvent, id: string) => {
    setDraggedTopicId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTopicDragOver = (
    e: React.DragEvent,
    targetId: string,
    targetMateria: string,
    siblingItems: PontoEstudo[]
  ) => {
    e.preventDefault();
    if (!draggedTopicId) return;
    const draggedPonto = pontos.find((p) => p.id === draggedTopicId);
    if (!draggedPonto || draggedPonto.materia !== targetMateria) return;

    const currentIndex = siblingItems.findIndex((p) => p.id === draggedTopicId);
    const targetIndex = siblingItems.findIndex((p) => p.id === targetId);
    if (currentIndex !== -1 && targetIndex !== -1 && currentIndex !== targetIndex) {
      const nextItems = [...siblingItems];
      const [removed] = nextItems.splice(currentIndex, 1);
      nextItems.splice(targetIndex, 0, removed);
      const orderedIds = nextItems.map((p) => p.id);
      onReorderPontos?.(targetMateria, draggedPonto.cronogramaId, orderedIds);
    }
  };

  const handleTopicDragEnd = () => {
    setDraggedTopicId(null);
    setDragEnabledTopic(null);
  };

  if (subjectNames.length === 0) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center my-6">
        <p className="text-sm text-zinc-500">Nenhum ponto de estudo encontrado para agrupar.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Contextual Subject Controls Bar */}
      <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-zinc-500">
        <span className="font-mono tabular-nums">
          {subjectNames.length} {subjectNames.length === 1 ? 'matéria' : 'matérias'}
        </span>

        {subjectNames.length > 1 && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleExpandAll}
              className="hover:text-zinc-900 transition-colors cursor-pointer"
            >
              Abrir tudo
            </button>
            <span className="text-zinc-300" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="hover:text-zinc-900 transition-colors cursor-pointer"
            >
              Fechar tudo
            </button>
          </div>
        )}
      </div>

      {subjectNames.map((materia) => {
        const rawItems = grouped[materia] || [];
        const items = [...rawItems].sort((a, b) => {
          const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
          const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
          if (oA !== oB) return oA - oB;
          return (a.createdAt || 0) - (b.createdAt || 0);
        });
        const color = materiasCores[materia] || '#3F3F46';
        const isCollapsed = Boolean(collapsed[materia]);

        const total = items.length;
        const lidos = items.filter((i) => i.lido).length;
        const pctLeitura = total > 0 ? Math.round((lidos / total) * 100) : 0;

        let qTotal = 0;
        let qAcertos = 0;
        items.forEach((i) => {
          const t = typeof i.qTotal === 'number' ? i.qTotal : parseInt(String(i.qTotal), 10);
          const a = typeof i.qAcertos === 'number' ? i.qAcertos : parseInt(String(i.qAcertos), 10);
          if (t && !isNaN(t) && t > 0) {
            qTotal += t;
            qAcertos += !isNaN(a) ? Math.min(a, t) : 0;
          }
        });
        const pctAcertos = qTotal > 0 ? Math.round((qAcertos / qTotal) * 100) : null;

        return (
          <div
            key={materia}
            draggable={dragEnabledSubject === materia}
            onDragStart={(e) => handleSubjectDragStart(e, materia)}
            onDragOver={(e) => handleSubjectDragOver(e, materia)}
            onDragEnd={handleSubjectDragEnd}
            className={`bg-white border rounded-xl overflow-hidden transition-colors ${
              draggedSubject === materia
                ? 'opacity-40 border-dashed border-zinc-400'
                : 'border-zinc-200'
            }`}
          >
            {/* Clean Unboxed Subject Header */}
            <div
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer bg-zinc-50/70 hover:bg-zinc-100/70 border-b border-zinc-200/70 transition-colors"
              onClick={() => toggleSubject(materia)}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="p-1 -ml-1 cursor-grab active:cursor-grabbing text-zinc-400 hover:text-zinc-600 rounded transition-colors shrink-0"
                  onMouseEnter={() => setDragEnabledSubject(materia)}
                  onMouseLeave={() => setDragEnabledSubject(null)}
                  onClick={(e) => e.stopPropagation()}
                  title="Arrastar para reordenar matéria"
                >
                  <GripVertical className="w-4 h-4" />
                </div>

                <span className="text-zinc-500 shrink-0">
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>

                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />

                <h3 className="font-sans font-semibold text-sm sm:text-[15px] text-zinc-900 truncate">
                  {materia}
                </h3>
              </div>

              <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500 pl-7 sm:pl-0 shrink-0">
                <span className="font-mono tabular-nums">
                  {lidos}/{total} ({pctLeitura}%)
                </span>

                {qTotal > 0 && (
                  <>
                    <span className="text-zinc-300" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {qTotal}q{' '}
                      {pctAcertos !== null && (
                        <strong
                          className={
                            pctAcertos >= 70
                              ? 'text-emerald-700'
                              : pctAcertos >= 46
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }
                        >
                          ({pctAcertos}%)
                        </strong>
                      )}
                    </span>
                  </>
                )}

                <div className="w-14 bg-zinc-200 h-1.5 rounded-full overflow-hidden hidden sm:block">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pctLeitura}%`, backgroundColor: color }}
                  />
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNovoPontoNaMateria(materia);
                  }}
                  className="p-1 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-200/70 rounded transition-colors cursor-pointer"
                  title={`Adicionar novo tópico em ${materia}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Flat Divided Topic Rows (No Cards-Within-Cards) */}
            {!isCollapsed && (
              <div>
                {items.map((ponto, idx) => (
                  <StudyPointCard
                    key={ponto.id}
                    ponto={ponto}
                    materiaCor={color}
                    onUpdate={(updated) => onUpdatePonto(ponto.id, updated)}
                    onDelete={() => onDeletePonto(ponto.id)}
                    onEdit={() => onEditPonto(ponto)}
                    onOpenDetail={
                      onOpenDetail ? (tab) => onOpenDetail(ponto, tab) : undefined
                    }
                    onDuplicate={() => onDuplicatePonto(ponto)}
                    onSplit={onSplitPonto ? () => onSplitPonto(ponto) : undefined}
                    onMoveUp={idx > 0 ? () => onMovePonto?.(ponto.id, 'up') : undefined}
                    onMoveDown={
                      idx < items.length - 1 ? () => onMovePonto?.(ponto.id, 'down') : undefined
                    }
                    onStartFocus={onStartFocus ? () => onStartFocus(ponto) : undefined}
                    draggable={dragEnabledTopic === ponto.id}
                    onDragStart={(e) => handleTopicDragStart(e, ponto.id)}
                    onDragOver={(e) => handleTopicDragOver(e, ponto.id, materia, items)}
                    onDragEnd={handleTopicDragEnd}
                    dragHandleProps={{
                      onMouseEnter: () => setDragEnabledTopic(ponto.id),
                      onMouseLeave: () => setDragEnabledTopic(null)
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
