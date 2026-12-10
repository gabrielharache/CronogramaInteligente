import { TipoEstudo } from '../types';

export type TimerMode = 'cronometro' | 'pomodoro' | 'pausa';

export interface ActiveTimerState {
  isRunning: boolean;
  mode: TimerMode;
  /** Tempo líquido mostrado e salvo na sessão (em segundos) */
  secondsElapsed: number;
  targetSeconds: number;
  materia: string;
  assunto: string;
  pontoId?: string;
  cronogramaId?: string;
  marcarComoLido: boolean;
  notas: string;
  tipoEstudo?: TipoEstudo;
  /** Quando o trecho atual começou a correr (ms); null quando pausado */
  runStartedAt: number | null;
  /** Segundos acumulados antes do trecho atual */
  elapsedBeforeRun: number;
  /** Quando o Pomodoro chegou ao fim (ms); null enquanto não terminou */
  completedAt: number | null;
}

export type TimerStartConfig = Pick<
  ActiveTimerState,
  'mode' | 'targetSeconds' | 'materia' | 'assunto' | 'pontoId' | 'cronogramaId' | 'marcarComoLido' | 'notas' | 'tipoEstudo'
>;

/** Pomodoro e pausa param no tempo marcado; o cronômetro conta sem limite */
export function hasCountdownTarget(timer: Pick<ActiveTimerState, 'mode' | 'targetSeconds'>): boolean {
  return timer.mode !== 'cronometro' && timer.targetSeconds > 0;
}

export function createIdleTimer(): ActiveTimerState {
  return {
    isRunning: false,
    mode: 'pomodoro',
    secondsElapsed: 0,
    targetSeconds: 50 * 60,
    materia: '',
    assunto: '',
    marcarComoLido: true,
    notas: '',
    runStartedAt: null,
    elapsedBeforeRun: 0,
    completedAt: null
  };
}

export function createRunningTimer(config: TimerStartConfig, now: number): ActiveTimerState {
  return {
    ...config,
    isRunning: true,
    secondsElapsed: 0,
    runStartedAt: now,
    elapsedBeforeRun: 0,
    completedAt: null
  };
}

/** Tempo decorrido pelo relógio, limitado ao alvo no Pomodoro */
export function computeElapsedSeconds(timer: ActiveTimerState, now: number): number {
  let elapsed = timer.secondsElapsed;
  if (timer.isRunning && timer.runStartedAt !== null) {
    elapsed = timer.elapsedBeforeRun + Math.max(0, Math.floor((now - timer.runStartedAt) / 1000));
  }
  if (hasCountdownTarget(timer)) {
    elapsed = Math.min(elapsed, timer.targetSeconds);
  }
  return elapsed;
}

/** Atualiza o tempo e encerra o Pomodoro ao chegar no alvo */
export function advanceTimer(timer: ActiveTimerState, now: number): ActiveTimerState {
  if (!timer.isRunning) return timer;
  const elapsed = computeElapsedSeconds(timer, now);
  if (hasCountdownTarget(timer) && elapsed >= timer.targetSeconds) {
    const finishedAt = timer.runStartedAt !== null
      ? timer.runStartedAt + (timer.targetSeconds - timer.elapsedBeforeRun) * 1000
      : now;
    return {
      ...timer,
      isRunning: false,
      secondsElapsed: timer.targetSeconds,
      runStartedAt: null,
      elapsedBeforeRun: timer.targetSeconds,
      completedAt: Math.min(finishedAt, now)
    };
  }
  if (elapsed === timer.secondsElapsed) return timer;
  return { ...timer, secondsElapsed: elapsed };
}

export function pauseActiveTimer(timer: ActiveTimerState, now: number): ActiveTimerState {
  if (!timer.isRunning) return timer;
  const advanced = advanceTimer(timer, now);
  if (!advanced.isRunning) return advanced;
  return {
    ...advanced,
    isRunning: false,
    runStartedAt: null,
    elapsedBeforeRun: advanced.secondsElapsed
  };
}

export function resumeActiveTimer(timer: ActiveTimerState, now: number): ActiveTimerState {
  if (timer.isRunning) return timer;
  // Pomodoro já concluído: não volta a correr; o próximo passo é salvar ou zerar
  if (hasCountdownTarget(timer) && timer.secondsElapsed >= timer.targetSeconds) return timer;
  return {
    ...timer,
    isRunning: true,
    runStartedAt: now,
    elapsedBeforeRun: timer.secondsElapsed
  };
}

export function resetActiveTimer(timer: ActiveTimerState): ActiveTimerState {
  return {
    ...timer,
    isRunning: false,
    secondsElapsed: 0,
    runStartedAt: null,
    elapsedBeforeRun: 0,
    completedAt: null
  };
}

// Preferência de som do alerta, lembrada entre aberturas do app
const SOUND_PREF_KEY = 'estante_estudos_timer_sound';

export function loadTimerSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveTimerSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // sem espaço ou bloqueado: a preferência vale só nesta abertura
  }
}

/** Toca um sinal curto com a Web Audio API, se o som estiver ativado */
export function playTimerChime(): void {
  if (!loadTimerSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const audioCtx = new AudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3); // A5
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.2);
    osc.onended = () => {
      audioCtx.close().catch(() => {});
    };
  } catch {
    // navegador sem suporte a áudio
  }
}
