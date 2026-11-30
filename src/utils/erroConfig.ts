import { OrigemErro, PrioridadeErro } from '../types';

export interface PrioridadeConfig {
  id: PrioridadeErro;
  label: string;
  textClass: string;
  dotColor: string;
}

export const PRIORIDADE_ERRO_CONFIG: Record<PrioridadeErro, PrioridadeConfig> = {
  alta: {
    id: 'alta',
    label: 'Alta',
    textClass: 'text-rose-700',
    dotColor: '#dc2626'
  },
  media: {
    id: 'media',
    label: 'Média',
    textClass: 'text-amber-700',
    dotColor: '#d97706'
  },
  baixa: {
    id: 'baixa',
    label: 'Baixa',
    textClass: 'text-emerald-700',
    dotColor: '#15803d'
  }
};

export interface OrigemErroConfig {
  id: OrigemErro;
  label: string;
  shortLabel: string;
  color: string;
  tip: string;
}

export const ORIGEM_ERRO_CONFIG: Record<OrigemErro, OrigemErroConfig> = {
  desconhecimento: {
    id: 'desconhecimento',
    label: 'Desconhecimento',
    shortLabel: 'Desconhecimento',
    color: '#7c3aed',
    tip: 'Volte à teoria base ou à lei seca deste ponto antes de resolver novas baterias.'
  },
  confusao_conceitos: {
    id: 'confusao_conceitos',
    label: 'Confusão entre conceitos',
    shortLabel: 'Confusão conceitual',
    color: '#2563eb',
    tip: 'Monte quadros comparativos curtos destacando a diferença exata entre os institutos.'
  },
  esquecimento: {
    id: 'esquecimento',
    label: 'Esquecimento',
    shortLabel: 'Esquecimento',
    color: '#d97706',
    tip: 'Reforce a revisão espaçada (24h/7d/30d) e pratique evocação ativa antes de abrir o gabarito.'
  },
  interpretacao: {
    id: 'interpretacao',
    label: 'Erro de interpretação',
    shortLabel: 'Interpretação',
    color: '#db2777',
    tip: 'Sublinhe palavras restritivas no comando (exceto, incorreta, sempre, somente) antes de responder.'
  },
  falta_atencao: {
    id: 'falta_atencao',
    label: 'Falta de atenção',
    shortLabel: 'Falta de atenção',
    color: '#0d9488',
    tip: 'Reduza o ritmo na leitura final das alternativas e faça conferência rápida do comando.'
  },
  nao_classificado: {
    id: 'nao_classificado',
    label: 'Não classificado',
    shortLabel: 'Sem classificação',
    color: '#71717a',
    tip: 'Classifique a causa dos erros para identificar padrões reais no seu diagnóstico.'
  }
};

export const ORIGEM_ERRO_ORDER: OrigemErro[] = [
  'desconhecimento',
  'confusao_conceitos',
  'esquecimento',
  'interpretacao',
  'falta_atencao',
  'nao_classificado'
];

export const PRIORIDADE_ERRO_ORDER: PrioridadeErro[] = ['alta', 'media', 'baixa'];

/**
 * Compresses an uploaded or pasted image into a lightweight JPEG data URL
 * so localStorage and Supabase JSON payloads remain fast.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 1100,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.round(img.width * scale);
        const targetHeight = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
