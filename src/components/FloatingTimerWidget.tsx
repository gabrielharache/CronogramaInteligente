import React, { useState } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Clock
} from 'lucide-react';
import { TipoEstudo } from '../types';

export interface ActiveTimerState {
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
}

interface FloatingTimerWidgetProps {
  activeTimer: ActiveTimerState;
  materiaCor?: string;
  onPause: () => void;
  onResume: () => void;
  onFinishAndSave: () => void;
  onReset: () => void;
  onOpenFocusTab: () => void;
}

export const FloatingTimerWidget: React.FC<FloatingTimerWidgetProps> = ({
  activeTimer,
  materiaCor = '#18181b',
  onPause,
  onResume,
  onFinishAndSave,
  onReset,
  onOpenFocusTab
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isVisible = activeTimer.isRunning || activeTimer.secondsElapsed > 0;
  if (!isVisible) return null;

  // Pomodoro que chegou ao fim: não há o que retomar, só salvar ou descartar
  const isCountdownDone =
    !activeTimer.isRunning &&
    activeTimer.mode !== 'cronometro' &&
    activeTimer.targetSeconds > 0 &&
    activeTimer.secondsElapsed >= activeTimer.targetSeconds;

  const displaySeconds =
    activeTimer.mode === 'cronometro'
      ? activeTimer.secondsElapsed
      : Math.max(0, activeTimer.targetSeconds - activeTimer.secondsElapsed);

  const formatClock = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const progressPct =
    activeTimer.mode !== 'cronometro' && activeTimer.targetSeconds > 0
      ? Math.min(100, Math.round((activeTimer.secondsElapsed / activeTimer.targetSeconds) * 100))
      : 0;

  if (isMinimized) {
    return (
      <div
        role="region"
        aria-label="Mini-player do temporizador de foco"
        className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-40 bg-white border border-zinc-200 rounded-xl shadow-lg px-3 py-2 flex items-center gap-2.5 select-none"
      >
        <button
          type="button"
          onClick={activeTimer.isRunning ? onPause : onResume}
          disabled={isCountdownDone}
          className="w-8 h-8 rounded-lg bg-zinc-900 text-white hover:bg-black disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title={isCountdownDone ? 'Pomodoro concluído' : activeTimer.isRunning ? 'Pausar foco' : 'Retomar foco'}
          aria-label={isCountdownDone ? 'Pomodoro concluído' : activeTimer.isRunning ? 'Pausar foco' : 'Retomar foco'}
        >
          {activeTimer.isRunning ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Play className="w-3.5 h-3.5 ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenFocusTab}
          className="text-left cursor-pointer"
          title="Abrir Modo Foco"
        >
          <div className="font-mono text-sm font-bold text-zinc-900 tabular-nums leading-none">
            {formatClock(displaySeconds)}
          </div>
          <div className="text-[11px] text-zinc-500 truncate max-w-[110px] mt-0.5">
            {activeTimer.materia || 'Estudo focado'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          title="Expandir mini-player"
          aria-label="Expandir mini-player"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Mini-player do temporizador de foco"
      className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-40 w-[308px] max-w-[calc(100vw-2rem)] bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden select-none"
    >
      {/* Top progress bar for Pomodoro countdown */}
      {activeTimer.mode !== 'cronometro' && (
        <div className="w-full h-1 bg-zinc-100">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${progressPct}%`, backgroundColor: materiaCor }}
          />
        </div>
      )}

      <div className="p-3.5 space-y-3">
        {/* Top row: Subject metadata + Minimize & Expand to Foco */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <Clock className="w-3 h-3 shrink-0" style={{ color: materiaCor }} />
              <span className="font-semibold text-zinc-700 truncate">
                {activeTimer.materia || 'Sessão livre'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">
                {activeTimer.isRunning ? 'Em foco' : 'Pausado'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenFocusTab}
              className="mt-0.5 text-left text-xs font-medium text-zinc-900 hover:underline truncate block w-full cursor-pointer"
              title={activeTimer.assunto || 'Ir para Modo Foco'}
            >
              {activeTimer.assunto || 'Abrir Modo Foco'}
            </button>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onOpenFocusTab}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Abrir aba Modo Foco"
              aria-label="Abrir aba Modo Foco"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
              title="Minimizar mini-player"
              aria-label="Minimizar mini-player"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom row: Live clock + Controls */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
          <div>
            <div className="font-mono text-xl font-bold text-zinc-900 tabular-nums leading-none">
              {formatClock(displaySeconds)}
            </div>
            <div className="text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
              {activeTimer.mode === 'cronometro'
                ? 'Cronômetro'
                : `${Math.floor(activeTimer.secondsElapsed / 60)}m líquidos`}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isCountdownDone && (
              <button
                type="button"
                onClick={activeTimer.isRunning ? onPause : onResume}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white hover:bg-black transition-colors cursor-pointer whitespace-nowrap"
              >
                {activeTimer.isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Retomar</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onFinishAndSave}
              disabled={activeTimer.secondsElapsed < 10}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              title="Encerrar e registrar tempo líquido estudado"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Salvar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (confirmDiscard) {
                  onReset();
                  setConfirmDiscard(false);
                } else {
                  setConfirmDiscard(true);
                  setTimeout(() => setConfirmDiscard(false), 3500);
                }
              }}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                confirmDiscard
                  ? 'bg-rose-600 text-white'
                  : 'text-zinc-400 hover:text-rose-600 hover:bg-zinc-100'
              }`}
              title={confirmDiscard ? 'Clique novamente para descartar sessão' : 'Descartar sessão'}
              aria-label="Descartar sessão"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
