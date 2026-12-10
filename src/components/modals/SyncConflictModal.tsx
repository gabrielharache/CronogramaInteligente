import React from 'react';
import { AppState } from '../../types';
import { CloudAlert, Download, Laptop, Cloud } from 'lucide-react';

export type SyncConflictOrigem = 'abertura' | 'salvamento';

interface SyncConflictModalProps {
  origem: SyncConflictOrigem;
  localState: AppState;
  cloudState: AppState;
  cloudVersion: string;
  onKeepLocal: () => void;
  onUseCloud: () => void;
  onDownloadLocalCopy: () => void;
}

function resumo(state: AppState): string {
  const pontos = state.pontos?.length || 0;
  const lidos = state.pontos?.filter(p => p.lido).length || 0;
  const sessoes = state.sessoesEstudo?.length || 0;
  const erros = state.cadernoErros?.length || 0;
  return `${pontos} pontos (${lidos} lidos), ${sessoes} sessões de estudo, ${erros} erros anotados`;
}

function formatarVersao(version: string): string {
  const d = new Date(version);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// Aparece quando este aparelho e a nuvem mudaram ao mesmo tempo.
// Não fecha sem uma escolha, para que nenhuma das versões seja perdida sem querer.
export const SyncConflictModal: React.FC<SyncConflictModalProps> = ({
  origem,
  localState,
  cloudState,
  cloudVersion,
  onKeepLocal,
  onUseCloud,
  onDownloadLocalCopy
}) => {
  const quandoNuvem = formatarVersao(cloudVersion);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sync-conflict-title"
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8"
      >
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/70">
          <span className="p-1 rounded-md bg-amber-100 text-amber-800">
            <CloudAlert className="w-3.5 h-3.5" />
          </span>
          <h2 id="sync-conflict-title" className="font-sans font-semibold text-base text-zinc-900">
            Seu cronograma mudou em outro lugar
          </h2>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-zinc-700">
            {origem === 'abertura'
              ? 'Este aparelho tem edições que ainda não foram para a nuvem, e a versão da nuvem também mudou depois disso, provavelmente em outro aparelho.'
              : 'Enquanto você editava aqui, o cronograma foi salvo em outro aparelho. Para não apagar nada sem querer, escolha qual versão manter.'}
          </p>

          <div className="space-y-2">
            <div className="flex items-start gap-2 p-3 rounded-lg border border-zinc-200 bg-zinc-50">
              <Laptop className="w-4 h-4 mt-0.5 text-zinc-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-zinc-900">Neste aparelho</p>
                <p className="text-[11px] text-zinc-600">{resumo(localState)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-lg border border-zinc-200 bg-zinc-50">
              <Cloud className="w-4 h-4 mt-0.5 text-zinc-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-zinc-900">
                  Na nuvem{quandoNuvem ? ` (salva em ${quandoNuvem})` : ''}
                </p>
                <p className="text-[11px] text-zinc-600">{resumo(cloudState)}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onKeepLocal}
              className="w-full px-3 py-2 text-sm font-semibold text-white bg-zinc-900 hover:bg-black rounded-lg transition-colors cursor-pointer"
            >
              Manter a versão deste aparelho
            </button>
            <button
              type="button"
              onClick={onUseCloud}
              className="w-full px-3 py-2 text-sm font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
            >
              Usar a versão da nuvem
            </button>
          </div>

          <p className="text-[11px] text-zinc-500">
            A versão que você não escolher será substituída. Se quiser guardar as edições deste aparelho por
            garantia,{' '}
            <button
              type="button"
              onClick={onDownloadLocalCopy}
              className="inline-flex items-center gap-1 font-semibold text-zinc-800 underline hover:text-black cursor-pointer"
            >
              <Download className="w-3 h-3" />
              baixe uma cópia
            </button>{' '}
            antes de escolher.
          </p>
        </div>
      </div>
    </div>
  );
};
