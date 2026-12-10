import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  AppState,
  PontoEstudo,
  Edital,
  EditalStatus,
  TabMode,
  ViewMode,
  TipoEstudo,
  Cronograma,
  BlocoHorario,
  SessaoEstudo,
  ErroEstudo,
  Simulado,
  OrigemErro,
  PrioridadeErro
} from './types';
import { 
  loadLocalUserState, 
  fetchCloudUserState, 
  saveLocalUserState, 
  saveCloudUserState, 
  hasLocalUserDraft, 
  loadSyncMeta, 
  saveSyncMeta, 
  statesAreEqual, 
  exportBackup, 
  getInitialState, 
  getEmptyUserState 
} from './utils/storage';
import { isSupabaseConfigured } from './lib/supabase';
import { uid, hojeStr, addDays, parseEditalMarkdown, parseMarkdownStudyPoints, distributePlannedDates, SmartEditalHierarchy, calcularDificuldadeAutomatica, calcularPercentualAcerto } from './utils/helpers';
import { normalizarGabaritoParaQuestao } from './utils/simuladoParser';
import { COLOR_PALETTE } from './data/seed';
import confetti from 'canvas-confetti';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AuthPage } from './components/auth/AuthPage';

// Components
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { FilterBar } from './components/FilterBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { WeeklyListView } from './components/WeeklyListView';
import { CalendarView } from './components/CalendarView';
import { SubjectGroupView } from './components/SubjectGroupView';
import { WeeklyScheduleView } from './components/WeeklyScheduleView';
import { FocusTimerView } from './components/FocusTimerView';
import { EditaisView } from './components/EditaisView';
import { PerformanceView } from './components/PerformanceView';
import { RevisaoView } from './components/RevisaoView';
import { CadernoErrosView } from './components/CadernoErrosView';
import { HojeView } from './components/HojeView';
import { SimuladosView } from './components/SimuladosView';
import { FloatingTimerWidget } from './components/FloatingTimerWidget';

// Modals
import { PontoModal } from './components/modals/PontoModal';
import { EditalModal } from './components/modals/EditalModal';
import { EditalSmartImportModal } from './components/modals/EditalSmartImportModal';
import { EditalImportModal } from './components/modals/EditalImportModal';
import { DetailPontoModal, DetailDrawerTab } from './components/modals/DetailPontoModal';
import { ReorganizeModal } from './components/modals/ReorganizeModal';
import { SubjectManagerModal } from './components/modals/SubjectManagerModal';
import { ImportBackupModal, ImportScheduleDestination } from './components/modals/ImportBackupModal';
import { ExportScheduleModal } from './components/modals/ExportScheduleModal';
import { CronogramaManagerModal } from './components/modals/CronogramaManagerModal';
import { ExamDateModal } from './components/modals/ExamDateModal';
import { FocusDurationModal } from './components/modals/FocusDurationModal';
import { SplitPontoModal } from './components/modals/SplitPontoModal';
import { BulkEditModal } from './components/modals/BulkEditModal';
import { ErroModal, ErroFormPayload, ErroPrefillContext } from './components/modals/ErroModal';
import { SimuladoImportModal } from './components/modals/SimuladoImportModal';
import { SyncConflictModal, SyncConflictOrigem } from './components/modals/SyncConflictModal';

interface CronogramaDashboardProps {
  userId?: string;
}

function CronogramaDashboard({ userId }: CronogramaDashboardProps) {
  // Rascunho local lido na abertura: base para saber se houve edição antes da nuvem responder
  const [initialLocalState] = useState<AppState>(() => loadLocalUserState(userId));
  const hadLocalDraftRef = useRef<boolean>(hasLocalUserDraft(userId));
  const [state, setState] = useState<AppState>(initialLocalState);
  const [activeTab, setActiveTab] = useState<TabMode>('hoje');
  const [theme, setTheme] = useState<'light' | 'dark' | 'sepia'>(() => {
    const saved = localStorage.getItem('estante_estudos_theme');
    return (saved as 'light' | 'dark' | 'sepia') || 'light';
  });

  useEffect(() => {
    localStorage.setItem('estante_estudos_theme', theme);
    const body = document.body;
    body.classList.remove('theme-dark', 'theme-sepia');
    if (theme === 'dark') body.classList.add('theme-dark');
    if (theme === 'sepia') body.classList.add('theme-sepia');
  }, [theme]);

  const [search, setSearch] = useState('');
  const [selectedMateria, setSelectedMateria] = useState('todas');
  const [tipoEstudoFilter, setTipoEstudoFilter] = useState<TipoEstudo | 'todos'>('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [diffFilter, setDiffFilter] = useState('todas');

  // Modal states
  const [isPontoModalOpen, setIsPontoModalOpen] = useState(false);
  const [editingPonto, setEditingPonto] = useState<PontoEstudo | null>(null);
  const [initialDateForNewPonto, setInitialDateForNewPonto] = useState<string | undefined>(undefined);
  const [initialMateriaForNewPonto, setInitialMateriaForNewPonto] = useState<string | undefined>(undefined);

  const [isEditalModalOpen, setIsEditalModalOpen] = useState(false);
  const [editingEdital, setEditingEdital] = useState<Edital | null>(null);
  const [isExamDateModalOpen, setIsExamDateModalOpen] = useState(false);

  // Smart Edital Structurer Modal & JSON/MD Import Modal
  const [smartImportHierarchy, setSmartImportHierarchy] = useState<SmartEditalHierarchy | null>(null);
  const [smartImportTargetEditalId, setSmartImportTargetEditalId] = useState<string | null>(null);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);
  const [isEditalImportModalOpen, setIsEditalImportModalOpen] = useState(false);
  const [editalImportTarget, setEditalImportTarget] = useState<Edital | null>(null);

  const [detailPonto, setDetailPonto] = useState<PontoEstudo | null>(null);
  const [detailInitialTab, setDetailInitialTab] = useState<DetailDrawerTab>('resumo');
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const handleOpenDetailDrawer = useCallback((ponto: PontoEstudo, tab: DetailDrawerTab = 'resumo') => {
    setDetailPonto(ponto);
    setDetailInitialTab(tab);
    setIsDetailModalOpen(true);
  }, []);

  // Split Ponto Modal States
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [splittingPonto, setSplittingPonto] = useState<PontoEstudo | null>(null);

  // Bulk edit modal states & Toast feedback
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);
  const [bulkEditInitialSelection, setBulkEditInitialSelection] = useState<string[]>([]);
  const [toastNotification, setToastNotification] = useState<string | null>(null);

  // Caderno de Erros & Simulado modal states
  const [isErroModalOpen, setIsErroModalOpen] = useState(false);
  const [editingErro, setEditingErro] = useState<ErroEstudo | null>(null);
  const [erroPrefill, setErroPrefill] = useState<ErroPrefillContext | null>(null);
  const [isSimuladoImportModalOpen, setIsSimuladoImportModalOpen] = useState(false);

  // Focus configuration states
  const [focusTargetPonto, setFocusTargetPonto] = useState<PontoEstudo | null>(null);
  const [isFocusDurationModalOpen, setIsFocusDurationModalOpen] = useState(false);

  const [isReorganizeModalOpen, setIsReorganizeModalOpen] = useState(false);
  const [isSubjectManagerOpen, setIsSubjectManagerOpen] = useState(false);
  const [importTargetEdital, setImportTargetEdital] = useState<Edital | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isCronogramaManagerOpen, setIsCronogramaManagerOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Weekly Schedule & Focus Timer Handlers
  const handleUpdateGrade = useCallback((novaGrade: BlocoHorario[]) => {
    setState(prev => ({
      ...prev,
      gradeSemanal: novaGrade
    }));
  }, []);

  // Active Focus Timer state managed at App level (persisted to localStorage so refresh never loses progress)
  const TIMER_STORAGE_KEY = `estante_estudos_active_timer_${userId || 'guest'}`;
  const [activeTimer, setActiveTimer] = useState<{
    isRunning: boolean;
    mode: 'cronometro' | 'pomodoro' | 'pausa';
    secondsElapsed: number;
    targetSeconds: number;
    materia: string;
    assunto: string;
    pontoId?: string;
    cronogramaId?: string;
    marcarComoLido: boolean;
    notas: string;
    tipoEstudo?: TipoEstudo;
  }>(() => {
    try {
      const savedRaw = localStorage.getItem(TIMER_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed && typeof parsed.secondsElapsed === 'number') {
          let elapsed = parsed.secondsElapsed;
          if (parsed.isRunning && typeof parsed.savedAt === 'number') {
            const diffSec = Math.max(0, Math.floor((Date.now() - parsed.savedAt) / 1000));
            elapsed += diffSec;
          }
          return {
            isRunning: Boolean(parsed.isRunning),
            mode: parsed.mode || 'pomodoro',
            secondsElapsed: elapsed,
            targetSeconds: parsed.targetSeconds ?? 50 * 60,
            materia: parsed.materia || '',
            assunto: parsed.assunto || '',
            pontoId: parsed.pontoId,
            cronogramaId: parsed.cronogramaId,
            marcarComoLido: parsed.marcarComoLido ?? true,
            notas: parsed.notas || '',
            tipoEstudo: parsed.tipoEstudo
          };
        }
      }
    } catch (_) {}
    return {
      isRunning: false,
      mode: 'pomodoro',
      secondsElapsed: 0,
      targetSeconds: 50 * 60,
      materia: '',
      assunto: '',
      marcarComoLido: true,
      notas: ''
    };
  });

  useEffect(() => {
    try {
      if (activeTimer.isRunning || activeTimer.secondsElapsed > 0) {
        localStorage.setItem(
          TIMER_STORAGE_KEY,
          JSON.stringify({ ...activeTimer, savedAt: Date.now() })
        );
      } else {
        localStorage.removeItem(TIMER_STORAGE_KEY);
      }
    } catch (_) {}
  }, [activeTimer, TIMER_STORAGE_KEY]);

  useEffect(() => {
    if (!activeTimer.isRunning) return;
    const interval = setInterval(() => {
      setActiveTimer(prev => {
        if (!prev.isRunning) return prev;
        return { ...prev, secondsElapsed: prev.secondsElapsed + 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTimer.isRunning]);

  const handleStartFocus = useCallback((ponto: PontoEstudo) => {
    setFocusTargetPonto(ponto);
    setIsFocusDurationModalOpen(true);
  }, []);

  const handleConfirmStartFocus = useCallback((minutes: number, mode: 'pomodoro' | 'cronometro') => {
    if (!focusTargetPonto) return;
    setActiveTimer({
      isRunning: true,
      mode: mode,
      secondsElapsed: 0,
      targetSeconds: minutes * 60,
      materia: focusTargetPonto.materia,
      assunto: focusTargetPonto.titulo,
      pontoId: focusTargetPonto.id,
      cronogramaId: focusTargetPonto.cronogramaId,
      marcarComoLido: true,
      notas: focusTargetPonto.notas || '',
      tipoEstudo: focusTargetPonto.tipoEstudo
    });
    setIsFocusDurationModalOpen(false);
    setFocusTargetPonto(null);
    setActiveTab('foco');
  }, [focusTargetPonto]);

  const handleDeleteSessao = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      sessoesEstudo: (prev.sessoesEstudo || []).filter(s => s.id !== id)
    }));
  }, []);

  const handleUpdateSessao = useCallback((id: string, updated: Partial<SessaoEstudo>) => {
    setState(prev => ({
      ...prev,
      sessoesEstudo: (prev.sessoesEstudo || []).map(s => s.id === id ? { ...s, ...updated } : s)
    }));
  }, []);

  const handleSaveSessao = useCallback((novaSessaoData: Omit<SessaoEstudo, 'id'>, marcarPontoLidoId?: string) => {
    setState(prev => {
      let cronogramaId = novaSessaoData.cronogramaId;
      if (!cronogramaId && novaSessaoData.pontoId) {
        const associatedPoint = prev.pontos.find(p => p.id === novaSessaoData.pontoId);
        if (associatedPoint) {
          cronogramaId = associatedPoint.cronogramaId;
        }
      }
      if (!cronogramaId && prev.activeCronogramaId && prev.activeCronogramaId !== 'all') {
        cronogramaId = prev.activeCronogramaId;
      }
      if (!cronogramaId && prev.cronogramas.length > 0) {
        const matchingPoint = prev.pontos.find(p => p.materia === novaSessaoData.materia);
        if (matchingPoint && matchingPoint.cronogramaId) {
          cronogramaId = matchingPoint.cronogramaId;
        } else {
          cronogramaId = prev.cronogramas[0].id;
        }
      }

      const novaSessao: SessaoEstudo = {
        ...novaSessaoData,
        cronogramaId,
        id: uid()
      };

      let nextPontos = prev.pontos;
      if (marcarPontoLidoId) {
        nextPontos = prev.pontos.map(p => p.id === marcarPontoLidoId ? { ...p, lido: true } : p);
      }
      return {
        ...prev,
        pontos: nextPontos,
        sessoesEstudo: [novaSessao, ...(prev.sessoesEstudo || [])]
      };
    });
  }, []);

  const handleStartQuickFocus = useCallback((config: {
    materia: string;
    assunto: string;
    tipoEstudo?: TipoEstudo;
  }) => {
    setActiveTimer({
      isRunning: true,
      mode: 'pomodoro',
      secondsElapsed: 0,
      targetSeconds: 50 * 60,
      materia: config.materia,
      assunto: config.assunto,
      cronogramaId: stateRef.current.activeCronogramaId !== 'all' ? stateRef.current.activeCronogramaId : undefined,
      marcarComoLido: false,
      notas: '',
      tipoEstudo: config.tipoEstudo
    });
    setActiveTab('foco');
  }, []);

  const handleFinishFloatingTimer = useCallback(() => {
    if (activeTimer.secondsElapsed < 10) return;
    const now = Date.now();
    handleSaveSessao(
      {
        cronogramaId: activeTimer.cronogramaId,
        materia: activeTimer.materia || 'Estudo Geral',
        assunto: activeTimer.assunto || activeTimer.materia || 'Sessão de foco',
        pontoId: activeTimer.pontoId,
        duracaoSegundos: activeTimer.secondsElapsed,
        data: hojeStr(),
        inicioTimestamp: now - activeTimer.secondsElapsed * 1000,
        fimTimestamp: now,
        tipoTimer: activeTimer.mode === 'cronometro' ? 'cronometro' : 'pomodoro',
        notas: activeTimer.notas || undefined,
        tipoEstudo: activeTimer.tipoEstudo
      },
      activeTimer.marcarComoLido ? activeTimer.pontoId : undefined
    );
    const mins = Math.max(1, Math.round(activeTimer.secondsElapsed / 60));
    setActiveTimer(prev => ({ ...prev, isRunning: false, secondsElapsed: 0 }));
    setToastNotification(`Sessão de ${mins} min salva em ${activeTimer.materia || 'Estudo Geral'}.`);
    setTimeout(() => setToastNotification(null), 3500);
  }, [activeTimer, handleSaveSessao]);

  const handleUpdateMetaDiaria = useCallback((minutos: number) => {
    setState(prev => ({
      ...prev,
      metaDiariaMinutos: Math.max(15, minutos)
    }));
  }, []);

  // State persistence: Auto-save at 30s, manual save, and revert capabilities
  const isCloudSync = Boolean(userId) && isSupabaseConfigured();
  const [lastSavedState, setLastSavedState] = useState<AppState>(initialLocalState);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveCountdown, setAutoSaveCountdown] = useState<number | null>(null);
  // Versão da nuvem (updated_at) em que o estado deste aparelho se baseia
  const [cloudVersion, setCloudVersion] = useState<string | null>(null);
  // true quando já lemos a nuvem e não há conflito pendente: só então salvamos
  const [syncReady, setSyncReady] = useState<boolean>(!isCloudSync);
  const [syncConflict, setSyncConflict] = useState<{
    origem: SyncConflictOrigem;
    cloudState: AppState;
    cloudVersion: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const lastSavedStateRef = useRef(lastSavedState);
  lastSavedStateRef.current = lastSavedState;
  const isSavingRef = useRef(isSaving);
  isSavingRef.current = isSaving;
  const cloudVersionRef = useRef<string | null>(null);
  const syncReadyRef = useRef<boolean>(!isCloudSync);
  const initialLoadDoneRef = useRef<boolean>(!isCloudSync);
  const loadingCloudRef = useRef(false);
  const isMountedRef = useRef(true);
  const failureCountRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const retrySyncRef = useRef<() => void>(() => {});

  // Determine if there are pending unsaved changes compared to the cloud version
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(state) !== JSON.stringify(lastSavedState);
  }, [state, lastSavedState]);

  const applyCloudVersion = useCallback((version: string | null) => {
    cloudVersionRef.current = version;
    setCloudVersion(version);
    if (version) {
      const d = new Date(version);
      setLastSavedAt(isNaN(d.getTime()) ? new Date() : d);
    }
  }, []);

  const markSyncReady = useCallback((ready: boolean) => {
    syncReadyRef.current = ready;
    setSyncReady(ready);
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const clearSyncFailure = useCallback(() => {
    failureCountRef.current = 0;
    clearRetryTimer();
    setSaveError(null);
  }, [clearRetryTimer]);

  // Falha ao ler ou salvar na nuvem: avisa e agenda nova tentativa (5s, 15s, 30s, depois a cada 60s)
  const reportSyncFailure = useCallback((message: string, kind: 'carregar' | 'salvar') => {
    const RETRY_DELAYS_SECONDS = [5, 15, 30, 60];
    const isFirstFailure = failureCountRef.current === 0;
    const delay = RETRY_DELAYS_SECONDS[Math.min(failureCountRef.current, RETRY_DELAYS_SECONDS.length - 1)];
    failureCountRef.current += 1;
    setSaveError(message || 'Erro de conexão');
    if (isFirstFailure) {
      setToastNotification(
        kind === 'salvar'
          ? 'Não consegui salvar na nuvem. Suas edições continuam neste aparelho e vou tentar de novo sozinho.'
          : 'Não consegui carregar a versão da nuvem. Você pode continuar editando, e vou tentar de novo sozinho.'
      );
      setTimeout(() => setToastNotification(null), 6000);
    }
    clearRetryTimer();
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      retrySyncRef.current();
    }, delay * 1000);
  }, [clearRetryTimer]);

  // Core save routine to Supabase (só grava se a nuvem ainda estiver na versão conhecida)
  const executeCloudSave = useCallback(async (stateToSave: AppState) => {
    if (isSavingRef.current) return;
    if (!syncReadyRef.current) {
      // Ainda não lemos a nuvem (ou há conflito aberto): não dá para salvar com segurança
      if (!initialLoadDoneRef.current) retrySyncRef.current();
      return;
    }
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const res = await saveCloudUserState(stateToSave, userId, cloudVersionRef.current);
      if (!isMountedRef.current) return;
      if (res.status === 'saved') {
        applyCloudVersion(res.version);
        setLastSavedState(stateToSave);
        setAutoSaveCountdown(null);
        clearSyncFailure();
      } else if (res.status === 'conflict') {
        clearSyncFailure();
        markSyncReady(false);
        setSyncConflict({ origem: 'salvamento', cloudState: res.cloud.state, cloudVersion: res.cloud.version });
      } else {
        reportSyncFailure(res.error, 'salvar');
      }
    } catch (err: any) {
      console.error('Error saving state to Supabase:', err);
      reportSyncFailure(err?.message || 'Erro inesperado', 'salvar');
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) setIsSaving(false);
    }
  }, [userId, applyCloudVersion, clearSyncFailure, markSyncReady, reportSyncFailure]);

  // Lê a nuvem ao abrir e compara com o rascunho deste aparelho antes de trocar qualquer coisa
  const loadFromCloud = useCallback(async () => {
    if (!userId || initialLoadDoneRef.current || loadingCloudRef.current) return;
    loadingCloudRef.current = true;
    try {
      const res = await fetchCloudUserState(userId);
      if (!isMountedRef.current) return;
      if (res.status === 'error') {
        reportSyncFailure(res.error, 'carregar');
        return;
      }
      initialLoadDoneRef.current = true;
      clearSyncFailure();

      const local = stateRef.current;
      const editedSinceOpen = local !== initialLocalState;
      const meta = loadSyncMeta(userId);

      if (res.status === 'missing') {
        // Usuário sem linha na nuvem: cria com o rascunho local, se houver, ou vazio
        const keepLocal = hadLocalDraftRef.current || editedSinceOpen;
        const toSave = keepLocal ? local : getEmptyUserState();
        if (!keepLocal) {
          setState(toSave);
          setLastSavedState(toSave);
        }
        applyCloudVersion(null);
        markSyncReady(true);
        void executeCloudSave(toSave);
        return;
      }

      const adoptCloud = () => {
        setState(res.state);
        setLastSavedState(res.state);
        saveLocalUserState(res.state, userId);
        applyCloudVersion(res.version);
        markSyncReady(true);
      };

      if (statesAreEqual(local, res.state)) {
        adoptCloud();
        return;
      }

      // Sem metadados (versão anterior do app), um rascunho diferente da nuvem pode ter edições não salvas
      const localHasUnsavedEdits = editedSinceOpen || (meta ? meta.dirty : hadLocalDraftRef.current);
      if (!localHasUnsavedEdits) {
        adoptCloud();
        return;
      }

      if (meta?.baseVersion && meta.baseVersion === res.version) {
        // A nuvem não mudou desde a última sincronização deste aparelho:
        // o rascunho local é mais novo e segue para a nuvem no próximo salvamento
        setLastSavedState(res.state);
        applyCloudVersion(res.version);
        markSyncReady(true);
        return;
      }

      // Os dois lados mudaram: pergunta qual manter
      setLastSavedState(res.state);
      setSyncConflict({ origem: 'abertura', cloudState: res.state, cloudVersion: res.version });
    } catch (err: any) {
      console.error('Error fetching cloud state:', err);
      if (isMountedRef.current) reportSyncFailure(err?.message || 'Erro inesperado', 'carregar');
    } finally {
      loadingCloudRef.current = false;
    }
  }, [userId, initialLocalState, applyCloudVersion, clearSyncFailure, executeCloudSave, markSyncReady, reportSyncFailure]);

  // Nova tentativa: termina a leitura inicial ou reenvia o que ainda não foi salvo
  retrySyncRef.current = () => {
    if (!initialLoadDoneRef.current) {
      void loadFromCloud();
      return;
    }
    if (!syncReadyRef.current) return;
    if (JSON.stringify(stateRef.current) !== JSON.stringify(lastSavedStateRef.current)) {
      void executeCloudSave(stateRef.current);
    } else {
      clearSyncFailure();
    }
  };

  const handleRetrySaveNow = useCallback(() => {
    clearRetryTimer();
    retrySyncRef.current();
  }, [clearRetryTimer]);

  // Sync state with cloud when user logs in or mounts
  useEffect(() => {
    isMountedRef.current = true;
    if (isCloudSync) {
      void loadFromCloud();
    }
    return () => {
      isMountedRef.current = false;
      clearRetryTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ao voltar a conexão, tenta de novo na hora
  useEffect(() => {
    const handleOnline = () => {
      if (retryTimerRef.current !== null) {
        clearRetryTimer();
        retrySyncRef.current();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [clearRetryTimer]);

  // Always update local storage draft immediately so browser refresh/crash never loses data
  useEffect(() => {
    saveLocalUserState(state, userId);
  }, [state, userId]);

  // Guarda em que versão da nuvem o rascunho se baseia e se ele tem edições não enviadas
  useEffect(() => {
    if (!isCloudSync || !syncReady) return;
    saveSyncMeta({ baseVersion: cloudVersion, dirty: hasUnsavedChanges }, userId);
  }, [isCloudSync, syncReady, cloudVersion, hasUnsavedChanges, userId]);

  const handleKeepLocalVersion = useCallback(() => {
    if (!syncConflict) return;
    // A versão da nuvem vista no aviso passa a ser a base; o envio só grava se ela não mudou de novo
    setLastSavedState(syncConflict.cloudState);
    applyCloudVersion(syncConflict.cloudVersion);
    setSyncConflict(null);
    markSyncReady(true);
    void executeCloudSave(stateRef.current);
  }, [syncConflict, applyCloudVersion, markSyncReady, executeCloudSave]);

  const handleUseCloudVersion = useCallback(() => {
    if (!syncConflict) return;
    setState(syncConflict.cloudState);
    setLastSavedState(syncConflict.cloudState);
    saveLocalUserState(syncConflict.cloudState, userId);
    applyCloudVersion(syncConflict.cloudVersion);
    setAutoSaveCountdown(null);
    setSyncConflict(null);
    markSyncReady(true);
  }, [syncConflict, userId, applyCloudVersion, markSyncReady]);

  // Manual save trigger (Header button or Ctrl+S)
  const handleManualSave = useCallback(() => {
    if (!hasUnsavedChanges || isSavingRef.current) return;
    clearRetryTimer();
    executeCloudSave(stateRef.current);
  }, [hasUnsavedChanges, executeCloudSave, clearRetryTimer]);

  // Revert/discard changes to last saved cloud state
  const handleDiscardChanges = useCallback(() => {
    if (!hasUnsavedChanges) return;
    const restored = lastSavedStateRef.current;
    setState(restored);
    saveLocalUserState(restored, userId);
    setAutoSaveCountdown(null);
    clearSyncFailure();
  }, [hasUnsavedChanges, userId, clearSyncFailure]);

  // 30-second Auto-save mechanism with visual countdown
  useEffect(() => {
    if (!hasUnsavedChanges) {
      setAutoSaveCountdown(null);
      return;
    }

    const AUTO_SAVE_SECONDS = 30;
    setAutoSaveCountdown(AUTO_SAVE_SECONDS);

    const countdownInterval = setInterval(() => {
      setAutoSaveCountdown(prev => {
        if (prev === null || prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const autoSaveTimer = setTimeout(() => {
      executeCloudSave(stateRef.current);
    }, AUTO_SAVE_SECONDS * 1000);

    return () => {
      clearInterval(countdownInterval);
      clearTimeout(autoSaveTimer);
    };
    // lastSavedState entra aqui para reagendar quando houve edição durante um salvamento
  }, [hasUnsavedChanges, state, lastSavedState, executeCloudSave]);

  // Shortcut: Ctrl+S / Cmd+S to save manually
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (hasUnsavedChanges && !isSavingRef.current) {
          clearRetryTimer();
          executeCloudSave(stateRef.current);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasUnsavedChanges, executeCloudSave, clearRetryTimer]);

  // Warn user when closing tab if there are unsaved cloud changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleResetToInitial = useCallback(async () => {
    const initial = userId ? getEmptyUserState() : getInitialState();
    setState(initial);
    setActiveTab('hoje');
    saveLocalUserState(initial, userId);
    await executeCloudSave(initial);
  }, [userId, executeCloudSave]);

  // Filter points belonging to active schedule (or all if activeCronogramaId === 'all')
  const activeSchedulePoints = useMemo(() => {
    const pts = state?.pontos || [];
    if (!state?.activeCronogramaId || state.activeCronogramaId === 'all') {
      return pts;
    }
    return pts.filter(p => p.cronogramaId === state.activeCronogramaId);
  }, [state?.pontos, state?.activeCronogramaId]);

  // Filter errors belonging to active schedule (or all if activeCronogramaId === 'all')
  const activeScheduleErros = useMemo(() => {
    const list = state?.cadernoErros || [];
    if (!state?.activeCronogramaId || state.activeCronogramaId === 'all') {
      return list;
    }
    return list.filter(e => !e.cronogramaId || e.cronogramaId === state.activeCronogramaId);
  }, [state?.cadernoErros, state?.activeCronogramaId]);

  const activeScheduleSimulados = useMemo(() => {
    const list = state?.simulados || [];
    if (!state?.activeCronogramaId || state.activeCronogramaId === 'all') {
      return list;
    }
    return list.filter(s => !s.cronogramaId || s.cronogramaId === state.activeCronogramaId);
  }, [state?.simulados, state?.activeCronogramaId]);

  // Unique list of subjects in the active schedule
  const materias = useMemo(() => {
    const fromPoints = activeSchedulePoints.map(p => p.materia);
    const fromColors = Object.keys(state?.materiasCores || {});
    const set = new Set([...fromPoints, ...fromColors]);
    const list = Array.from(set).filter(Boolean);

    if (state.materiaOrder && state.materiaOrder.length > 0) {
      const orderMap = new Map<string, number>(state.materiaOrder.map((m, idx) => [m, idx]));
      return list.sort((a, b) => {
        const idxA = orderMap.has(a) ? orderMap.get(a)! : 9999;
        const idxB = orderMap.has(b) ? orderMap.get(b)! : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return a.localeCompare(b, 'pt');
      });
    }
    return list.sort((a, b) => a.localeCompare(b, 'pt'));
  }, [activeSchedulePoints, state?.materiasCores, state.materiaOrder]);

  // Subject counts
  const materiasCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (activeSchedulePoints || []).forEach(p => {
      counts[p.materia] = (counts[p.materia] || 0) + 1;
    });
    return counts;
  }, [activeSchedulePoints]);

  // Global Subject counts (across all schedules)
  const globalMateriasCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (state?.pontos || []).forEach(p => {
      counts[p.materia] = (counts[p.materia] || 0) + 1;
    });
    return counts;
  }, [state?.pontos]);

  // Study type counts
  const tipoEstudoCounts = useMemo(() => {
    let doutrina = 0;
    let lei_seca = 0;
    let jurisprudencia = 0;

    (activeSchedulePoints || []).forEach(p => {
      if (p.tipoEstudo === 'lei_seca') lei_seca++;
      else if (p.tipoEstudo === 'jurisprudencia') jurisprudencia++;
      else doutrina++;
    });

    return {
      todos: (activeSchedulePoints || []).length,
      doutrina,
      lei_seca,
      jurisprudencia
    };
  }, [activeSchedulePoints]);

  // Filtered study points
  const filteredPontos = useMemo(() => {
    const q = search.trim().toLowerCase();

    return activeSchedulePoints.filter(p => {
      // Subject filter
      if (selectedMateria !== 'todas' && p.materia !== selectedMateria) {
        return false;
      }

      // Study type filter
      if (tipoEstudoFilter !== 'todos') {
        const pointTipo = p.tipoEstudo || 'doutrina';
        if (pointTipo !== tipoEstudoFilter) return false;
      }

      // Search query in title, subject, notes, law articles, or jurisprudence
      if (q) {
        const inTitulo = p.titulo.toLowerCase().includes(q);
        const inMateria = p.materia.toLowerCase().includes(q);
        const inNotas = (p.notas || '').toLowerCase().includes(q);
        const inArts = (p.artigosLei || '').toLowerCase().includes(q);
        const inJuris = (p.jurisprudenciaRef || '').toLowerCase().includes(q);
        if (!inTitulo && !inMateria && !inNotas && !inArts && !inJuris) return false;
      }

      // Status filter
      if (statusFilter === 'pendentes-leitura' && p.lido) return false;
      if (statusFilter === 'lidos' && !p.lido) return false;
      if (statusFilter === 'sem-questoes' && p.qFeitas) return false;
      if (statusFilter === 'questoes-feitas' && !p.qFeitas) return false;
      if (statusFilter === '100-concluido' && (!p.lido || !p.qFeitas)) return false;

      // Difficulty filter (Automatic based on performance: Fácil >= 70%, Médio 46-69%, Difícil <= 45%)
      const effectiveDif = calcularDificuldadeAutomatica(p);
      if (diffFilter === 'sem' && effectiveDif !== null) return false;
      if (['facil', 'medio', 'dificil'].includes(diffFilter) && effectiveDif !== diffFilter) {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (a.data && b.data) {
        if (a.data !== b.data) return a.data.localeCompare(b.data);
        const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
        const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
        return oA - oB;
      }
      if (a.data && !b.data) return -1;
      if (!a.data && b.data) return 1;
      const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
      const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
      return oA - oB;
    });
  }, [activeSchedulePoints, selectedMateria, tipoEstudoFilter, search, statusFilter, diffFilter]);

  // Active Cronograma Object
  const activeCronogramaObj = useMemo(() => {
    return state.cronogramas.find(c => c.id === state.activeCronogramaId);
  }, [state.cronogramas, state.activeCronogramaId]);

  // Revision badge count for MobileBottomNav
  const mobileRevisionCount = useMemo(() => {
    const hoje = hojeStr();
    const spacedDue = activeSchedulePoints.reduce((acc, p) => {
      const pendentes = (p.revisoesEspacadas || []).filter(
        r => !r.concluida && r.dataPrevista && r.dataPrevista <= hoje
      ).length;
      return acc + pendentes;
    }, 0);
    if (spacedDue > 0) return spacedDue;
    return activeSchedulePoints.filter(p => {
      if (!p.lido) return false;
      const difAuto = calcularDificuldadeAutomatica(p);
      const pct = calcularPercentualAcerto(p);
      return difAuto === 'dificil' || (difAuto === 'medio' && pct !== null);
    }).length;
  }, [activeSchedulePoints]);

  // Point Operations
  const handleUpdatePonto = useCallback((id: string, updated: Partial<PontoEstudo>) => {
    setState(prev => {
      const nextPontos = prev.pontos.map(p => {
        if (p.id === id) {
          const isBecomingFullyDone = (updated.lido ?? p.lido) && (updated.qFeitas ?? p.qFeitas) && !(p.lido && p.qFeitas);
          if (isBecomingFullyDone) {
            try {
              confetti({
                particleCount: 40,
                spread: 55,
                origin: { y: 0.8 },
                colors: ['#18181B', '#059669', '#2563EB', '#D97706']
              });
            } catch (_) {}
          }
          const merged = { ...p, ...updated, updatedAt: Date.now() };
          // Auto update dif if questions are updated
          if (updated.qTotal !== undefined || updated.qAcertos !== undefined) {
            merged.dif = calcularDificuldadeAutomatica(merged);
          }
          return merged;
        }
        return p;
      });
      return { ...prev, pontos: nextPontos };
    });
  }, []);

  const handleDeletePonto = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      pontos: prev.pontos.filter(p => p.id !== id)
    }));
  }, []);

  const handleBatchUpdatePontos = useCallback((ids: string[], updated: Partial<PontoEstudo>) => {
    setState(prev => {
      const idSet = new Set(ids);
      const nextPontos = prev.pontos.map(p => {
        if (idSet.has(p.id)) {
          return {
            ...p,
            ...updated,
            updatedAt: Date.now()
          };
        }
        return p;
      });
      return { ...prev, pontos: nextPontos };
    });

    const label = updated.tipoEstudo 
      ? (updated.tipoEstudo === 'lei_seca' ? 'Lei Seca' : updated.tipoEstudo === 'jurisprudencia' ? 'Jurisprudência' : 'Doutrina')
      : 'atualizados';
    setToastNotification(`${ids.length} ${ids.length === 1 ? 'tópico alterado' : 'tópicos alterados'} para ${label} com sucesso!`);
    setTimeout(() => setToastNotification(null), 3500);
  }, []);

  const handleMovePonto = useCallback((id: string, direction: 'up' | 'down') => {
    setState(prev => {
      const targetPonto = prev.pontos.find(p => p.id === id);
      if (!targetPonto) return prev;

      // Find all points of the same materia and cronograma, sorted by logical ordem
      const subjectPoints = prev.pontos
        .filter(p => p.materia === targetPonto.materia && p.cronogramaId === targetPonto.cronogramaId)
        .sort((a, b) => {
          const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
          const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
          if (oA !== oB) return oA - oB;
          return (a.createdAt || 0) - (b.createdAt || 0);
        });

      const position = subjectPoints.findIndex(p => p.id === id);
      if (position === -1) return prev;

      let swapWithPos = -1;
      if (direction === 'up' && position > 0) {
        swapWithPos = position - 1;
      } else if (direction === 'down' && position < subjectPoints.length - 1) {
        swapWithPos = position + 1;
      }

      if (swapWithPos === -1) return prev;

      // Swap their positions
      const reordered = [...subjectPoints];
      const temp = reordered[position];
      reordered[position] = reordered[swapWithPos];
      reordered[swapWithPos] = temp;

      // Reassign clean sequence ordems: 1, 2, 3...
      const ordemMap = new Map<string, number>();
      reordered.forEach((p, index) => {
        ordemMap.set(p.id, index + 1);
      });

      const nextPontos = prev.pontos.map(p => {
        if (ordemMap.has(p.id)) {
          return {
            ...p,
            ordem: ordemMap.get(p.id)!,
            updatedAt: Date.now()
          };
        }
        return p;
      });

      return {
        ...prev,
        pontos: nextPontos
      };
    });
  }, []);

  const handleReorderPontos = useCallback((materia: string, cronogramaId: string | undefined, orderedIds: string[]) => {
    setState(prev => {
      const ordemMap = new Map<string, number>();
      orderedIds.forEach((id, index) => {
        ordemMap.set(id, index + 1);
      });

      const nextPontos = prev.pontos.map(p => {
        if (p.materia === materia && (cronogramaId === undefined || p.cronogramaId === cronogramaId) && ordemMap.has(p.id)) {
          return {
            ...p,
            ordem: ordemMap.get(p.id)!,
            updatedAt: Date.now()
          };
        }
        return p;
      });

      return {
        ...prev,
        pontos: nextPontos
      };
    });
  }, []);

  const handleSavePonto = useCallback((data: {
    id?: string;
    cronogramaId?: string;
    titulo: string;
    materia: string;
    tipoEstudo: TipoEstudo;
    artigosLei?: string;
    jurisprudenciaRef?: string;
    novaMateriaCor?: string;
    data: string;
    notas: string;
  }) => {
    setState(prev => {
      const updatedColors = { ...prev.materiasCores };
      if (data.novaMateriaCor) {
        updatedColors[data.materia] = data.novaMateriaCor;
      }

      const assignedCronogramaId = data.cronogramaId || 
        (prev.activeCronogramaId !== 'all' ? prev.activeCronogramaId : (prev.cronogramas[0]?.id || 'cronograma-geral'));

      if (data.id) {
        // Edit existing
        const nextPontos = prev.pontos.map(p => {
          if (p.id === data.id) {
            return {
              ...p,
              cronogramaId: assignedCronogramaId,
              titulo: data.titulo,
              materia: data.materia,
              tipoEstudo: data.tipoEstudo,
              artigosLei: data.artigosLei,
              jurisprudenciaRef: data.jurisprudenciaRef,
              data: data.data,
              notas: data.notas,
              updatedAt: Date.now()
            };
          }
          return p;
        });
        return { ...prev, pontos: nextPontos, materiasCores: updatedColors };
      } else {
        // Add new, calculating next sequential logical ordem in this subject
        const targetCronId = assignedCronogramaId;
        const subjectPoints = prev.pontos.filter(p => p.materia === data.materia && p.cronogramaId === targetCronId);
        const maxOrdem = subjectPoints.reduce((max, p) => Math.max(max, typeof p.ordem === 'number' ? p.ordem : 0), 0);

        const newPonto: PontoEstudo = {
          id: uid(),
          cronogramaId: targetCronId,
          titulo: data.titulo,
          materia: data.materia,
          tipoEstudo: data.tipoEstudo,
          artigosLei: data.artigosLei,
          jurisprudenciaRef: data.jurisprudenciaRef,
          data: data.data,
          notas: data.notas,
          lido: false,
          qFeitas: false,
          qTotal: '',
          qAcertos: '',
          dif: null,
          showNotes: Boolean(data.notas),
          ordem: maxOrdem + 1,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        return {
          ...prev,
          pontos: [...prev.pontos, newPonto],
          materiasCores: updatedColors
        };
      }
    });
  }, []);

  const handleDuplicatePonto = useCallback((ponto: PontoEstudo) => {
    setState(prev => {
      const subjectPoints = prev.pontos.filter(p => p.materia === ponto.materia && p.cronogramaId === ponto.cronogramaId);
      const maxOrdem = subjectPoints.reduce((max, p) => Math.max(max, typeof p.ordem === 'number' ? p.ordem : 0), 0);

      const duplicated: PontoEstudo = {
        ...ponto,
        id: uid(),
        titulo: `${ponto.titulo} (Revisão)`,
        data: ponto.data ? addDays(ponto.data, 7) : ponto.data,
        lido: false,
        qFeitas: false,
        qTotal: '',
        qAcertos: '',
        dif: 'medio',
        ordem: maxOrdem + 1,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      return {
        ...prev,
        pontos: [...prev.pontos, duplicated]
      };
    });
  }, []);

  const handleConfirmSplit = useCallback((pontoId: string, parts: Array<{ titulo: string; data: string }>, efeitoCascata: boolean) => {
    setState(prev => {
      const original = prev.pontos.find(p => p.id === pontoId);
      if (!original) return prev;

      const datesSelected = parts.map(p => p.data);
      const extraSessionsCount = datesSelected.length - 1;
      const firstSelectedDate = datesSelected[0];

      // Shift subsequent points of the same subject if cascade is enabled
      const daysToShift = extraSessionsCount * 7;

      const nextPontos = prev.pontos.map(p => {
        if (p.id === pontoId) {
          return {
            ...p,
            data: datesSelected[0], // primary date
            datas: datesSelected, // all selected dates
            updatedAt: Date.now()
          };
        }

        // Apply shift to other scheduled points of the same subject
        if (
          efeitoCascata &&
          daysToShift > 0 &&
          p.materia === original.materia &&
          p.cronogramaId === original.cronogramaId &&
          p.data &&
          p.data > firstSelectedDate
        ) {
          const newData = addDays(p.data, daysToShift);
          const newDatas = p.datas && p.datas.length > 0 
            ? p.datas.map(dStr => addDays(dStr, daysToShift))
            : undefined;

          return {
            ...p,
            data: newData,
            datas: newDatas,
            updatedAt: Date.now()
          };
        }

        return p;
      });

      return {
        ...prev,
        pontos: nextPontos
      };
    });
  }, []);

  const handleMovePontoDate = useCallback((pontoId: string, newDate: string) => {
    handleUpdatePonto(pontoId, { data: newDate });
  }, [handleUpdatePonto]);

  // Edital Operations
  const handleUpdateEdital = useCallback((id: string, updated: Partial<Edital>) => {
    setState(prev => ({
      ...prev,
      editais: prev.editais.map(e => e.id === id ? { ...e, ...updated } : e)
    }));
  }, []);

  const handleDeleteEdital = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      editais: prev.editais.filter(e => e.id !== id),
      cronogramas: prev.cronogramas.map(c => c.editalId === id ? { ...c, editalId: undefined } : c)
    }));
  }, []);

  const handleSaveEdital = useCallback((editalData: {
    id?: string;
    nome: string;
    cargo: string;
    banca: string;
    dataProva: string;
    status: EditalStatus;
    conteudo: string;
  }) => {
    setState(prev => {
      if (editalData.id) {
        const nextEditais = prev.editais.map(e => {
          if (e.id === editalData.id) {
            return {
              ...e,
              nome: editalData.nome,
              cargo: editalData.cargo,
              banca: editalData.banca,
              dataProva: editalData.dataProva,
              status: editalData.status,
              conteudo: editalData.conteudo
            };
          }
          return e;
        });
        return { ...prev, editais: nextEditais };
      } else {
        const newEdital: Edital = {
          id: uid(),
          nome: editalData.nome,
          cargo: editalData.cargo,
          banca: editalData.banca,
          dataProva: editalData.dataProva,
          status: editalData.status,
          conteudo: editalData.conteudo
        };
        return {
          ...prev,
          editais: [...prev.editais, newEdital]
        };
      }
    });
  }, []);

  const handleLaunchSmartStructurer = useCallback((hierarchy: SmartEditalHierarchy, existingEditalId?: string) => {
    setSmartImportHierarchy(hierarchy);
    setSmartImportTargetEditalId(existingEditalId || null);
    setIsSmartImportOpen(true);
    setIsEditalModalOpen(false);
    setIsEditalImportModalOpen(false);
  }, []);

  const handleConfirmSmartImport = useCallback((payload: {
    existingEditalId?: string | null;
    subjectColors?: Record<string, string>;
    edital: {
      nome: string;
      cargo: string;
      banca: string;
      dataProva: string;
      status: EditalStatus;
      conteudo: string;
    };
    cronograma: {
      nome: string;
      descricao: string;
      dataProva: string;
      cor: string;
    };
    studyPlan: Array<{
      materia: string;
      titulo: string;
      tipoEstudo: TipoEstudo;
      artigosLei?: string;
      jurisprudenciaRef?: string;
      notas?: string;
      data: string;
    }>;
  }) => {
    setState(prev => {
      const existingEdital = payload.existingEditalId
        ? prev.editais.find(e => e.id === payload.existingEditalId)
        : undefined;

      const targetEditalId = existingEdital ? existingEdital.id : uid();
      const existingLinkedCrono = existingEdital
        ? prev.cronogramas.find(c => c.editalId === existingEdital.id)
        : undefined;
      const targetCroId = existingLinkedCrono ? existingLinkedCrono.id : uid();

      const nextEditais: Edital[] = existingEdital
        ? prev.editais.map(e =>
            e.id === existingEdital.id
              ? {
                  ...e,
                  nome: payload.edital.nome || e.nome,
                  cargo: payload.edital.cargo || e.cargo,
                  banca: payload.edital.banca || e.banca,
                  dataProva: payload.edital.dataProva || e.dataProva,
                  status: payload.edital.status || e.status,
                  conteudo: payload.edital.conteudo || e.conteudo
                }
              : e
          )
        : [
            {
              id: targetEditalId,
              nome: payload.edital.nome,
              cargo: payload.edital.cargo,
              banca: payload.edital.banca,
              dataProva: payload.edital.dataProva,
              status: payload.edital.status,
              conteudo: payload.edital.conteudo,
              createdAt: Date.now()
            },
            ...prev.editais
          ];

      const nextCronogramas: Cronograma[] = existingLinkedCrono
        ? prev.cronogramas.map(c =>
            c.id === existingLinkedCrono.id
              ? {
                  ...c,
                  dataProva: payload.cronograma.dataProva || c.dataProva
                }
              : c
          )
        : [
            ...prev.cronogramas,
            {
              id: targetCroId,
              nome: payload.cronograma.nome,
              descricao: payload.cronograma.descricao,
              editalId: targetEditalId,
              dataProva: payload.cronograma.dataProva,
              cor: payload.cronograma.cor || '#8C1C2C',
              createdAt: Date.now()
            }
          ];

      // Group by materia to assign sequential logical sequence (continuing existing order if appending)
      const subjectOrderCounts: Record<string, number> = {};
      if (existingLinkedCrono) {
        prev.pontos
          .filter(p => p.cronogramaId === targetCroId)
          .forEach(p => {
            const cur = subjectOrderCounts[p.materia] || 0;
            subjectOrderCounts[p.materia] = Math.max(cur, typeof p.ordem === 'number' ? p.ordem : 0);
          });
      }

      const newPontos: PontoEstudo[] = payload.studyPlan.map((p, idx) => {
        subjectOrderCounts[p.materia] = (subjectOrderCounts[p.materia] || 0) + 1;
        return {
          id: uid() + idx + Math.random().toString(36).slice(2, 6),
          cronogramaId: targetCroId,
          data: p.data,
          materia: p.materia,
          titulo: p.titulo,
          tipoEstudo: p.tipoEstudo,
          artigosLei: p.artigosLei || '',
          jurisprudenciaRef: p.jurisprudenciaRef || '',
          notas: p.notas || '',
          lido: false,
          qFeitas: false,
          qTotal: '',
          qAcertos: '',
          dif: null,
          showNotes: Boolean(p.notas),
          ordem: subjectOrderCounts[p.materia],
          createdAt: Date.now() + idx,
          updatedAt: Date.now() + idx
        };
      });

      const nextColors = { ...prev.materiasCores };
      newPontos.forEach(p => {
        if (!nextColors[p.materia]) {
          nextColors[p.materia] = payload.subjectColors?.[p.materia] || '#8C1C2C';
        }
      });

      return {
        ...prev,
        editais: nextEditais,
        cronogramas: nextCronogramas,
        pontos: [...prev.pontos, ...newPontos],
        materiasCores: nextColors,
        activeCronogramaId: targetCroId
      };
    });
    setActiveTab('pontos');

    confetti({
      particleCount: 70,
      spread: 60,
      origin: { y: 0.6 }
    });
  }, []);

  const handleImportEditalFromMd = useCallback((parsed: ReturnType<typeof parseEditalMarkdown>) => {
    const newEditalId = uid();
    const newEdital: Edital = {
      id: newEditalId,
      nome: parsed.nome,
      cargo: parsed.cargo,
      banca: parsed.banca,
      dataProva: parsed.dataProva,
      status: parsed.status,
      conteudo: parsed.conteudo,
      createdAt: Date.now()
    };

    // Check if there are markdown study points in the content
    const parsedPoints = parseMarkdownStudyPoints(parsed.conteudo);
    const newCroId = uid();
    const newCronograma: Cronograma = {
      id: newCroId,
      nome: `${parsed.nome}${parsed.cargo ? ` (${parsed.cargo})` : ''}`,
      descricao: `Cronograma gerado a partir do edital ${parsed.nome}`,
      editalId: newEditalId,
      dataProva: parsed.dataProva,
      cor: '#8C1C2C',
      createdAt: Date.now()
    };

    let newPontoItems: PontoEstudo[] = [];
    if (parsedPoints.length > 0) {
      const dates = distributePlannedDates(parsedPoints.length, {
        startDate: hojeStr(),
        topicsPerDay: 2,
        studyDaysMode: 'seg-sab'
      });

      const subjectOrderCounts: Record<string, number> = {};
      newPontoItems = parsedPoints.map((p, idx) => {
        const mat = p.materia || 'Geral';
        subjectOrderCounts[mat] = (subjectOrderCounts[mat] || 0) + 1;
        return {
          id: uid() + idx,
          cronogramaId: newCroId,
          data: p.data || dates[idx] || hojeStr(),
          materia: mat,
          titulo: p.titulo,
          tipoEstudo: p.tipoEstudo || 'doutrina',
          artigosLei: p.artigosLei || '',
          jurisprudenciaRef: p.jurisprudenciaRef || '',
          notas: p.notas || '',
          lido: false,
          qFeitas: false,
          qTotal: '',
          qAcertos: '',
          dif: null,
          showNotes: Boolean(p.notas),
          ordem: subjectOrderCounts[mat],
          createdAt: Date.now() + idx,
          updatedAt: Date.now() + idx
        };
      });
    }

    setState(prev => {
      // Collect new subject colors if any
      const nextMateriasCores = { ...prev.materiasCores };
      newPontoItems.forEach(p => {
        if (!nextMateriasCores[p.materia]) {
          nextMateriasCores[p.materia] = '#52525b';
        }
      });

      return {
        ...prev,
        editais: [newEdital, ...prev.editais],
        cronogramas: [...prev.cronogramas, newCronograma],
        pontos: [...prev.pontos, ...newPontoItems],
        materiasCores: nextMateriasCores,
        activeCronogramaId: newCroId
      };
    });
  }, []);

  // Cronograma Operations
  const handleSelectCronograma = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      activeCronogramaId: id
    }));
  }, []);

  const handleSaveCronograma = useCallback((data: {
    id?: string;
    nome: string;
    descricao?: string;
    editalId?: string;
    dataProva?: string;
    cor?: string;
  }) => {
    setState(prev => {
      if (data.id) {
        const nextList = prev.cronogramas.map(c => {
          if (c.id === data.id) {
            return {
              ...c,
              nome: data.nome,
              descricao: data.descricao,
              editalId: data.editalId,
              dataProva: data.dataProva,
              cor: data.cor
            };
          }
          return c;
        });
        return { ...prev, cronogramas: nextList };
      } else {
        const newId = `cronograma-${uid()}`;
        const newCro: Cronograma = {
          id: newId,
          nome: data.nome,
          descricao: data.descricao,
          editalId: data.editalId,
          dataProva: data.dataProva,
          cor: data.cor || '#8C1C2C',
          createdAt: Date.now()
        };
        return {
          ...prev,
          cronogramas: [...prev.cronogramas, newCro],
          activeCronogramaId: newId
        };
      }
    });
  }, []);

  const handleSaveExamDate = useCallback((newDate: string, editalIdToUpdate?: string) => {
    setState(prev => {
      // 1. Update active cronograma date
      let nextCronogramas = prev.cronogramas;
      if (prev.activeCronogramaId !== 'all') {
        nextCronogramas = prev.cronogramas.map(c => {
          if (c.id === prev.activeCronogramaId) {
            return { ...c, dataProva: newDate, editalId: editalIdToUpdate || c.editalId };
          }
          return c;
        });
      }

      // 2. Update target edital date if provided
      let nextEditais = prev.editais;
      if (editalIdToUpdate) {
        nextEditais = prev.editais.map(e => {
          if (e.id === editalIdToUpdate) {
            return { ...e, dataProva: newDate };
          }
          return e;
        });
      }

      return {
        ...prev,
        cronogramas: nextCronogramas,
        editais: nextEditais
      };
    });
  }, []);

  const handleDeleteCronograma = useCallback((id: string) => {
    setState(prev => {
      const nextCro = prev.cronogramas.filter(c => c.id !== id);
      const nextPontos = prev.pontos.filter(p => p.cronogramaId !== id);
      const nextActiveId = prev.activeCronogramaId === id ? (nextCro[0]?.id || 'all') : prev.activeCronogramaId;
      return {
        ...prev,
        cronogramas: nextCro,
        pontos: nextPontos,
        activeCronogramaId: nextActiveId
      };
    });
  }, []);

  const handleSwitchToCronograma = useCallback((cronogramaId: string) => {
    setState(prev => ({
      ...prev,
      activeCronogramaId: cronogramaId
    }));
    setActiveTab('pontos');
  }, []);

  const handleCriarCronogramaParaEdital = useCallback((edital: Edital) => {
    const newId = `cronograma-${uid()}`;
    const newCro: Cronograma = {
      id: newId,
      nome: `${edital.nome} (${edital.cargo})`,
      descricao: `Cronograma personalizado para o concurso ${edital.nome}`,
      editalId: edital.id,
      cor: '#14524A',
      createdAt: Date.now()
    };
    setState(prev => ({
      ...prev,
      cronogramas: [...prev.cronogramas, newCro],
      activeCronogramaId: newId
    }));
    setActiveTab('pontos');
  }, []);

  const handleOpenImportForEdital = useCallback((edital: Edital) => {
    setImportTargetEdital(edital);
    setIsImportModalOpen(true);
  }, []);

  const handleClearDates = useCallback((scope: 'cronograma' | 'filtrados') => {
    const activeId = state.activeCronogramaId;
    const activeName = activeCronogramaObj ? activeCronogramaObj.nome : "todos os cronogramas";

    let message = "";
    if (scope === 'cronograma') {
      message = activeId === 'all'
        ? "Tem certeza de que deseja limpar as datas de todos os tópicos de TODOS os cronogramas?"
        : `Tem certeza de que deseja limpar as datas de todos os tópicos do cronograma "${activeName}"?`;
    } else {
      message = `Tem certeza de que deseja limpar as datas dos ${filteredPontos.length} tópicos atualmente filtrados?`;
    }

    if (window.confirm(`${message} Isso removerá as datas de estudo planejadas, permitindo que você as distribua novamente se desejar.`)) {
      setState(prev => {
        const targetIds = new Set(
          scope === 'filtrados'
            ? filteredPontos.map(p => p.id)
            : prev.pontos.filter(p => activeId === 'all' || p.cronogramaId === activeId).map(p => p.id)
        );

        const nextPontos = prev.pontos.map(p => {
          if (targetIds.has(p.id)) {
            return {
              ...p,
              data: '',
              datas: undefined,
              updatedAt: Date.now()
            };
          }
          return p;
        });

        return {
          ...prev,
          pontos: nextPontos
        };
      });
    }
  }, [state.activeCronogramaId, activeCronogramaObj, filteredPontos]);

  // Reorganize Application
  const handleApplyReorganize = useCallback((reorgData: Record<string, string> | PontoEstudo[]) => {
    setState(prev => {
      const activeId = prev.activeCronogramaId;
      let nextPontos: PontoEstudo[];

      if (Array.isArray(reorgData)) {
        const reorgMap = new Map(reorgData.map(p => [p.id, p]));

        // Points belonging to other schedules
        const otherPoints = prev.pontos.filter(p => !(activeId === 'all' || p.cronogramaId === activeId));

        // Existing points of active schedule
        const currentActivePoints = activeId === 'all' 
          ? prev.pontos 
          : prev.pontos.filter(p => p.cronogramaId === activeId);

        // Update existing points, ensuring NONE are ever lost and completed points keep their dates
        const updatedActivePoints = currentActivePoints.map(p => {
          if (reorgMap.has(p.id)) {
            return reorgMap.get(p.id)!;
          }
          // If point was omitted from reorgData (e.g. was already completed), keep it with its original date!
          return {
            ...p,
            data: p.data,
            updatedAt: Date.now()
          };
        });

        // Any brand new points in reorgData that were not originally in currentActivePoints
        const existingIds = new Set(currentActivePoints.map(p => p.id));
        const brandNewPoints = reorgData.filter(p => !existingIds.has(p.id));

        const allActive = [...updatedActivePoints, ...brandNewPoints];
        // Sort active points strictly by logical ordem within each subject
        allActive.sort((a, b) => {
          if (a.materia !== b.materia) return a.materia.localeCompare(b.materia);
          const oA = typeof a.ordem === 'number' ? a.ordem : 999999;
          const oB = typeof b.ordem === 'number' ? b.ordem : 999999;
          if (oA !== oB) return oA - oB;
          return (a.createdAt || 0) - (b.createdAt || 0);
        });

        nextPontos = [...otherPoints, ...allActive];
      } else if (reorgData && typeof reorgData === 'object') {
        nextPontos = prev.pontos.map(p => {
          if ((activeId === 'all' || p.cronogramaId === activeId) && reorgData[p.id] !== undefined) {
            return {
              ...p,
              data: reorgData[p.id],
              updatedAt: Date.now()
            };
          }
          return p;
        });
      } else {
        nextPontos = prev.pontos;
      }

      return {
        ...prev,
        pontos: nextPontos
      };
    });
  }, []);

  // Subject Manager Operations
  const handleUpdateSubjectColor = useCallback((materia: string, novaCor: string) => {
    setState(prev => ({
      ...prev,
      materiasCores: {
        ...prev.materiasCores,
        [materia]: novaCor
      }
    }));
  }, []);

  const handleAddSubject = useCallback((materia: string, cor: string) => {
    setState(prev => ({
      ...prev,
      materiasCores: {
        ...prev.materiasCores,
        [materia]: cor
      }
    }));
  }, []);

  const handleDeleteSubject = useCallback((materia: string) => {
    setState(prev => {
      const nextColors = { ...prev.materiasCores };
      delete nextColors[materia];

      return {
        ...prev,
        pontos: prev.pontos.filter(p => p.materia !== materia),
        materiasCores: nextColors
      };
    });
  }, []);

  const handleRenameSubject = useCallback((antigoNome: string, novoNome: string) => {
    setState(prev => {
      const nextColors = { ...prev.materiasCores };
      if (nextColors[antigoNome] !== undefined) {
        nextColors[novoNome] = nextColors[antigoNome];
        delete nextColors[antigoNome];
      }

      const nextPoints = prev.pontos.map(p => {
        if (p.materia === antigoNome) {
          return {
            ...p,
            materia: novoNome,
            updatedAt: Date.now()
          };
        }
        return p;
      });

      const nextErros = (prev.cadernoErros || []).map(e =>
        e.materia === antigoNome ? { ...e, materia: novoNome, updatedAt: Date.now() } : e
      );

      return {
        ...prev,
        pontos: nextPoints,
        cadernoErros: nextErros,
        materiasCores: nextColors
      };
    });
  }, []);

  // Caderno de Erros Operations
  const handleOpenNewErro = useCallback((prefill?: ErroPrefillContext) => {
    setEditingErro(null);
    setErroPrefill(prefill || null);
    setIsErroModalOpen(true);
  }, []);

  const handleEditErro = useCallback((erro: ErroEstudo) => {
    setEditingErro(erro);
    setErroPrefill(null);
    setIsErroModalOpen(true);
  }, []);

  const handleSaveErro = useCallback((payload: ErroFormPayload) => {
    setState(prev => {
      const currentErros = prev.cadernoErros || [];
      const assignedCronogramaId =
        payload.cronogramaId ||
        (prev.activeCronogramaId !== 'all'
          ? prev.activeCronogramaId
          : prev.cronogramas[0]?.id || 'cronograma-principal');

      const nextColors = { ...prev.materiasCores };
      if (payload.materia && !nextColors[payload.materia]) {
        nextColors[payload.materia] =
          COLOR_PALETTE[Object.keys(nextColors).length % COLOR_PALETTE.length];
      }

      if (payload.id) {
        const nextErros = currentErros.map(e =>
          e.id === payload.id
            ? {
                ...e,
                cronogramaId: assignedCronogramaId,
                pontoId: payload.pontoId,
                materia: payload.materia,
                topico: payload.topico,
                enunciado: payload.enunciado,
                correcao: payload.correcao,
                imagemEnunciado: payload.imagemEnunciado,
                imagemCorrecao: payload.imagemCorrecao,
                banca: payload.banca,
                fonte: payload.fonte,
                prioridade: payload.prioridade,
                origem: payload.origem,
                data: payload.data,
                updatedAt: Date.now()
              }
            : e
        );
        return { ...prev, cadernoErros: nextErros, materiasCores: nextColors };
      } else {
        const novoErro: ErroEstudo = {
          id: `erro-${uid()}`,
          cronogramaId: assignedCronogramaId,
          pontoId: payload.pontoId,
          materia: payload.materia,
          topico: payload.topico,
          enunciado: payload.enunciado,
          correcao: payload.correcao,
          imagemEnunciado: payload.imagemEnunciado,
          imagemCorrecao: payload.imagemCorrecao,
          banca: payload.banca,
          fonte: payload.fonte,
          prioridade: payload.prioridade,
          origem: payload.origem,
          data: payload.data,
          superado: false,
          revisoesFeitas: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        return {
          ...prev,
          cadernoErros: [novoErro, ...currentErros],
          materiasCores: nextColors
        };
      }
    });

    setToastNotification(
      payload.id ? 'Erro atualizado no caderno.' : 'Erro registrado no Caderno de Erros.'
    );
    setTimeout(() => setToastNotification(null), 3000);
  }, []);

  const handleUpdateErro = useCallback((id: string, updated: Partial<ErroEstudo>) => {
    setState(prev => ({
      ...prev,
      cadernoErros: (prev.cadernoErros || []).map(e =>
        e.id === id ? { ...e, ...updated, updatedAt: Date.now() } : e
      )
    }));
  }, []);

  const handleDeleteErro = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      cadernoErros: (prev.cadernoErros || []).filter(e => e.id !== id)
    }));
  }, []);

  // Simulados Operations
  const handleImportSimulado = useCallback((simulado: Simulado) => {
    setState(prev => {
      const nextColors = { ...prev.materiasCores };
      let cursor = Object.keys(nextColors).length;
      simulado.questoes.forEach(q => {
        if (q.materia && !nextColors[q.materia]) {
          nextColors[q.materia] = COLOR_PALETTE[cursor % COLOR_PALETTE.length];
          cursor++;
        }
      });
      return {
        ...prev,
        simulados: [simulado, ...(prev.simulados || [])],
        materiasCores: nextColors
      };
    });
    setActiveTab('simulados');
    setToastNotification(`Simulado "${simulado.titulo}" cadastrado com ${simulado.questoes.length} questões.`);
    setTimeout(() => setToastNotification(null), 3500);
  }, []);

  const handleUpdateSimulado = useCallback((id: string, updated: Partial<Simulado>) => {
    setState(prev => ({
      ...prev,
      simulados: (prev.simulados || []).map(s =>
        s.id === id ? { ...s, ...updated, updatedAt: Date.now() } : s
      )
    }));
  }, []);

  const handleDeleteSimulado = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      simulados: (prev.simulados || []).filter(s => s.id !== id)
    }));
  }, []);

  const handleSyncSimuladoErrorsToCaderno = useCallback(
    (
      simulado: Simulado,
      questoesIds: string[],
      options: { origem: OrigemErro; prioridade: PrioridadeErro }
    ): number => {
      const idSet = new Set(questoesIds);
      const targets = simulado.questoes.filter(q => idSet.has(q.id) && !q.enviadoCadernoErros);
      if (targets.length === 0) return 0;

      const today = hojeStr();
      const now = Date.now();

      const novosErros: ErroEstudo[] = targets.map((q, idx) => {
        const gab = normalizarGabaritoParaQuestao(q.gabarito, q.alternativas);
        const altBlock =
          q.alternativas && q.alternativas.length > 0
            ? '\n\n' + q.alternativas.map(a => `${a.letra}) ${a.texto}`).join('\n')
            : '';
        const enunciadoCompleto = `${q.enunciado}${altBlock}`;

        const respInfo = q.respostaUsuario
          ? `Sua resposta: ${q.respostaUsuario} | Gabarito oficial: ${gab || 'Não informado'}`
          : `Deixada em branco | Gabarito oficial: ${gab || 'Não informado'}`;
        const correcaoCompleta = q.resolucao
          ? `${respInfo}\n\nResolução: ${q.resolucao}`
          : respInfo;

        return {
          id: `erro-${uid()}-${idx}`,
          cronogramaId:
            simulado.cronogramaId ||
            (stateRef.current.activeCronogramaId !== 'all'
              ? stateRef.current.activeCronogramaId
              : stateRef.current.cronogramas[0]?.id),
          simuladoId: simulado.id,
          materia: q.materia || 'Geral',
          topico: q.topico || `${simulado.titulo} — Q${q.numero}`,
          enunciado: enunciadoCompleto,
          correcao: correcaoCompleta,
          banca: simulado.banca,
          fonte: q.fonte || `${simulado.titulo} (Questão ${q.numero})`,
          prioridade: options.prioridade,
          origem: options.origem,
          superado: false,
          data: today,
          revisoesFeitas: 0,
          createdAt: now + idx,
          updatedAt: now + idx
        };
      });

      setState(prev => {
        const nextColors = { ...prev.materiasCores };
        let cursor = Object.keys(nextColors).length;
        novosErros.forEach(e => {
          if (e.materia && !nextColors[e.materia]) {
            nextColors[e.materia] = COLOR_PALETTE[cursor % COLOR_PALETTE.length];
            cursor++;
          }
        });

        const nextSimulados = (prev.simulados || []).map(s => {
          if (s.id !== simulado.id) return s;
          return {
            ...s,
            questoes: s.questoes.map(q =>
              idSet.has(q.id) ? { ...q, enviadoCadernoErros: true } : q
            ),
            updatedAt: now
          };
        });

        return {
          ...prev,
          cadernoErros: [...novosErros, ...(prev.cadernoErros || [])],
          simulados: nextSimulados,
          materiasCores: nextColors
        };
      });

      setToastNotification(
        `${novosErros.length} ${novosErros.length === 1 ? 'erro cadastrado' : 'erros cadastrados'} automaticamente no Caderno de Erros.`
      );
      setTimeout(() => setToastNotification(null), 3500);
      return novosErros.length;
    },
    []
  );

  // Import points to specific schedule
  const handleImportPointsToSchedule = useCallback((
    points: PontoEstudo[],
    destination: ImportScheduleDestination
  ) => {
    setState(prev => {
      let targetCronId = destination.targetCronogramaId || prev.activeCronogramaId;
      const nextCronogramas = [...prev.cronogramas];

      if (destination.type === 'new_cronograma') {
        const newId = destination.targetCronogramaId || `cronograma-${uid()}`;
        targetCronId = newId;
        const newCro: Cronograma = {
          id: newId,
          nome: destination.newCronogramaNome || 'Novo Cronograma',
          descricao: destination.newCronogramaDescricao || undefined,
          dataProva: destination.newCronogramaDataProva || undefined,
          editalId: destination.newCronogramaEditalId || undefined,
          cor: destination.newCronogramaCor || COLOR_PALETTE[nextCronogramas.length % COLOR_PALETTE.length],
          createdAt: Date.now()
        };
        nextCronogramas.push(newCro);
      }

      const newPoints: PontoEstudo[] = points.map((item, idx) => {
        const difAuto = item.dif || calcularDificuldadeAutomatica({ qAcertos: item.qAcertos, qTotal: item.qTotal });
        return {
          id: item.id || (uid() + idx),
          cronogramaId: targetCronId,
          data: item.data || '',
          ...(item.datas && item.datas.length > 1 ? { datas: item.datas } : {}),
          materia: item.materia || 'Geral',
          titulo: item.titulo || 'Tópico de Estudo',
          tipoEstudo: item.tipoEstudo || 'doutrina',
          artigosLei: item.artigosLei || '',
          jurisprudenciaRef: item.jurisprudenciaRef || '',
          notas: item.notas || '',
          lido: Boolean(item.lido),
          qFeitas: Boolean(item.qFeitas),
          qTotal: item.qTotal ?? '',
          qAcertos: item.qAcertos ?? '',
          dif: difAuto,
          ...(item.historicoQuestoes && item.historicoQuestoes.length > 0 ? { historicoQuestoes: item.historicoQuestoes } : {}),
          ...(item.revisoesEspacadas && item.revisoesEspacadas.length > 0 ? { revisoesEspacadas: item.revisoesEspacadas } : {}),
          ...(item.subTopicos && item.subTopicos.length > 0 ? { subTopicos: item.subTopicos } : {}),
          ...(typeof item.ordem === 'number' ? { ordem: item.ordem } : {}),
          showNotes: Boolean(item.notas),
          createdAt: item.createdAt || Date.now(),
          updatedAt: item.updatedAt || Date.now()
        };
      });

      let nextPontos = [...prev.pontos];
      if (destination.type === 'replace_current') {
        // Remove existing points of this schedule
        nextPontos = nextPontos.filter(p => p.cronogramaId !== targetCronId);
      }
      nextPontos.push(...newPoints);

      // Collect new subject colors (using imported colors or distinct palette colors)
      const nextColors = { ...prev.materiasCores };
      if (destination.materiasCores) {
        Object.entries(destination.materiasCores).forEach(([mat, cor]) => {
          if (mat && cor && !nextColors[mat]) {
            nextColors[mat] = cor;
          }
        });
      }
      let colorCursor = Object.keys(nextColors).length;
      newPoints.forEach(p => {
        if (!nextColors[p.materia]) {
          nextColors[p.materia] = COLOR_PALETTE[colorCursor % COLOR_PALETTE.length];
          colorCursor++;
        }
      });

      return {
        ...prev,
        cronogramas: nextCronogramas,
        pontos: nextPontos,
        materiasCores: nextColors,
        activeCronogramaId: targetCronId
      };
    });
    setActiveTab('pontos');

    setToastNotification(`${points.length} ${points.length === 1 ? 'card importado' : 'cards importados'} com sucesso!`);
    setTimeout(() => setToastNotification(null), 3500);
  }, []);

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 flex font-sans selection:bg-zinc-900 selection:text-white">
      {/* Streamlined Left Navigation Sidebar */}
      <SidebarNav
        state={state}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        editaisCount={state.editais.length}
        pontosCount={activeSchedulePoints.length}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        onOpenCronogramaManager={() => setIsCronogramaManagerOpen(true)}
        onOpenExamDateModal={() => setIsExamDateModalOpen(true)}
        onOpenReorganize={() => setIsReorganizeModalOpen(true)}
        onOpenSubjectManager={() => setIsSubjectManagerOpen(true)}
        onOpenBulkEditModal={() => {
          setBulkEditInitialSelection([]);
          setIsBulkEditModalOpen(true);
        }}
        onOpenImport={() => {
          setImportTargetEdital(null);
          setIsImportModalOpen(true);
        }}
        onOpenExport={() => setIsExportModalOpen(true)}
        onResetToInitial={handleResetToInitial}
        isTimerRunning={activeTimer.isRunning}
        timerSecondsElapsed={activeTimer.secondsElapsed}
        activeTimerMateria={activeTimer.materia}
      />

      {/* Main Column beside Sidebar */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Top Bar + Unified Today & Progress Strip */}
        <Header
          state={state}
          activeTab={activeTab}
          theme={theme}
          onThemeChange={setTheme}
          materias={materias}
          selectedMateria={selectedMateria}
          onSelectMateria={setSelectedMateria}
          onUpdatePonto={handleUpdatePonto}
          onStartFocus={handleStartFocus}
          onOpenDetail={(p) => handleOpenDetailDrawer(p, 'resumo')}
          isSaving={isSaving}
          hasUnsavedChanges={hasUnsavedChanges}
          lastSavedAt={lastSavedAt}
          autoSaveCountdown={autoSaveCountdown}
          saveError={saveError}
          onRetrySave={handleRetrySaveNow}
          onManualSave={handleManualSave}
          onDiscardChanges={handleDiscardChanges}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
        />

        {/* Main Content Area (Single clean column — full width for wide schedule/calendar views) */}
        <main className={`flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 ${
          activeTab === 'organizacao_semanal' ||
          (activeTab === 'pontos' && state.ui.view === 'calendario')
            ? 'max-w-none'
            : 'max-w-6xl mx-auto'
        }`}>
          {/* TAB 0: Painel Hoje Unificado */}
          {activeTab === 'hoje' && (
            <HojeView
              pontos={activeSchedulePoints}
              erros={activeScheduleErros}
              gradeSemanal={state.gradeSemanal || []}
              sessoesEstudo={state.sessoesEstudo || []}
              simulados={activeScheduleSimulados}
              materiasCores={state.materiasCores}
              metaDiariaMinutos={state.metaDiariaMinutos || 180}
              onUpdateMetaDiaria={handleUpdateMetaDiaria}
              onUpdatePonto={handleUpdatePonto}
              onUpdateErro={handleUpdateErro}
              onStartFocus={handleStartFocus}
              onStartQuickFocus={handleStartQuickFocus}
              onOpenDetailPonto={(p) => handleOpenDetailDrawer(p, 'resumo')}
              onNavigateTab={setActiveTab}
              onNewPonto={() => {
                setEditingPonto(null);
                setInitialDateForNewPonto(hojeStr());
                setInitialMateriaForNewPonto(undefined);
                setIsPontoModalOpen(true);
              }}
              onNewErro={() => handleOpenNewErro()}
              onOpenImportSimulado={() => setIsSimuladoImportModalOpen(true)}
            />
          )}

          {/* TAB 1: Pontos de Estudo (Cronograma) */}
          {activeTab === 'pontos' && (
            <div className="w-full">
              <FilterBar
                search={search}
                onSearchChange={setSearch}
                selectedMateria={selectedMateria}
                onMateriaChange={setSelectedMateria}
                materias={materias}
                materiasCores={state.materiasCores}
                materiasCounts={materiasCounts}
                cronogramas={state.cronogramas}
                activeCronogramaId={state.activeCronogramaId}
                onCronogramaChange={handleSelectCronograma}
                onOpenCronogramaManager={() => setIsCronogramaManagerOpen(true)}
                tipoEstudoFilter={tipoEstudoFilter}
                onTipoEstudoFilterChange={setTipoEstudoFilter}
                tipoEstudoCounts={tipoEstudoCounts}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                diffFilter={diffFilter}
                onDiffFilterChange={setDiffFilter}
                viewMode={state.ui.view}
                onViewModeChange={(v) => setState(prev => ({ ...prev, ui: { ...prev.ui, view: v } }))}
                onNovoPonto={() => {
                  setEditingPonto(null);
                  setInitialDateForNewPonto(undefined);
                  setInitialMateriaForNewPonto(selectedMateria !== 'todas' ? selectedMateria : undefined);
                  setIsPontoModalOpen(true);
                }}
                totalFiltrados={filteredPontos.length}
                totalGeral={activeSchedulePoints.length}
                onClearDates={handleClearDates}
                onOpenReorganize={() => setIsReorganizeModalOpen(true)}
                onOpenSubjectManager={() => setIsSubjectManagerOpen(true)}
                onOpenBulkEditModal={() => {
                  setBulkEditInitialSelection([]);
                  setIsBulkEditModalOpen(true);
                }}
                onOpenImport={() => {
                  setImportTargetEdital(null);
                  setIsImportModalOpen(true);
                }}
                onOpenExport={() => setIsExportModalOpen(true)}
              />

              {/* View 1: Semanal */}
              {state.ui.view === 'semanal' && (
                <WeeklyListView
                  pontos={filteredPontos}
                  allPontos={activeSchedulePoints}
                  materiasCores={state.materiasCores}
                  onUpdatePonto={handleUpdatePonto}
                  onDeletePonto={handleDeletePonto}
                  onEditPonto={(p) => {
                    setEditingPonto(p);
                    setIsPontoModalOpen(true);
                  }}
                  onOpenDetail={handleOpenDetailDrawer}
                  onDuplicatePonto={handleDuplicatePonto}
                  onSplitPonto={(p) => {
                    setSplittingPonto(p);
                    setIsSplitModalOpen(true);
                  }}
                  onNovoPonto={() => {
                    setEditingPonto(null);
                    setIsPontoModalOpen(true);
                  }}
                  onStartFocus={handleStartFocus}
                />
              )}

              {/* View 2: Calendário */}
              {state.ui.view === 'calendario' && (
                <CalendarView
                  pontos={filteredPontos}
                  allPontos={activeSchedulePoints}
                  materiasCores={state.materiasCores}
                  onSelectPonto={(p) => handleOpenDetailDrawer(p, 'resumo')}
                  onMovePontoDate={handleMovePontoDate}
                  onNovoPontoNaData={(dateStr) => {
                    setEditingPonto(null);
                    setInitialDateForNewPonto(dateStr);
                    setIsPontoModalOpen(true);
                  }}
                  onUpdatePonto={handleUpdatePonto}
                  onBatchUpdatePontos={handleBatchUpdatePontos}
                  onOpenBulkEditModal={(ids) => {
                    setBulkEditInitialSelection(ids || []);
                    setIsBulkEditModalOpen(true);
                  }}
                  cronogramas={state.cronogramas}
                  editais={state.editais}
                  activeCronogramaId={state.activeCronogramaId}
                  onOpenExamDateModal={() => setIsExamDateModalOpen(true)}
                  onStartFocus={handleStartFocus}
                  isWideMode={isSidebarCollapsed}
                  onToggleWideMode={() => setIsSidebarCollapsed(prev => !prev)}
                />
              )}

              {/* View 3: Agrupado por Matéria */}
              {state.ui.view === 'materias' && (
                <SubjectGroupView
                  pontos={filteredPontos}
                  materiasCores={state.materiasCores}
                  onUpdatePonto={handleUpdatePonto}
                  onDeletePonto={handleDeletePonto}
                  onEditPonto={(p) => {
                    setEditingPonto(p);
                    setIsPontoModalOpen(true);
                  }}
                  onOpenDetail={handleOpenDetailDrawer}
                  onDuplicatePonto={handleDuplicatePonto}
                  onSplitPonto={(p) => {
                    setSplittingPonto(p);
                    setIsSplitModalOpen(true);
                  }}
                  onNovoPontoNaMateria={(mat) => {
                    setEditingPonto(null);
                    setInitialMateriaForNewPonto(mat);
                    setIsPontoModalOpen(true);
                  }}
                  onMovePonto={handleMovePonto}
                  onStartFocus={handleStartFocus}
                  materiaOrder={state.materiaOrder}
                  onUpdateMateriaOrder={(newOrder) => setState(prev => ({ ...prev, materiaOrder: newOrder }))}
                  onReorderPontos={handleReorderPontos}
                />
              )}
            </div>
          )}

          {/* TAB 2: Organização Semanal (Hour-by-hour planner) */}
          {activeTab === 'organizacao_semanal' && (
            <WeeklyScheduleView
              gradeSemanal={state.gradeSemanal || []}
              grade={state.gradeSemanal || []}
              materias={materias}
              materiasCores={state.materiasCores}
              onUpdateGrade={handleUpdateGrade}
              pontos={activeSchedulePoints}
              onUpdatePonto={handleUpdatePonto}
              onStartFocus={handleStartFocus}
              onSelectPonto={(p) => {
                setDetailPonto(p);
                setIsDetailModalOpen(true);
              }}
            />
          )}

          {/* TAB 3: Modo Foco & Estudo Líquido */}
          {activeTab === 'foco' && (
            <FocusTimerView
              materias={materias}
              materiasCores={state.materiasCores}
              pontos={activeSchedulePoints}
              sessoesEstudo={state.sessoesEstudo || []}
              onSaveSessao={handleSaveSessao}
              onDeleteSessao={handleDeleteSessao}
              onUpdateSessao={handleUpdateSessao}
              activeTimer={activeTimer}
              onStartTimer={(cfg) => setActiveTimer({ ...cfg, isRunning: true, secondsElapsed: 0 })}
              onPauseTimer={() => setActiveTimer(prev => ({ ...prev, isRunning: false }))}
              onResumeTimer={() => setActiveTimer(prev => ({ ...prev, isRunning: true }))}
              onResetTimer={() => setActiveTimer(prev => ({ ...prev, isRunning: false, secondsElapsed: 0 }))}
            />
          )}

          {/* TAB: Revisões (Radar de Revisão Ativa) */}
          {activeTab === 'revisao' && (
            <RevisaoView
              pontos={activeSchedulePoints}
              materiasCores={state.materiasCores}
              onSelectPonto={(p) => {
                setDetailPonto(p);
                setIsDetailModalOpen(true);
              }}
              onDuplicatePonto={handleDuplicatePonto}
              onUpdatePonto={handleUpdatePonto}
            />
          )}

          {/* TAB: Caderno de Erros */}
          {activeTab === 'caderno_erros' && (
            <CadernoErrosView
              erros={activeScheduleErros}
              pontos={activeSchedulePoints}
              materias={materias}
              materiasCores={state.materiasCores}
              onNewErro={handleOpenNewErro}
              onEditErro={handleEditErro}
              onUpdateErro={handleUpdateErro}
              onDeleteErro={handleDeleteErro}
              onUpdatePonto={handleUpdatePonto}
              onOpenPonto={(p) => handleOpenDetailDrawer(p, 'resumo')}
            />
          )}

          {/* TAB: Simulados Completos */}
          {activeTab === 'simulados' && (
            <SimuladosView
              simulados={activeScheduleSimulados}
              materiasCores={state.materiasCores}
              onOpenImportModal={() => setIsSimuladoImportModalOpen(true)}
              onUpdateSimulado={handleUpdateSimulado}
              onDeleteSimulado={handleDeleteSimulado}
              onSyncErrorsToCaderno={handleSyncSimuladoErrorsToCaderno}
              onNavigateToCadernoErros={() => setActiveTab('caderno_erros')}
            />
          )}

          {/* TAB 4: Editais & Concursos */}
          {activeTab === 'editais' && (
            <EditaisView
              editais={state.editais}
              cronogramas={state.cronogramas}
              pontos={state.pontos}
              onUpdateEdital={handleUpdateEdital}
              onDeleteEdital={handleDeleteEdital}
              onEditEdital={(e) => {
                setEditingEdital(e);
                setIsEditalModalOpen(true);
              }}
              onNovoEdital={() => {
                setEditingEdital(null);
                setIsEditalModalOpen(true);
              }}
              onSwitchToCronograma={handleSwitchToCronograma}
              onCriarCronogramaParaEdital={handleCriarCronogramaParaEdital}
              onOpenImportForEdital={handleOpenImportForEdital}
              onOpenSmartImport={handleLaunchSmartStructurer}
              onOpenEditalImportModal={(targetEdital) => {
                setEditalImportTarget(targetEdital || null);
                setIsEditalImportModalOpen(true);
              }}
            />
          )}

          {/* TAB 5: Desempenho & Estatísticas (including liquid hours) */}
          {activeTab === 'desempenho' && (
            <PerformanceView
              pontos={activeSchedulePoints}
              allPontos={state.pontos}
              materiasCores={state.materiasCores}
              sessoesEstudo={state.sessoesEstudo || []}
              cronogramas={state.cronogramas}
              activeCronogramaId={state.activeCronogramaId}
              onSelectPonto={(p) => {
                setDetailPonto(p);
                setIsDetailModalOpen(true);
              }}
              onTabChange={setActiveTab}
            />
          )}
        </main>

        {/* Minimal Desktop Footer */}
        <footer className="hidden md:block mt-auto border-t border-zinc-200/70 py-3.5 px-6 text-xs text-zinc-400">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
            <span>Estante de Estudos</span>
            <span>Doutrina · Lei Seca · Jurisprudência</span>
          </div>
        </footer>
      </div>

      {/* Mobile Thumb-Friendly Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenMenu={() => setIsMobileSidebarOpen(true)}
        isTimerRunning={activeTimer.isRunning}
        revisionCount={mobileRevisionCount}
      />

      {/* Modals */}
      <EditalImportModal
        isOpen={isEditalImportModalOpen}
        onClose={() => {
          setIsEditalImportModalOpen(false);
          setEditalImportTarget(null);
        }}
        targetEdital={editalImportTarget}
        onProceedToStructurer={handleLaunchSmartStructurer}
      />

      <EditalSmartImportModal
        isOpen={isSmartImportOpen}
        onClose={() => {
          setIsSmartImportOpen(false);
          setSmartImportHierarchy(null);
          setSmartImportTargetEditalId(null);
        }}
        hierarchy={smartImportHierarchy}
        existingEditalId={smartImportTargetEditalId}
        onConfirmImport={handleConfirmSmartImport}
      />

      <PontoModal
        isOpen={isPontoModalOpen}
        onClose={() => {
          setIsPontoModalOpen(false);
          setEditingPonto(null);
          setInitialDateForNewPonto(undefined);
          setInitialMateriaForNewPonto(undefined);
        }}
        ponto={editingPonto}
        materias={materias}
        materiasCores={state.materiasCores}
        cronogramas={state.cronogramas}
        activeCronogramaId={state.activeCronogramaId}
        onSave={handleSavePonto}
        initialDate={initialDateForNewPonto}
        initialMateria={initialMateriaForNewPonto}
      />

      <CronogramaManagerModal
        isOpen={isCronogramaManagerOpen}
        onClose={() => setIsCronogramaManagerOpen(false)}
        cronogramas={state.cronogramas}
        activeCronogramaId={state.activeCronogramaId}
        pontos={state.pontos}
        editais={state.editais}
        onSelectCronograma={handleSelectCronograma}
        onSaveCronograma={handleSaveCronograma}
        onDeleteCronograma={handleDeleteCronograma}
        onNovoEdital={() => {
          setEditingEdital(null);
          setIsEditalModalOpen(true);
        }}
        onEditEdital={(e) => {
          setEditingEdital(e);
          setIsEditalModalOpen(true);
        }}
        onDeleteEdital={handleDeleteEdital}
      />

      <ExamDateModal
        isOpen={isExamDateModalOpen}
        onClose={() => setIsExamDateModalOpen(false)}
        activeCronograma={activeCronogramaObj}
        editais={state.editais}
        currentDateStr={activeCronogramaObj?.dataProva || ''}
        onSaveDate={handleSaveExamDate}
      />

      <EditalModal
        isOpen={isEditalModalOpen}
        onClose={() => {
          setIsEditalModalOpen(false);
          setEditingEdital(null);
        }}
        edital={editingEdital}
        onSave={handleSaveEdital}
        onOpenSmartStructurer={handleLaunchSmartStructurer}
      />

      <DetailPontoModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setDetailPonto(null);
        }}
        ponto={detailPonto ? (state.pontos.find(p => p.id === detailPonto.id) || detailPonto) : null}
        materiaCor={detailPonto ? (state.materiasCores[detailPonto.materia] || '#18181B') : '#18181B'}
        initialTab={detailInitialTab}
        onUpdatePonto={handleUpdatePonto}
        onDeletePonto={handleDeletePonto}
        onEditPonto={(p) => {
          setEditingPonto(p);
          setIsPontoModalOpen(true);
        }}
        onDuplicatePonto={handleDuplicatePonto}
        onSplitPonto={(p) => {
          setSplittingPonto(p);
          setIsSplitModalOpen(true);
        }}
        onStartFocus={handleStartFocus}
        onRegisterErrorForPonto={(p) =>
          handleOpenNewErro({
            materia: p.materia,
            topico: p.titulo,
            pontoId: p.id,
            cronogramaId: p.cronogramaId
          })
        }
      />

      <ErroModal
        isOpen={isErroModalOpen}
        onClose={() => {
          setIsErroModalOpen(false);
          setEditingErro(null);
          setErroPrefill(null);
        }}
        erro={editingErro}
        prefill={erroPrefill}
        materias={materias}
        pontos={activeSchedulePoints}
        onSave={handleSaveErro}
      />

      <SplitPontoModal
        isOpen={isSplitModalOpen}
        onClose={() => {
          setIsSplitModalOpen(false);
          setSplittingPonto(null);
        }}
        ponto={splittingPonto}
        onConfirmSplit={handleConfirmSplit}
      />

      <FocusDurationModal
        isOpen={isFocusDurationModalOpen}
        onClose={() => {
          setIsFocusDurationModalOpen(false);
          setFocusTargetPonto(null);
        }}
        ponto={focusTargetPonto}
        materiaCor={focusTargetPonto ? (state.materiasCores[focusTargetPonto.materia] || '#d97706') : '#d97706'}
        onConfirm={handleConfirmStartFocus}
      />

      <ReorganizeModal
        isOpen={isReorganizeModalOpen}
        onClose={() => setIsReorganizeModalOpen(false)}
        pontos={activeSchedulePoints}
        activeCronograma={activeCronogramaObj}
        materiasCores={state.materiasCores}
        onApplyReorganize={handleApplyReorganize}
        globalMateriaOrder={state.materiaOrder}
        onUpdateMateriaOrder={(newOrder) => setState(prev => ({ ...prev, materiaOrder: newOrder }))}
        onBatchUpdatePontos={handleBatchUpdatePontos}
      />

      <SubjectManagerModal
        isOpen={isSubjectManagerOpen}
        onClose={() => setIsSubjectManagerOpen(false)}
        materias={materias}
        materiasCores={state.materiasCores}
        materiasCounts={globalMateriasCounts}
        onUpdateCor={handleUpdateSubjectColor}
        onAddMateria={handleAddSubject}
        onDeleteMateria={handleDeleteSubject}
        onRenameMateria={handleRenameSubject}
      />

      <ImportBackupModal
        isOpen={isImportModalOpen}
        onClose={() => {
          setIsImportModalOpen(false);
          setImportTargetEdital(null);
        }}
        cronogramas={state.cronogramas}
        activeCronogramaId={state.activeCronogramaId}
        editais={state.editais}
        targetEdital={importTargetEdital}
        onImportFullBackup={(newState) => {
          setState(newState);
          setToastNotification('Backup completo restaurado com sucesso!');
          setTimeout(() => setToastNotification(null), 3500);
        }}
        onImportPointsToSchedule={handleImportPointsToSchedule}
      />

      <ExportScheduleModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        state={state}
        filteredPontos={filteredPontos}
        hasActiveFilters={
          Boolean(search.trim()) ||
          selectedMateria !== 'todas' ||
          tipoEstudoFilter !== 'todos' ||
          statusFilter !== 'todos' ||
          diffFilter !== 'todas'
        }
      />

      {/* Bulk Edit Modal for Types */}
      <BulkEditModal
        isOpen={isBulkEditModalOpen}
        onClose={() => {
          setIsBulkEditModalOpen(false);
          setBulkEditInitialSelection([]);
        }}
        pontos={filteredPontos}
        allPontos={activeSchedulePoints}
        materias={materias}
        materiasCores={state.materiasCores}
        onApplyBatch={handleBatchUpdatePontos}
        initialSelectedIds={bulkEditInitialSelection}
      />

      {/* Simulado Import Modal (JSON / Markdown) */}
      <SimuladoImportModal
        isOpen={isSimuladoImportModalOpen}
        onClose={() => setIsSimuladoImportModalOpen(false)}
        activeCronogramaId={state.activeCronogramaId}
        onImportSimulado={handleImportSimulado}
      />

      {/* Floating Focus Timer Mini-Player (visible across all non-foco tabs when timer is active/paused) */}
      {activeTab !== 'foco' && (
        <FloatingTimerWidget
          activeTimer={activeTimer}
          materiaCor={state.materiasCores[activeTimer.materia] || '#18181b'}
          onPause={() => setActiveTimer(prev => ({ ...prev, isRunning: false }))}
          onResume={() => setActiveTimer(prev => ({ ...prev, isRunning: true }))}
          onFinishAndSave={handleFinishFloatingTimer}
          onReset={() => setActiveTimer(prev => ({ ...prev, isRunning: false, secondsElapsed: 0 }))}
          onOpenFocusTab={() => setActiveTab('foco')}
        />
      )}

      {/* Conflito entre este aparelho e a nuvem */}
      {syncConflict && (
        <SyncConflictModal
          origem={syncConflict.origem}
          localState={state}
          cloudState={syncConflict.cloudState}
          cloudVersion={syncConflict.cloudVersion}
          onKeepLocal={handleKeepLocalVersion}
          onUseCloud={handleUseCloudVersion}
          onDownloadLocalCopy={() => exportBackup(stateRef.current)}
        />
      )}

      {/* Global Toast Notification */}
      {toastNotification && (
        <div className="fixed top-6 right-6 z-50 bg-zinc-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl border border-zinc-700 flex items-center gap-2.5 animate-in fade-in slide-in-from-top-3 duration-200">
          <span>{toastNotification}</span>
        </div>
      )}
    </div>
  );
}

function MainAppContent() {
  const { user, loading, isGuest } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] flex flex-col items-center justify-center text-zinc-900 font-sans">
        <div className="w-8 h-8 border-2 border-zinc-300 border-t-zinc-900 rounded-full animate-spin mb-3" />
        <p className="text-zinc-500 text-sm font-medium">Carregando seu cronograma...</p>
      </div>
    );
  }

  if (!user && !isGuest) {
    return <AuthPage />;
  }

  // key: ao trocar de conta, o painel reabre do zero com o rascunho e a nuvem dessa conta
  return (
    <React.Fragment key={user?.id ?? 'convidado'}>
      <CronogramaDashboard userId={user?.id} />
    </React.Fragment>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}

