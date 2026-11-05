import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { PontoEstudo, Cronograma, TipoEstudo } from '../../types';
import { hojeStr, formatarDataBr, getDiaDaSemana, getTipoEstudoConfig } from '../../utils/helpers';
import { 
  FixedWeeklySchedule,
  FixedWeeklySlot,
  ReorganizeStrategy,
  ReorganizePreset,
  ScheduledWeekSummary,
  loadReorganizePresets,
  saveReorganizePresetsToStorage,
  getDefaultBuiltInPresets,
  calculateScheduleFixedWeekly,
  calculateScheduleCycle,
  calculateSchedulePushAtrasados,
  REORG_PRESETS_STORAGE_KEY
} from '../../utils/scheduleReorganizer';
import { 
  X, 
  Calendar, 
  CheckCircle2, 
  Sparkles, 
  Plus, 
  Trash2, 
  ChevronUp, 
  ChevronDown, 
  Layers, 
  BookOpen, 
  Shuffle, 
  CalendarDays, 
  Zap, 
  Check, 
  Info, 
  Bookmark, 
  BookmarkPlus, 
  ArrowRight,
  Scale, 
  Landmark,
  Search,
  FileText, 
  Gavel, 
  Sliders, 
  RefreshCw, 
  Clock, 
  AlertCircle, 
  Split, 
  CheckSquare, 
  Square, 
  RotateCcw 
} from 'lucide-react';

interface ReorganizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  pontos: PontoEstudo[];
  activeCronograma?: Cronograma;
  materiasCores?: Record<string, string>;
  onApplyReorganize: (updatedPoints: PontoEstudo[]) => void;
  globalMateriaOrder?: string[];
  onUpdateMateriaOrder?: (order: string[]) => void;
  onBatchUpdatePontos?: (ids: string[], update: Partial<PontoEstudo>) => void;
}

const DIAS_CONFIG = [
  { id: 1, label: 'Segunda-feira', abrev: 'Seg', isFimDeSemana: false },
  { id: 2, label: 'Terça-feira', abrev: 'Ter', isFimDeSemana: false },
  { id: 3, label: 'Quarta-feira', abrev: 'Qua', isFimDeSemana: false },
  { id: 4, label: 'Quinta-feira', abrev: 'Qui', isFimDeSemana: false },
  { id: 5, label: 'Sexta-feira', abrev: 'Sex', isFimDeSemana: false },
  { id: 6, label: 'Sábado', abrev: 'Sáb', isFimDeSemana: true },
  { id: 0, label: 'Domingo', abrev: 'Dom', isFimDeSemana: true }
];

export const ReorganizeModal: React.FC<ReorganizeModalProps> = ({
  isOpen,
  onClose,
  pontos,
  activeCronograma,
  materiasCores = {},
  onApplyReorganize,
  globalMateriaOrder,
  onUpdateMateriaOrder,
  onBatchUpdatePontos
}) => {
  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<'grade_fixa' | 'ciclo' | 'empurrar' | 'tipos_lote' | 'preview'>('grade_fixa');
  const [startDate, setStartDate] = useState<string>(hojeStr());
  
  // Scope: 'pending' (apenas não estudados) ou 'all' (todos os tópicos inclusive concluídos)
  const [scope, setScope] = useState<'pending' | 'all'>('pending');

  // Strategy Mode
  const [strategy, setStrategy] = useState<ReorganizeStrategy>('grade_fixa');

  // Split management toggle: preserve multi-session splits or unify them
  const [preserveSplitSessions, setPreserveSplitSessions] = useState<boolean>(true);

  // Synced local copy of points reactive to internal batch modifications
  const [localPontos, setLocalPontos] = useState<PontoEstudo[]>(pontos);
  useEffect(() => {
    if (isOpen) {
      setLocalPontos(pontos);
    }
  }, [isOpen, pontos]);

  // Batch type alteration states inside ReorganizeModal
  const [batchScopeMode, setBatchScopeMode] = useState<'materia' | 'tipo_atual' | 'manual'>('materia');
  const [batchSelectedMateria, setBatchSelectedMateria] = useState<string>('todas');
  const [batchOnlyPending, setBatchOnlyPending] = useState<boolean>(true);
  const [batchSourceType, setBatchSourceType] = useState<TipoEstudo>('lei_seca');
  const [batchTargetType, setBatchTargetType] = useState<TipoEstudo>('doutrina');
  const [batchSearchQuery, setBatchSearchQuery] = useState<string>('');
  const [batchFilterMateria, setBatchFilterMateria] = useState<string>('todas');
  const [batchFilterType, setBatchFilterType] = useState<TipoEstudo | 'todos'>('todos');
  const [batchManualSelection, setBatchManualSelection] = useState<Set<string>>(new Set());

  // Available materias
  const allMaterias = useMemo(() => {
    return (Array.from(new Set(localPontos.map(p => p.materia))) as string[]).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [localPontos]);

  // Selected materias to be placed in calendar. Unselected will be removed from calendar and kept only in "Matérias" tab!
  const [selectedMaterias, setSelectedMaterias] = useState<string[]>([]);

  // Presets
  const [presets, setPresets] = useState<ReorganizePreset[]>(() => loadReorganizePresets());
  const [activePresetId, setActivePresetId] = useState<string>('builtin_grade_juridica');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [savePresetName, setSavePresetName] = useState('');
  const [savePresetDesc, setSavePresetDesc] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  // Grade Semanal Fixa State (0=Dom a 6=Sáb)
  const [fixedSchedule, setFixedSchedule] = useState<FixedWeeklySchedule>({
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    0: []
  });

  // Ciclo Rotativo State
  const [topicsPerDay, setTopicsPerDay] = useState<number>(2);
  const [studyDaysMode, setStudyDaysMode] = useState<'seg-sab' | 'seg-sex' | 'todos' | 'custom'>('seg-sab');
  const [customDays, setCustomDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [avoidSameSubjectPerDay, setAvoidSameSubjectPerDay] = useState<boolean>(true);
  const [materiaOrder, setMateriaOrder] = useState<string[]>([]);

  // Preview Selected Week
  const [selectedPreviewWeek, setSelectedPreviewWeek] = useState<number>(1);
  const [previewViewMode, setPreviewViewMode] = useState<'semanal' | 'lista'>('semanal');

  // Helper check for completed points
  const isConcluido = useCallback((p: PontoEstudo) => {
    return Boolean(p.lido || (p.qFeitas && Number(p.qTotal) > 0));
  }, []);

  const showFeedback = (text: string, type: 'success' | 'info' = 'success') => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  // Batch type operations handlers
  const handleBatchConvert = useCallback((ids: string[], newTipo: TipoEstudo) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setLocalPontos(prev => prev.map(p => idSet.has(p.id) ? { ...p, tipoEstudo: newTipo, updatedAt: Date.now() } : p));
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos(ids, { tipoEstudo: newTipo });
    }
    const cfg = getTipoEstudoConfig(newTipo);
    showFeedback(`${ids.length} ${ids.length === 1 ? 'tópico alterado' : 'tópicos alterados'} para ${cfg.label} (${cfg.colorDescription}) com sucesso!`);
  }, [onBatchUpdatePontos]);

  const handleSinglePointTypeChange = useCallback((pointId: string, newTipo: TipoEstudo) => {
    setLocalPontos(prev => prev.map(p => p.id === pointId ? { ...p, tipoEstudo: newTipo, updatedAt: Date.now() } : p));
    if (onBatchUpdatePontos) {
      onBatchUpdatePontos([pointId], { tipoEstudo: newTipo });
    }
    const cfg = getTipoEstudoConfig(newTipo);
    showFeedback(`Tópico alterado para ${cfg.label}!`);
  }, [onBatchUpdatePontos]);

  // Points computed for batch by subject
  const affectedPointsByMateria = useMemo(() => {
    return localPontos.filter(p => {
      if (batchSelectedMateria !== 'todas' && p.materia !== batchSelectedMateria) return false;
      if (batchOnlyPending && isConcluido(p)) return false;
      return true;
    });
  }, [localPontos, batchSelectedMateria, batchOnlyPending, isConcluido]);

  // Points computed for manual list with search & filter
  const manualFilteredPontos = useMemo(() => {
    let list = localPontos;
    if (batchFilterMateria !== 'todas') {
      list = list.filter(p => p.materia === batchFilterMateria);
    }
    if (batchFilterType !== 'todos') {
      list = list.filter(p => (p.tipoEstudo || 'doutrina') === batchFilterType);
    }
    if (batchSearchQuery.trim()) {
      const q = batchSearchQuery.toLowerCase();
      list = list.filter(p => 
        p.titulo.toLowerCase().includes(q) || 
        p.materia.toLowerCase().includes(q) ||
        (p.artigosLei && p.artigosLei.toLowerCase().includes(q)) ||
        (p.jurisprudenciaRef && p.jurisprudenciaRef.toLowerCase().includes(q))
      );
    }
    return list;
  }, [localPontos, batchFilterMateria, batchFilterType, batchSearchQuery]);

  // Sync state on modal open
  useEffect(() => {
    if (isOpen) {
      setSelectedMaterias(allMaterias);

      let order = [...allMaterias];
      if (globalMateriaOrder && globalMateriaOrder.length > 0) {
        const orderMap = new Map<string, number>(globalMateriaOrder.map((m, idx) => [m, idx]));
        order.sort((a, b) => {
          const idxA = orderMap.has(a) ? orderMap.get(a)! : 9999;
          const idxB = orderMap.has(b) ? orderMap.get(b)! : 9999;
          if (idxA !== idxB) return idxA - idxB;
          return a.localeCompare(b, 'pt');
        });
      }
      setMateriaOrder(order);

      // Initialize default fixed schedule if empty
      setFixedSchedule(prev => {
        const hasAnySlot = Object.values(prev).some((slots: FixedWeeklySlot[]) => slots.length > 0);
        if (hasAnySlot) return prev;

        const initial: FixedWeeklySchedule = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 0: [] };
        const subjects = order.length > 0 ? order : ['Direito Constitucional', 'Direito Administrativo'];
        
        let subIdx = 0;
        [1, 2, 3, 4, 5].forEach(day => {
          if (subjects.length > 0) {
            const mat1 = subjects[subIdx % subjects.length];
            initial[day].push({
              id: `slot_${day}_1`,
              materia: mat1,
              tipoEstudo: 'doutrina',
              alternancia: 'toda_semana'
            });
            subIdx++;

            if (subjects.length > 1) {
              const mat2 = subjects[subIdx % subjects.length];
              initial[day].push({
                id: `slot_${day}_2`,
                materia: mat2,
                tipoEstudo: 'lei_seca',
                alternancia: 'toda_semana'
              });
              subIdx++;
            }
          }
        });

        if (subjects.length > 0) {
          initial[6].push({
            id: `slot_6_1`,
            materia: subjects[subIdx % subjects.length],
            tipoEstudo: 'jurisprudencia',
            alternancia: 'toda_semana'
          });
        }

        return initial;
      });
    }
  }, [isOpen, allMaterias, globalMateriaOrder]);

  // Points target list based on selectedMaterias and scope
  const targetPointsToSchedule = useMemo(() => {
    return localPontos.filter(p => {
      if (!selectedMaterias.includes(p.materia)) return false;
      if (scope === 'pending') {
        return !isConcluido(p);
      }
      return true; // scope === 'all' includes both pending and completed
    });
  }, [localPontos, selectedMaterias, scope, isConcluido]);

  const completedPointsCount = useMemo(() => {
    return localPontos.filter(p => isConcluido(p) && selectedMaterias.includes(p.materia)).length;
  }, [localPontos, selectedMaterias, isConcluido]);

  const pendingPointsCount = useMemo(() => {
    return localPontos.filter(p => !isConcluido(p) && selectedMaterias.includes(p.materia)).length;
  }, [localPontos, selectedMaterias, isConcluido]);

  const unselectedPointsCount = useMemo(() => {
    return localPontos.filter(p => !selectedMaterias.includes(p.materia)).length;
  }, [localPontos, selectedMaterias]);

  // Identify topics that have been divided into multiple sessions (Split)
  const dividedPointsCount = useMemo(() => {
    return targetPointsToSchedule.filter(p => p.datas && p.datas.length > 1).length;
  }, [targetPointsToSchedule]);

  // Points with past dates that are not finished (Atrasados)
  const atrasadosPoints = useMemo(() => {
    const today = hojeStr();
    return localPontos.filter(p => !isConcluido(p) && p.data && p.data < today && selectedMaterias.includes(p.materia));
  }, [localPontos, selectedMaterias, isConcluido]);

  // Active study days for Ciclo mode
  const activeCycleStudyDays = useMemo(() => {
    if (studyDaysMode === 'seg-sex') return [1, 2, 3, 4, 5];
    if (studyDaysMode === 'seg-sab') return [1, 2, 3, 4, 5, 6];
    if (studyDaysMode === 'todos') return [1, 2, 3, 4, 5, 6, 0];
    return customDays;
  }, [studyDaysMode, customDays]);

  // Group target points by subject with logical order
  const pointsByMateria = useMemo(() => {
    const grouped: Record<string, PontoEstudo[]> = {};
    selectedMaterias.forEach(mat => {
      grouped[mat] = [];
    });

    targetPointsToSchedule.forEach(p => {
      if (!grouped[p.materia]) grouped[p.materia] = [];
      grouped[p.materia].push(p);
    });

    Object.keys(grouped).forEach(mat => {
      grouped[mat].sort((a, b) => {
        const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
        if (oA !== oB) return oA - oB;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
    });

    return grouped;
  }, [targetPointsToSchedule, selectedMaterias]);

  // Calculate schedule based on current strategy
  const calculationResult = useMemo(() => {
    if (!startDate || targetPointsToSchedule.length === 0) {
      return {
        orderedPoints: [],
        calculatedDates: [],
        weeksSummary: [],
        totalDaysCount: 0,
        startDate,
        endDate: startDate,
        diasComEstudo: 0,
        mediaTopicosPorDia: 0,
        datesByPointId: {}
      };
    }

    if (strategy === 'grade_fixa') {
      return calculateScheduleFixedWeekly(
        pointsByMateria,
        fixedSchedule,
        startDate,
        {},
        preserveSplitSessions
      );
    }

    if (strategy === 'empurrar_atrasados') {
      const sortedPending = [...targetPointsToSchedule].sort((a, b) => {
        if (a.data && b.data && a.data !== b.data) return a.data.localeCompare(b.data);
        const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
        return oA - oB;
      });

      return calculateSchedulePushAtrasados(sortedPending, {
        startDate,
        studyDays: activeCycleStudyDays,
        topicsPerDay,
        occupiedCountByDate: {}
      });
    }

    // Default: Ciclo
    return calculateScheduleCycle(pointsByMateria, {
      startDate,
      topicsPerDay,
      studyDays: activeCycleStudyDays,
      materiaOrder: materiaOrder.filter(m => selectedMaterias.includes(m)),
      avoidSameSubjectPerDay,
      occupiedCountByDate: {},
      preserveSplitSessions
    });
  }, [
    strategy,
    pointsByMateria,
    fixedSchedule,
    startDate,
    targetPointsToSchedule,
    activeCycleStudyDays,
    topicsPerDay,
    materiaOrder,
    selectedMaterias,
    avoidSameSubjectPerDay,
    preserveSplitSessions
  ]);

  const { orderedPoints, calculatedDates, weeksSummary, endDate, diasComEstudo, mediaTopicosPorDia, datesByPointId } = calculationResult;

  // Selected preview week object
  const currentPreviewWeek = useMemo(() => {
    if (weeksSummary.length === 0) return null;
    return weeksSummary.find(w => w.semanaNumero === selectedPreviewWeek) || weeksSummary[0];
  }, [weeksSummary, selectedPreviewWeek]);

  // Handlers for Grade Semanal Fixa
  const handleAddSlotToDay = (dayOfWeek: number, subjectName?: string) => {
    const targetMateria = subjectName || selectedMaterias[0] || materiaOrder[0] || allMaterias[0] || 'Geral';
    const newSlot: FixedWeeklySlot = {
      id: `slot_${dayOfWeek}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      materia: targetMateria,
      tipoEstudo: 'qualquer',
      alternancia: 'toda_semana'
    };

    setFixedSchedule(prev => ({
      ...prev,
      [dayOfWeek]: [...(prev[dayOfWeek] || []), newSlot]
    }));
  };

  const handleRemoveSlot = (dayOfWeek: number, slotId: string) => {
    setFixedSchedule(prev => ({
      ...prev,
      [dayOfWeek]: (prev[dayOfWeek] || []).filter(s => s.id !== slotId)
    }));
  };

  const handleUpdateSlot = (dayOfWeek: number, slotId: string, updates: Partial<FixedWeeklySlot>) => {
    setFixedSchedule(prev => ({
      ...prev,
      [dayOfWeek]: (prev[dayOfWeek] || []).map(s => s.id === slotId ? { ...s, ...updates } : s)
    }));
  };

  // Auto-distribute ONLY selected materias across study days
  const handleAutoDistributeGrade = () => {
    const subjects = selectedMaterias;
    if (subjects.length === 0) {
      showFeedback('Selecione pelo menos uma matéria para distribuir!', 'info');
      return;
    }

    const newSchedule: FixedWeeklySchedule = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 0: [] };
    let subIdx = 0;

    const daysAvailable = [1, 2, 3, 4, 5];
    const slotsPerDay = subjects.length > 8 ? 2 : Math.max(1, Math.ceil(subjects.length / daysAvailable.length));

    daysAvailable.forEach(day => {
      for (let s = 0; s < slotsPerDay && subIdx < subjects.length; s++) {
        const mat = subjects[subIdx];
        newSchedule[day].push({
          id: `auto_${day}_${s + 1}`,
          materia: mat,
          tipoEstudo: s === 0 ? 'doutrina' : 'lei_seca',
          alternancia: 'toda_semana'
        });
        subIdx++;
      }
    });

    // Sábado se sobrarem matérias
    if (subIdx < subjects.length) {
      while (subIdx < subjects.length && (newSchedule[6] || []).length < 2) {
        newSchedule[6].push({
          id: `auto_6_${subIdx}`,
          materia: subjects[subIdx],
          tipoEstudo: 'jurisprudencia',
          alternancia: 'toda_semana'
        });
        subIdx++;
      }
    }

    // Alternância Semana B se ainda sobrarem
    if (subIdx < subjects.length) {
      daysAvailable.forEach(day => {
        if (subIdx < subjects.length) {
          newSchedule[day].push({
            id: `auto_${day}_b`,
            materia: subjects[subIdx],
            tipoEstudo: 'qualquer',
            alternancia: 'semana_b'
          });
          subIdx++;
        }
      });
    }

    setFixedSchedule(newSchedule);
    showFeedback('As matérias selecionadas foram distribuídas na grade!', 'info');
  };

  const handleClearGrade = () => {
    setFixedSchedule({ 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 0: [] });
    showFeedback('Grade semanal limpa.', 'info');
  };

  // Handlers for Presets
  const handleSelectPreset = (preset: ReorganizePreset) => {
    setActivePresetId(preset.id);
    setStrategy(preset.strategy);

    if (preset.strategy === 'grade_fixa' && preset.fixedSchedule) {
      const mapped: FixedWeeklySchedule = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 0: [] };
      const subList = selectedMaterias.length > 0 ? selectedMaterias : allMaterias;

      Object.entries(preset.fixedSchedule).forEach(([dayStr, slots]) => {
        const d = Number(dayStr);
        mapped[d] = slots.map((s, idx) => ({
          ...s,
          id: `slot_${d}_${Date.now()}_${idx}`,
          materia: s.materia && selectedMaterias.includes(s.materia) 
            ? s.materia 
            : subList[idx % subList.length] || selectedMaterias[0] || 'Geral'
        }));
      });
      setFixedSchedule(mapped);
    } else if (preset.strategy === 'ciclo') {
      if (preset.topicsPerDay) setTopicsPerDay(preset.topicsPerDay);
      if (preset.studyDaysMode) setStudyDaysMode(preset.studyDaysMode);
      if (preset.customDays) setCustomDays(preset.customDays);
      setAvoidSameSubjectPerDay(preset.avoidSameSubjectPerDay !== false);
    }

    showFeedback(`Preset "${preset.nome}" aplicado com sucesso!`, 'info');
  };

  const handleConfirmSavePreset = () => {
    if (!savePresetName.trim()) return;

    const newPreset: ReorganizePreset = {
      id: `preset_${Date.now()}`,
      nome: savePresetName.trim(),
      descricao: savePresetDesc.trim() || undefined,
      isBuiltIn: false,
      strategy,
      fixedSchedule: strategy === 'grade_fixa' ? fixedSchedule : undefined,
      topicsPerDay: strategy === 'ciclo' ? topicsPerDay : undefined,
      studyDaysMode: strategy === 'ciclo' ? studyDaysMode : undefined,
      customDays: studyDaysMode === 'custom' ? customDays : undefined,
      avoidSameSubjectPerDay,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const updated = [...presets, newPreset];
    setPresets(updated);
    saveReorganizePresetsToStorage(updated);
    setActivePresetId(newPreset.id);
    setSaveModalOpen(false);
    showFeedback(`Preset "${newPreset.nome}" salvo!`, 'success');
  };

  // Execution Handler - ACCURATE & STRICT TO USER REQUEST
  const handleExecute = () => {
    if (orderedPoints.length === 0) return;

    const finalPointsList: PontoEstudo[] = [];

    // Process all points in the schedule
    localPontos.forEach(p => {
      // 1. UNSELECTED SUBJECTS:
      // Remove from calendar dates! They remain accessible in the "Matérias" tab.
      if (!selectedMaterias.includes(p.materia)) {
        finalPointsList.push({
          ...p,
          data: '',
          datas: undefined,
          updatedAt: Date.now()
        });
        return;
      }

      // 2. SELECTED SUBJECTS:
      // If scope is 'pending' and point is ALREADY completed:
      // Keep its historical completion date and progress intact!
      if (scope === 'pending' && isConcluido(p)) {
        finalPointsList.push(p);
        return;
      }

      // 3. POINTS REORGANIZED ONTO THE CALENDAR:
      if (datesByPointId[p.id] && datesByPointId[p.id].length > 0) {
        const assignedDates = datesByPointId[p.id];
        
        if (preserveSplitSessions && assignedDates.length > 1) {
          finalPointsList.push({
            ...p,
            data: assignedDates[0],
            datas: assignedDates,
            updatedAt: Date.now()
          });
        } else {
          finalPointsList.push({
            ...p,
            data: assignedDates[0],
            datas: undefined,
            updatedAt: Date.now()
          });
        }
      } else {
        // Fallback: if not assigned, keep in state without dates
        finalPointsList.push({
          ...p,
          data: '',
          datas: undefined,
          updatedAt: Date.now()
        });
      }
    });

    onApplyReorganize(finalPointsList);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div 
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150 my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 bg-zinc-50/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-xs">
              <CalendarDays className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-zinc-900">
                  Reorganizar Cronograma
                </h3>
                {activeCronograma && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-800">
                    {activeCronograma.nome}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Escolha quais matérias entram no calendário e redistribua seus assuntos com precisão.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Strategy Switcher Bar */}
        <div className="bg-zinc-100/70 border-b border-zinc-200 px-6 py-2.5 flex items-center justify-between flex-wrap gap-2 shrink-0">
          <div className="flex items-center gap-1.5 p-1 bg-zinc-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setStrategy('grade_fixa');
                setActiveTab('grade_fixa');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                strategy === 'grade_fixa' && activeTab === 'grade_fixa'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-600" />
              <span>1. Grade Semanal Fixa</span>
              <span className="text-[9px] bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded-full font-bold">Recomendado</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStrategy('ciclo');
                setActiveTab('ciclo');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                strategy === 'ciclo' && activeTab === 'ciclo'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5 text-blue-600" />
              <span>2. Ciclo Livre (Meta Diária)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStrategy('empurrar_atrasados');
                setActiveTab('empurrar');
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'empurrar'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-emerald-600" />
              <span>3. Empurrar Atrasados</span>
              {atrasadosPoints.length > 0 && (
                <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded-full font-bold">
                  {atrasadosPoints.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tipos_lote')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'tipos_lote'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-amber-600" />
              <span>4. Tipos em Lote</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>5. Pré-visualização</span>
              <span className="text-[10px] bg-zinc-800 text-zinc-200 px-1.5 py-0.2 rounded font-mono">
                {orderedPoints.length}
              </span>
            </button>
          </div>

          {/* Quick Date Anchor */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-500 font-medium">Início:</span>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="px-2.5 py-1 text-xs font-semibold bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900"
            />
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Feedback Banner */}
          {feedbackMsg && (
            <div className={`p-3 rounded-xl text-xs font-semibold border flex items-center justify-between animate-in fade-in ${
              feedbackMsg.type === 'success' ? 'bg-emerald-50 text-emerald-900 border-emerald-300' : 'bg-blue-50 text-blue-900 border-blue-300'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedbackMsg.text}</span>
              </div>
              <button onClick={() => setFeedbackMsg(null)} className="p-1 text-zinc-400 hover:text-zinc-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SECTION A: SELEÇÃO DE DISCIPLINAS NO CALENDÁRIO */}
          <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-800 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-zinc-700" />
                  <span>Disciplinas no Calendário ({selectedMaterias.length}/{allMaterias.length})</span>
                </h4>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  As matérias desmarcadas <strong>não serão distribuídas no calendário</strong>, permanecendo salvas na aba <strong>"Matérias"</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedMaterias([...allMaterias])}
                  className="px-2.5 py-1 font-semibold rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Selecionar Todas
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMaterias([])}
                  className="px-2.5 py-1 font-semibold rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Limpar Seleção
                </button>
              </div>
            </div>

            {/* Disciplines Chips Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1 max-h-36 overflow-y-auto pr-1">
              {allMaterias.map(mat => {
                const isSelected = selectedMaterias.includes(mat);
                const cor = materiasCores[mat] || '#d97706';
                const totalInMat = pontos.filter(p => p.materia === mat).length;
                const pendInMat = pontos.filter(p => p.materia === mat && !isConcluido(p)).length;

                return (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSelectedMaterias(prev => prev.filter(m => m !== mat));
                      } else {
                        setSelectedMaterias(prev => [...prev, mat]);
                      }
                    }}
                    className={`flex items-center justify-between p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-zinc-300 shadow-2xs hover:border-zinc-400'
                        : 'bg-zinc-100/70 border-zinc-200 opacity-60 hover:opacity-90'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span 
                        className="w-2.5 h-2.5 rounded-full shrink-0" 
                        style={{ backgroundColor: cor }} 
                      />
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {mat}
                      </span>
                    </div>

                    <div className="text-right shrink-0 pl-1.5 flex flex-col items-end">
                      <span className="text-[10px] font-mono text-zinc-500 font-bold">
                        {pendInMat}/{totalInMat}
                      </span>
                      {!isSelected && (
                        <span className="text-[8px] font-bold text-amber-700 bg-amber-50 px-1 rounded-sm uppercase tracking-tight mt-0.5">
                          Aba Matérias
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION B: ESCOPO DOS ASSUNTOS (PENDENTES vs TODOS) */}
          <div className="p-4 bg-white border border-zinc-200 rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-800 block">
                Escopo dos Tópicos a Distribuir
              </span>
              <span className="text-xs text-zinc-500">
                {targetPointsToSchedule.length} tópicos serão agendados no calendário
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: Apenas Pendentes */}
              <button
                type="button"
                onClick={() => setScope('pending')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  scope === 'pending'
                    ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                    : 'bg-zinc-50 text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                  scope === 'pending' ? 'bg-zinc-800 text-amber-400' : 'bg-white text-zinc-600'
                }`}>
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">Apenas Assuntos Pendentes</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${
                      scope === 'pending' ? 'bg-zinc-800 text-emerald-400' : 'bg-zinc-200 text-zinc-700'
                    }`}>
                      {pendingPointsCount} tópicos
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 leading-relaxed ${
                    scope === 'pending' ? 'text-zinc-300' : 'text-zinc-500'
                  }`}>
                    Distribui apenas os tópicos não estudados. Seus <strong>{completedPointsCount} tópicos concluídos</strong> mantêm suas datas salvas no calendário.
                  </p>
                </div>
              </button>

              {/* Option 2: Todos os Assuntos */}
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  scope === 'all'
                    ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                    : 'bg-zinc-50 text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                  scope === 'all' ? 'bg-zinc-800 text-amber-400' : 'bg-white text-zinc-600'
                }`}>
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">Todos os Assuntos (Reiniciar Edital)</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${
                      scope === 'all' ? 'bg-zinc-800 text-amber-400' : 'bg-zinc-200 text-zinc-700'
                    }`}>
                      {pendingPointsCount + completedPointsCount} tópicos
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 leading-relaxed ${
                    scope === 'all' ? 'text-zinc-300' : 'text-zinc-500'
                  }`}>
                    Redistribui todos os tópicos (concluídos e pendentes) das matérias selecionadas a partir da data de início.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* SECTION C: SPLIT / DIVISÃO DE MATÉRIAS NOTICE & CONTROLS */}
          {dividedPointsCount > 0 && (
            <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="p-1 bg-indigo-100 text-indigo-700 rounded-md">
                  <Split className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-indigo-950 block">
                    {dividedPointsCount} assunto(s) com divisão em múltiplas sessões detectado(s)
                  </span>
                  <span className="text-[11px] text-indigo-700">
                    Você pode manter as sessões separadas nos seus dias de estudo ou unificá-las em uma data única.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 font-semibold text-indigo-900 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={preserveSplitSessions}
                    onChange={e => setPreserveSplitSessions(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-600 cursor-pointer"
                  />
                  <span>Reagendar cada parte em dias separados</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 1: GRADE SEMANAL FIXA */}
          {activeTab === 'grade_fixa' && (
            <div className="space-y-4">
              {/* Presets and Actions Header */}
              <div className="flex items-center justify-between flex-wrap gap-2 pb-1">
                <div>
                  <h4 className="text-sm font-bold text-zinc-900">
                    Defina sua Grade por Dia da Semana
                  </h4>
                  <p className="text-xs text-zinc-500">
                    Adicione matérias em cada dia. O número de matérias alocadas no dia define a carga de estudo.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoDistributeGrade}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors cursor-pointer flex items-center gap-1.5"
                    title="Preencher automaticamente com as matérias selecionadas"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-zinc-600" />
                    <span>Auto-distribuir selecionadas</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearGrade}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-50 hover:bg-red-50 text-zinc-600 hover:text-red-700 border border-zinc-200 transition-colors cursor-pointer"
                  >
                    Limpar Grade
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSavePresetName(`Grade ${activeCronograma?.nome || 'Personalizada'}`);
                      setSaveModalOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-amber-600" />
                    <span>Salvar Modelo</span>
                  </button>
                </div>
              </div>

              {/* Presets Quick Carousel */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider shrink-0">Modelos:</span>
                {presets.map(p => {
                  const isSelected = activePresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all cursor-pointer border flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                          : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {p.isBuiltIn ? <span>⭐</span> : <span className="text-amber-500">★</span>}
                      <span>{p.nome}</span>
                    </button>
                  );
                })}
              </div>

              {/* 7 Days Visual Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
                {DIAS_CONFIG.map(dia => {
                  const slots = fixedSchedule[dia.id] || [];
                  const isRestDay = slots.length === 0;

                  return (
                    <div 
                      key={dia.id}
                      className={`rounded-2xl border p-3 flex flex-col transition-all ${
                        dia.isFimDeSemana 
                          ? 'bg-zinc-50/60 border-zinc-200' 
                          : 'bg-white border-zinc-200 shadow-2xs hover:border-zinc-300'
                      }`}
                    >
                      {/* Day Header */}
                      <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-zinc-900">
                            {dia.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isRestDay 
                              ? 'bg-zinc-100 text-zinc-500' 
                              : 'bg-emerald-100 text-emerald-900'
                          }`}>
                            {slots.length} {slots.length === 1 ? 'tópico' : 'tópicos'}
                          </span>
                        </div>
                      </div>

                      {/* Slots List in this Day */}
                      <div className="space-y-2 py-2.5 flex-1 min-h-[90px]">
                        {slots.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-center p-3 text-zinc-400">
                            <Clock className="w-5 h-5 mb-1 opacity-40" />
                            <span className="text-[11px] font-medium">Dia livre / Sem estudo</span>
                          </div>
                        ) : (
                          slots.map(slot => {
                            const cor = materiasCores[slot.materia] || '#d97706';

                            return (
                              <div 
                                key={slot.id}
                                className="p-2.5 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-2 group hover:border-zinc-300 transition-all"
                              >
                                {/* Slot Header: Subject Dropdown + Delete */}
                                <div className="flex items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                    <span 
                                      className="w-2.5 h-2.5 rounded-full shrink-0" 
                                      style={{ backgroundColor: cor }} 
                                    />
                                    <select
                                      value={slot.materia}
                                      onChange={e => handleUpdateSlot(dia.id, slot.id, { materia: e.target.value })}
                                      className="w-full text-xs font-bold bg-transparent border-0 text-zinc-900 focus:outline-hidden cursor-pointer truncate p-0"
                                    >
                                      {selectedMaterias.map(m => (
                                        <option key={m} value={m}>{m}</option>
                                      ))}
                                    </select>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSlot(dia.id, slot.id)}
                                    className="text-zinc-400 hover:text-red-600 p-1 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Remover matéria deste dia"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {/* Slot Controls: Tipo de Estudo & Alternância A/B */}
                                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-zinc-200/60 text-[10px]">
                                  {/* Tipo de Estudo */}
                                  <select
                                    value={slot.tipoEstudo || 'qualquer'}
                                    onChange={e => handleUpdateSlot(dia.id, slot.id, { tipoEstudo: e.target.value as any })}
                                    className="px-1.5 py-1 bg-white border border-zinc-200 rounded-md font-semibold text-zinc-700 focus:outline-hidden cursor-pointer"
                                    title="Preferência de tipo de estudo para este horário"
                                  >
                                    <option value="qualquer">📚 Qualquer tipo</option>
                                    <option value="doutrina">📖 Doutrina</option>
                                    <option value="lei_seca">⚖️ Lei Seca</option>
                                    <option value="jurisprudencia">🏛️ Jurisprudência</option>
                                  </select>

                                  {/* Alternância A/B */}
                                  <select
                                    value={slot.alternancia}
                                    onChange={e => handleUpdateSlot(dia.id, slot.id, { alternancia: e.target.value as any })}
                                    className={`px-1.5 py-1 border rounded-md font-semibold focus:outline-hidden cursor-pointer ${
                                      slot.alternancia === 'toda_semana' 
                                        ? 'bg-white border-zinc-200 text-zinc-700' 
                                        : slot.alternancia === 'semana_a' 
                                        ? 'bg-purple-50 text-purple-900 border-purple-300 font-bold' 
                                        : 'bg-indigo-50 text-indigo-900 border-indigo-300 font-bold'
                                    }`}
                                    title="Frequência semanal deste slot"
                                  >
                                    <option value="toda_semana">🔁 Toda semana</option>
                                    <option value="semana_a">🅰️ Semana A (ímpar)</option>
                                    <option value="semana_b">🅱️ Semana B (par)</option>
                                  </select>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Add Slot Button */}
                      <button
                        type="button"
                        onClick={() => handleAddSlotToDay(dia.id)}
                        className="w-full mt-1 py-1.5 px-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5 text-zinc-900" />
                        <span>Adicionar matéria</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: CICLO LIVRE ROTATIVO */}
          {activeTab === 'ciclo' && (
            <div className="space-y-4">
              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                <h4 className="text-sm font-bold text-zinc-900">
                  Configurações do Ciclo Contínuo
                </h4>
                <p className="text-xs text-zinc-500">
                  Neste modo, as matérias selecionadas rodam continuamente em fila circular sem amarração rígida a dias da semana.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {/* Meta Diária */}
                  <div className="p-3 bg-white border border-zinc-200 rounded-xl">
                    <label className="block text-xs font-bold text-zinc-700 mb-1">
                      Meta Diária (Tópicos por Dia)
                    </label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4].map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setTopicsPerDay(n)}
                          className={`w-9 h-9 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                            topicsPerDay === n 
                              ? 'bg-zinc-900 text-white shadow-xs' 
                              : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dias de Estudo */}
                  <div className="p-3 bg-white border border-zinc-200 rounded-xl">
                    <label className="block text-xs font-bold text-zinc-700 mb-1">
                      Dias de Estudo
                    </label>
                    <select
                      value={studyDaysMode}
                      onChange={e => setStudyDaysMode(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800"
                    >
                      <option value="seg-sab">Segunda a Sábado (6 dias)</option>
                      <option value="seg-sex">Segunda a Sexta (5 dias)</option>
                      <option value="todos">Todos os dias (7 dias)</option>
                    </select>
                  </div>

                  {/* Evitar mesma matéria no mesmo dia */}
                  <div className="p-3 bg-white border border-zinc-200 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="block text-xs font-bold text-zinc-800">Intercalar Matérias</span>
                      <span className="text-[11px] text-zinc-500">Evita a mesma disciplina duas vezes no mesmo dia</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={avoidSameSubjectPerDay}
                      onChange={e => setAvoidSameSubjectPerDay(e.target.checked)}
                      className="w-4 h-4 text-zinc-900 rounded border-zinc-300 focus:ring-zinc-900 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Fila de Prioridade das Matérias */}
              <div className="p-4 bg-white border border-zinc-200 rounded-xl space-y-2">
                <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider block">
                  Ordem de Rotação das Matérias no Ciclo
                </span>
                <p className="text-xs text-zinc-500">
                  As matérias do topo começam antes. Use as setas para ajustar quem tem maior precedência no ciclo.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2">
                  {materiaOrder.filter(m => selectedMaterias.includes(m)).map((mat, idx) => {
                    const cor = materiasCores[mat] || '#d97706';
                    const count = (pointsByMateria[mat] || []).length;

                    return (
                      <div 
                        key={mat}
                        className="p-2 px-3 bg-zinc-50 border border-zinc-200 rounded-xl flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-mono text-zinc-400 text-[10px]">#{idx + 1}</span>
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cor }} />
                          <span className="font-bold text-zinc-800 truncate">{mat}</span>
                          <span className="text-[10px] text-zinc-400 font-mono">({count})</span>
                        </div>

                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...materiaOrder];
                              const temp = next[idx];
                              next[idx] = next[idx - 1];
                              next[idx - 1] = temp;
                              setMateriaOrder(next);
                              onUpdateMateriaOrder?.(next);
                            }}
                            className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedMaterias.length - 1}
                            onClick={() => {
                              const next = [...materiaOrder];
                              const temp = next[idx];
                              next[idx] = next[idx + 1];
                              next[idx + 1] = temp;
                              setMateriaOrder(next);
                              onUpdateMateriaOrder?.(next);
                            }}
                            className="p-1 text-zinc-400 hover:text-zinc-800 disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EMPURRAR ATRASADOS */}
          {activeTab === 'empurrar' && (
            <div className="p-5 bg-white border border-zinc-200 rounded-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-zinc-900">
                    Ajuste Rápido de Atrasos
                  </h4>
                  <p className="text-xs text-zinc-500">
                    Reancore seu cronograma a partir de hoje sem reembaralhar as disciplinas ou apagar seu histórico.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-700">Tópicos pendentes de datas passadas (Atrasados):</span>
                  <span className="font-bold font-mono text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                    {atrasadosPoints.length} tópicos
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-700">Total de tópicos a reorganizar:</span>
                  <span className="font-bold font-mono text-zinc-900">
                    {targetPointsToSchedule.length} tópicos
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-700">Nova data de início da sequência:</span>
                  <strong className="text-emerald-700 font-mono font-bold">
                    {formatarDataBr(startDate)}
                  </strong>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  Esta operação mantém rigorosamente a ordem pedagógica dos seus tópicos. Ela apenas pega os itens pendentes das matérias selecionadas e os distribui a partir de hoje nos seus dias de estudo usuais.
                </span>
              </div>
            </div>
          )}

          {/* TAB 4: ALTERAR TIPOS DE ESTUDO EM LOTE */}
          {activeTab === 'tipos_lote' && (
            <div className="space-y-4">
              {/* Header Info */}
              <div className="pb-1">
                <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-600" />
                  <span>Configurar e Alterar Tipos de Estudo em Lote</span>
                </h4>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Alterne seus tópicos entre Doutrina, Lei Seca e Jurisprudência em lote ou individualmente.
                </p>
              </div>

              {/* Type Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. Doutrina */}
                <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-orange-50 rounded-lg text-[#EA580C] shadow-2xs">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-zinc-900">Doutrina</h5>
                      </div>
                    </div>
                    <span className="text-base font-black font-mono text-zinc-900">
                      {localPontos.filter(p => (p.tipoEstudo || 'doutrina') === 'doutrina').length}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Livros, manuais, resumos e teoria aprofundada dos tópicos.
                  </p>
                </div>

                {/* 2. Lei Seca */}
                <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-zinc-100 rounded-lg text-[#71717A] shadow-2xs">
                        <Scale className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-zinc-900">Lei Seca</h5>
                      </div>
                    </div>
                    <span className="text-base font-black font-mono text-zinc-900">
                      {localPontos.filter(p => p.tipoEstudo === 'lei_seca').length}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Leitura de legislação pura, códigos, normas e Constituição.
                  </p>
                </div>

                {/* 3. Jurisprudência */}
                <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 shadow-2xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-rose-50 rounded-lg text-[#8C1C2C] shadow-2xs">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-zinc-900">Jurisprudência</h5>
                      </div>
                    </div>
                    <span className="text-base font-black font-mono text-zinc-900">
                      {localPontos.filter(p => p.tipoEstudo === 'jurisprudencia').length}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Súmulas vinculantes, teses repetitivas e informativos de tribunais.
                  </p>
                </div>
              </div>

              {/* Batch Operations Card */}
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                {/* Mode Selector Tabs */}
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-zinc-700" />
                    <h4 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                      Ferramentas de Alteração
                    </h4>
                  </div>

                  <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setBatchScopeMode('materia')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        batchScopeMode === 'materia' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Por Disciplina
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchScopeMode('tipo_atual')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        batchScopeMode === 'tipo_atual' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Por Tipo Atual
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchScopeMode('manual')}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        batchScopeMode === 'manual' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Seleção Manual / Busca
                    </button>
                  </div>
                </div>

                {/* Mode A: Por Disciplina */}
                {batchScopeMode === 'materia' && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div>
                        <label className="block text-xs font-bold text-zinc-700 mb-1">
                          Escolha a Disciplina:
                        </label>
                        <select
                          value={batchSelectedMateria}
                          onChange={e => setBatchSelectedMateria(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-semibold bg-zinc-50 border border-zinc-300 rounded-xl text-zinc-900 focus:outline-hidden focus:border-zinc-900"
                        >
                          <option value="todas">Todas as disciplinas ({localPontos.length} tópicos)</option>
                          {allMaterias.map(m => {
                            const count = localPontos.filter(p => p.materia === m).length;
                            return (
                              <option key={m} value={m}>
                                {m} ({count} tópicos)
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 pb-2">
                        <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={batchOnlyPending}
                            onChange={e => setBatchOnlyPending(e.target.checked)}
                            className="w-4 h-4 text-zinc-900 rounded border-zinc-300 focus:ring-zinc-900 cursor-pointer"
                          />
                          <span>Apenas tópicos não concluídos (pendentes)</span>
                        </label>
                      </div>
                    </div>

                    <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                      <span className="text-xs font-bold text-zinc-800 block">
                        Converter os {affectedPointsByMateria.length} tópicos selecionados para:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleBatchConvert(affectedPointsByMateria.map(p => p.id), 'doutrina')}
                          className="p-3 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200 font-bold text-xs flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-all"
                        >
                          <BookOpen className="w-4 h-4 text-[#EA580C]" />
                          <span>Definir como Doutrina</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBatchConvert(affectedPointsByMateria.map(p => p.id), 'lei_seca')}
                          className="p-3 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200 font-bold text-xs flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-all"
                        >
                          <Scale className="w-4 h-4 text-[#71717A]" />
                          <span>Definir como Lei Seca</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBatchConvert(affectedPointsByMateria.map(p => p.id), 'jurisprudencia')}
                          className="p-3 rounded-xl bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200 font-bold text-xs flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-all"
                        >
                          <Landmark className="w-4 h-4 text-[#8C1C2C]" />
                          <span>Definir como Jurisprudência</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Mode B: Por Tipo Atual */}
                {batchScopeMode === 'tipo_atual' && (
                  <div className="space-y-4 pt-1">
                    <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                      <p className="text-xs text-zinc-600">
                        Substitua todos os tópicos de um determinado tipo por outro tipo em uma única etapa:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 uppercase mb-1">
                            Mudar todos os que são atualmente:
                          </label>
                          <select
                            value={batchSourceType}
                            onChange={e => setBatchSourceType(e.target.value as TipoEstudo)}
                            className="w-full px-3 py-2 text-xs font-semibold bg-white border border-zinc-300 rounded-xl text-zinc-900 focus:outline-hidden"
                          >
                            <option value="lei_seca">Lei Seca ({localPontos.filter(p => p.tipoEstudo === 'lei_seca').length} tópicos)</option>
                            <option value="doutrina">Doutrina ({localPontos.filter(p => (p.tipoEstudo || 'doutrina') === 'doutrina').length} tópicos)</option>
                            <option value="jurisprudencia">Jurisprudência ({localPontos.filter(p => p.tipoEstudo === 'jurisprudencia').length} tópicos)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 uppercase mb-1">
                            Para o novo tipo:
                          </label>
                          <select
                            value={batchTargetType}
                            onChange={e => setBatchTargetType(e.target.value as TipoEstudo)}
                            className="w-full px-3 py-2 text-xs font-semibold bg-white border border-zinc-300 rounded-xl text-zinc-900 focus:outline-hidden"
                          >
                            <option value="doutrina">Doutrina</option>
                            <option value="lei_seca">Lei Seca</option>
                            <option value="jurisprudencia">Jurisprudência</option>
                          </select>
                        </div>
                      </div>

                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={batchSourceType === batchTargetType}
                          onClick={() => {
                            const matching = localPontos.filter(p => (p.tipoEstudo || 'doutrina') === batchSourceType);
                            handleBatchConvert(matching.map(p => p.id), batchTargetType);
                          }}
                          className="px-4 py-2 text-xs font-bold bg-zinc-900 hover:bg-black disabled:opacity-50 text-white rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Aplicar Substituição em Massa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Mode C: Seleção Manual / Busca */}
                {batchScopeMode === 'manual' && (
                  <div className="space-y-3 pt-1">
                    {/* Controls Bar */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                        <input
                          type="text"
                          value={batchSearchQuery}
                          onChange={e => setBatchSearchQuery(e.target.value)}
                          placeholder="Filtrar por nome do tópico, artigos ou tribunal..."
                          className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-300 rounded-xl text-zinc-900 focus:outline-hidden focus:border-zinc-900 font-medium"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={batchFilterMateria}
                          onChange={e => setBatchFilterMateria(e.target.value)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-zinc-50 border border-zinc-300 rounded-xl text-zinc-800"
                        >
                          <option value="todas">Todas as matérias</option>
                          {allMaterias.map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>

                        <select
                          value={batchFilterType}
                          onChange={e => setBatchFilterType(e.target.value as any)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-zinc-50 border border-zinc-300 rounded-xl text-zinc-800"
                        >
                          <option value="todos">Todos os tipos</option>
                          <option value="doutrina">Apenas Doutrina</option>
                          <option value="lei_seca">Apenas Lei Seca</option>
                          <option value="jurisprudencia">Apenas Jurisprudência</option>
                        </select>
                      </div>
                    </div>

                    {/* Selection Stats and Action Bar */}
                    <div className="flex items-center justify-between flex-wrap gap-2 py-2 px-3 bg-zinc-100 rounded-xl text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const filteredIds = manualFilteredPontos.map(p => p.id);
                            setBatchManualSelection(new Set(filteredIds));
                          }}
                          className="font-bold text-zinc-800 hover:text-black underline cursor-pointer"
                        >
                          Selecionar {manualFilteredPontos.length} filtrados
                        </button>
                        <span className="text-zinc-300">|</span>
                        <button
                          type="button"
                          onClick={() => setBatchManualSelection(new Set())}
                          className="text-zinc-600 hover:text-zinc-900 cursor-pointer"
                        >
                          Desmarcar todos
                        </button>
                        <span className="text-zinc-500 font-mono">
                          ({batchManualSelection.size} selecionados)
                        </span>
                      </div>

                      {batchManualSelection.size > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-zinc-500">Definir como:</span>
                          <button
                            type="button"
                            onClick={() => handleBatchConvert(Array.from(batchManualSelection), 'doutrina')}
                            className="px-2.5 py-1 text-[11px] font-bold bg-white text-zinc-800 border border-zinc-200 rounded-lg hover:bg-zinc-50 cursor-pointer flex items-center gap-1 shadow-2xs"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />
                            <span>Doutrina</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBatchConvert(Array.from(batchManualSelection), 'lei_seca')}
                            className="px-2.5 py-1 text-[11px] font-bold bg-white text-zinc-800 border border-zinc-200 rounded-lg hover:bg-zinc-50 cursor-pointer flex items-center gap-1 shadow-2xs"
                          >
                            <Scale className="w-3.5 h-3.5 text-[#71717A]" />
                            <span>Lei Seca</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBatchConvert(Array.from(batchManualSelection), 'jurisprudencia')}
                            className="px-2.5 py-1 text-[11px] font-bold bg-white text-zinc-800 border border-zinc-200 rounded-lg hover:bg-zinc-50 cursor-pointer flex items-center gap-1 shadow-2xs"
                          >
                            <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />
                            <span>Jurisprudência</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Topics Checklist List */}
                    <div className="border border-zinc-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-zinc-100">
                      {manualFilteredPontos.length === 0 ? (
                        <div className="p-8 text-center text-xs text-zinc-400">
                          Nenhum tópico encontrado com os filtros atuais.
                        </div>
                      ) : (
                        manualFilteredPontos.map(item => {
                          const isSelected = batchManualSelection.has(item.id);
                          const materiaCor = materiasCores[item.materia] || '#d97706';

                          return (
                            <div
                              key={item.id}
                              className={`flex items-center justify-between p-2.5 hover:bg-zinc-50 transition-colors gap-3 ${
                                isSelected ? 'bg-amber-50/40' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setBatchManualSelection(prev => {
                                      const next = new Set(prev);
                                      if (next.has(item.id)) next.delete(item.id);
                                      else next.add(item.id);
                                      return next;
                                    });
                                  }}
                                  className="text-zinc-500 hover:text-zinc-900 cursor-pointer shrink-0"
                                >
                                  {isSelected ? (
                                    <CheckSquare className="w-4 h-4 text-zinc-900" />
                                  ) : (
                                    <Square className="w-4 h-4 text-zinc-400" />
                                  )}
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className="text-[10px] font-bold px-1.5 py-0.2 rounded text-white shrink-0"
                                      style={{ backgroundColor: materiaCor }}
                                    >
                                      {item.materia}
                                    </span>
                                    <span className="text-xs font-semibold text-zinc-900 truncate">
                                      {item.titulo}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Quick Type Selector / Switcher */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleSinglePointTypeChange(item.id, 'doutrina')}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                    (item.tipoEstudo || 'doutrina') === 'doutrina'
                                      ? 'bg-zinc-900 text-white shadow-2xs font-extrabold'
                                      : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                                  }`}
                                  title="Mudar para Doutrina"
                                >
                                  <BookOpen className={`w-3 h-3 ${(item.tipoEstudo || 'doutrina') === 'doutrina' ? 'text-orange-400' : 'text-[#EA580C]'}`} />
                                  <span>Doutrina</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSinglePointTypeChange(item.id, 'lei_seca')}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                    item.tipoEstudo === 'lei_seca'
                                      ? 'bg-zinc-900 text-white shadow-2xs font-extrabold'
                                      : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                                  }`}
                                  title="Mudar para Lei Seca"
                                >
                                  <Scale className={`w-3 h-3 ${item.tipoEstudo === 'lei_seca' ? 'text-zinc-300' : 'text-[#71717A]'}`} />
                                  <span>Lei Seca</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSinglePointTypeChange(item.id, 'jurisprudencia')}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                    item.tipoEstudo === 'jurisprudencia'
                                      ? 'bg-zinc-900 text-white shadow-2xs font-extrabold'
                                      : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
                                  }`}
                                  title="Mudar para Jurisprudência"
                                >
                                  <Landmark className={`w-3 h-3 ${item.tipoEstudo === 'jurisprudencia' ? 'text-rose-300' : 'text-[#8C1C2C]'}`} />
                                  <span>Jurisprudência</span>
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PRÉ-VISUALIZAÇÃO INTERATIVA */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              {/* Metrics Summary Header */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold block mb-0.5">Início Previsto</span>
                  <strong className="text-xs text-zinc-900">{formatarDataBr(startDate)}</strong>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold block mb-0.5">Término Previsto</span>
                  <strong className="text-xs text-emerald-700">{formatarDataBr(endDate)}</strong>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold block mb-0.5">Duração</span>
                  <strong className="text-xs text-zinc-900">{weeksSummary.length} semanas ({diasComEstudo} dias)</strong>
                </div>
                <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold block mb-0.5">Média Diária</span>
                  <strong className="text-xs text-blue-700">{mediaTopicosPorDia} tópicos / dia</strong>
                </div>
              </div>

              {/* Week Navigator */}
              <div className="bg-white border border-zinc-200 rounded-xl p-3 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">
                      Semanas do Cronograma
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      (Clique para ver a rotação de cada semana)
                    </span>
                  </div>

                  <div className="flex items-center gap-1 bg-zinc-100 p-0.5 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewViewMode('semanal')}
                      className={`px-2 py-0.5 font-semibold rounded cursor-pointer ${
                        previewViewMode === 'semanal' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                      }`}
                    >
                      Visão Semanal
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewMode('lista')}
                      className={`px-2 py-0.5 font-semibold rounded cursor-pointer ${
                        previewViewMode === 'lista' ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-600'
                      }`}
                    >
                      Lista Completa
                    </button>
                  </div>
                </div>

                {previewViewMode === 'semanal' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {weeksSummary.map(w => {
                      const isSelected = w.semanaNumero === selectedPreviewWeek;
                      return (
                        <button
                          key={w.semanaNumero}
                          type="button"
                          onClick={() => setSelectedPreviewWeek(w.semanaNumero)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-zinc-900 text-white shadow-xs'
                              : 'bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          <span>Semana {w.semanaNumero}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${
                            isSelected ? 'bg-zinc-700 text-zinc-200' : 'bg-zinc-200 text-zinc-600'
                          }`}>
                            Semana {w.grupoSemana}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Current Preview Week Cards */}
              {previewViewMode === 'semanal' && currentPreviewWeek && (
                <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-zinc-900">
                        Semana {currentPreviewWeek.semanaNumero} (Semana {currentPreviewWeek.grupoSemana})
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        ({formatarDataBr(currentPreviewWeek.dataInicio)} até {formatarDataBr(currentPreviewWeek.dataFim)})
                      </span>
                    </div>
                    <span className="text-xs font-bold text-zinc-700">
                      {currentPreviewWeek.totalTopicos} tópicos distribuídos
                    </span>
                  </div>

                  {/* Day cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {currentPreviewWeek.dias.map(d => (
                      <div key={d.data} className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between pb-1 border-b border-zinc-200/60">
                          <span className="text-xs font-bold text-zinc-900">{d.diaSemanaAbrev}</span>
                          <span className="text-[11px] font-mono text-zinc-500">{formatarDataBr(d.data)}</span>
                        </div>

                        <div className="space-y-1.5">
                          {d.topicos.map((t, tIdx) => {
                            const cor = materiasCores[t.materia] || '#d97706';
                            const datesForT = datesByPointId[t.id] || [];
                            const sessionIdx = datesForT.indexOf(d.data);
                            const tipoCfg = getTipoEstudoConfig(t.tipoEstudo);

                            return (
                              <div 
                                key={`${t.id}_${d.data}_${tIdx}`} 
                                className="p-2 bg-white border border-zinc-200 rounded-lg text-xs space-y-1 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span 
                                      className="text-[10px] font-bold px-1.5 py-0.2 rounded text-white truncate max-w-[130px]"
                                      style={{ backgroundColor: cor }}
                                    >
                                      {t.materia}
                                    </span>
                                    {datesForT.length > 1 && sessionIdx !== -1 && (
                                      <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1 py-0.2 rounded">
                                        Parte {sessionIdx + 1}/{datesForT.length}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1 text-[10px] text-zinc-500 font-semibold">
                                    {(t.tipoEstudo || 'doutrina') === 'lei_seca' && <Scale className="w-3.5 h-3.5 text-[#71717A]" />}
                                    {(t.tipoEstudo || 'doutrina') === 'jurisprudencia' && <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />}
                                    {(t.tipoEstudo || 'doutrina') === 'doutrina' && <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />}
                                    <span className="text-[9px] uppercase font-bold text-zinc-400">
                                      {tipoCfg.shortLabel}
                                    </span>
                                  </div>
                                </div>
                                <p className="text-[11px] text-zinc-900 font-medium line-clamp-2 leading-snug">
                                  {t.titulo}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Full List View */}
              {previewViewMode === 'lista' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-3 space-y-2 max-h-80 overflow-y-auto">
                  <div className="divide-y divide-zinc-100">
                    {orderedPoints.map((pt, idx) => {
                      const cor = materiasCores[pt.materia] || '#d97706';
                      const datesForPt = datesByPointId[pt.id] || [];
                      const sessionIdx = datesForPt.indexOf(calculatedDates[idx]);
                      const tipoCfg = getTipoEstudoConfig(pt.tipoEstudo);

                      return (
                        <div key={`${pt.id}_${idx}`} className="py-2 px-1 flex items-center justify-between text-xs gap-2">
                          <div className="flex items-center gap-2 truncate flex-1">
                            <span className="font-mono text-[10px] text-zinc-400 w-7">#{idx + 1}</span>
                            <span 
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white shrink-0"
                              style={{ backgroundColor: cor }}
                            >
                              {pt.materia}
                            </span>
                            <div className="flex items-center gap-1 text-[10px] text-zinc-500 font-medium shrink-0">
                              {(pt.tipoEstudo || 'doutrina') === 'lei_seca' && <Scale className="w-3.5 h-3.5 text-[#71717A]" />}
                              {(pt.tipoEstudo || 'doutrina') === 'jurisprudencia' && <Landmark className="w-3.5 h-3.5 text-[#8C1C2C]" />}
                              {(pt.tipoEstudo || 'doutrina') === 'doutrina' && <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />}
                              <span className="text-[9px] uppercase font-bold text-zinc-400">{tipoCfg.shortLabel}</span>
                            </div>
                            {datesForPt.length > 1 && sessionIdx !== -1 && (
                              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded shrink-0">
                                Parte {sessionIdx + 1}/{datesForPt.length}
                              </span>
                            )}
                            <span className="text-zinc-800 truncate font-medium">{pt.titulo}</span>
                          </div>
                          <span className="font-mono text-zinc-900 font-bold shrink-0 text-[11px] bg-zinc-100 px-2 py-0.5 rounded">
                            {formatarDataBr(calculatedDates[idx])}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status Note: Unselected Disciplines Notice */}
          {unselectedPointsCount > 0 && (
            <div className="p-3 bg-amber-50/90 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>{unselectedPointsCount} tópicos</strong> de matérias desmarcadas ficarão <strong>sem data no calendário</strong> e estarão disponíveis na <strong>aba "Matérias"</strong>.
                </span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                Apenas na Aba Matérias
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Previsão: <strong>{formatarDataBr(startDate)}</strong> ➔ <strong>{formatarDataBr(endDate)}</strong></span>
            <span>•</span>
            <span><strong>{orderedPoints.length}</strong> tópicos a reorganizar</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={orderedPoints.length === 0}
              onClick={handleExecute}
              className="px-5 py-2 text-xs font-bold bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>Aplicar Reorganização</span>
            </button>
          </div>
        </div>
      </div>

      {/* SUB-MODAL: Salvar Preset */}
      {saveModalOpen && (
        <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="w-5 h-5 text-amber-600" />
                <h4 className="text-sm font-bold text-zinc-900">Salvar Modelo de Grade</h4>
              </div>
              <button onClick={() => setSaveModalOpen(false)} className="text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Nome do Modelo *</label>
                <input
                  type="text"
                  value={savePresetName}
                  onChange={e => setSavePresetName(e.target.value)}
                  placeholder="Ex: Minha Grade Policial, Ciclo Magistratura..."
                  className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-300 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">Descrição (opcional)</label>
                <textarea
                  rows={2}
                  value={savePresetDesc}
                  onChange={e => setSavePresetDesc(e.target.value)}
                  placeholder="Ex: 2 matérias por dia de Seg a Sex com Doutrina e Lei Seca..."
                  className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-300 rounded-lg text-zinc-900 focus:outline-hidden focus:border-zinc-900 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!savePresetName.trim()}
                onClick={handleConfirmSavePreset}
                className="px-4 py-1.5 text-xs font-bold bg-zinc-900 text-white rounded-lg disabled:opacity-50"
              >
                Salvar Modelo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
