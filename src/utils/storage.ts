import { AppState, PontoEstudo, Edital, Cronograma, BlocoHorario, SessaoEstudo, ErroEstudo, Simulado } from '../types';
import { DEFAULT_SUBJECT_COLORS, RAW_SEED_PONTOS, RAW_SEED_EDITAIS, DEFAULT_CRONOGRAMAS } from '../data/seed';
import { uid } from './helpers';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const GUEST_STORAGE_KEY = 'estante_estudos_app_v4';

export const getUserStorageKey = (userId?: string): string => {
  return userId ? `estante_estudos_user_${userId}` : GUEST_STORAGE_KEY;
};

export function getDefaultGradeSemanal(): BlocoHorario[] {
  return [
    // Segunda a Sexta: Trabalho 08:00 - 12:00 e 13:00 - 17:00
    ...[1, 2, 3, 4, 5].flatMap(dia => [
      {
        id: `trab-m-${dia}`,
        diaSemana: dia,
        horaInicio: 8,
        horaFim: 12,
        categoria: 'trabalho' as const,
        titulo: 'Expediente de Trabalho',
        notas: 'Atividades profissionais e demandas da equipe'
      },
      {
        id: `trab-t-${dia}`,
        diaSemana: dia,
        horaInicio: 13,
        horaFim: 17,
        categoria: 'trabalho' as const,
        titulo: 'Expediente de Trabalho',
        notas: 'Atividades e processos'
      },
      {
        id: `estudo-n-${dia}`,
        diaSemana: dia,
        horaInicio: 19,
        horaFim: 22,
        categoria: 'estudo' as const,
        titulo: dia === 1 ? 'Direito Constitucional' : dia === 2 ? 'Direito Administrativo' : dia === 3 ? 'Processo Civil' : dia === 4 ? 'Direito Tributário' : 'Direito Civil',
        materia: dia === 1 ? 'Constitucional' : dia === 2 ? 'Administrativo' : dia === 3 ? 'Processo Civil' : dia === 4 ? 'Tributário' : 'Civil',
        notas: 'Leitura de doutrina e resolução de questões do ciclo'
      }
    ]),
    // Outros afazeres rotineiros (Almoço, Treino)
    ...[1, 2, 3, 4, 5].map(dia => ({
      id: `afaz-alm-${dia}`,
      diaSemana: dia,
      horaInicio: 12,
      horaFim: 13,
      categoria: 'afazeres' as const,
      titulo: 'Almoço & Descanso'
    })),
    ...[1, 3, 5].map(dia => ({
      id: `afaz-treino-${dia}`,
      diaSemana: dia,
      horaInicio: 17,
      horaFim: 18,
      categoria: 'afazeres' as const,
      titulo: 'Atividade Física / Academia'
    })),
    // Sábado: Estudos pela manhã e lazer à tarde
    {
      id: 'estudo-sab-1',
      diaSemana: 6,
      horaInicio: 8,
      horaFim: 12,
      categoria: 'estudo' as const,
      titulo: 'Simulado Semanal & Revisão',
      materia: 'Administrativo',
      notas: 'Revisão dos pontos da semana e questões'
    },
    {
      id: 'afaz-sab-lazer',
      diaSemana: 6,
      horaInicio: 14,
      horaFim: 19,
      categoria: 'afazeres' as const,
      titulo: 'Lazer e Família'
    },
    // Domingo: Revisão leve e descanso
    {
      id: 'estudo-dom-1',
      diaSemana: 0,
      horaInicio: 9,
      horaFim: 12,
      categoria: 'estudo' as const,
      titulo: 'Lei Seca e Jurisprudência (STF/STJ)',
      materia: 'Constitucional',
      notas: 'Leitura de informativos'
    },
    {
      id: 'afaz-dom-lazer',
      diaSemana: 0,
      horaInicio: 13,
      horaFim: 20,
      categoria: 'afazeres' as const,
      titulo: 'Descanso e Organização Pessoal'
    }
  ];
}

export function getDefaultSessoesEstudo(): SessaoEstudo[] {
  const agora = Date.now();
  return [
    {
      id: 'sessao-1',
      cronogramaId: 'cronograma-geral',
      materia: 'Constitucional',
      assunto: 'Teoria Geral da Constituição e Neoconstitucionalismo',
      duracaoSegundos: 5400, // 1h 30m
      data: '2026-09-01',
      inicioTimestamp: agora - 86400000 * 6,
      fimTimestamp: agora - 86400000 * 6 + 5400000,
      tipoTimer: 'pomodoro',
      notas: 'Finalizada leitura e 40 questões resolvidas.'
    },
    {
      id: 'sessao-2',
      cronogramaId: 'cronograma-geral',
      materia: 'Administrativo',
      assunto: 'Organização Administrativa (Parte 01)',
      duracaoSegundos: 7200, // 2h 00m
      data: '2026-08-31',
      inicioTimestamp: agora - 86400000 * 7,
      fimTimestamp: agora - 86400000 * 7 + 7200000,
      tipoTimer: 'cronometro',
      notas: 'Estudo focado em desconcentração vs descentralização.'
    },
    {
      id: 'sessao-3',
      cronogramaId: 'cronograma-geral',
      materia: 'Processo Civil',
      assunto: 'Normas Fundamentais e Princípios Processuais',
      duracaoSegundos: 3600, // 1h 00m
      data: '2026-09-02',
      inicioTimestamp: agora - 86400000 * 5,
      fimTimestamp: agora - 86400000 * 5 + 3600000,
      tipoTimer: 'pomodoro',
      notas: 'Art. 1º a 12 do CPC.'
    },
    {
      id: 'sessao-4',
      cronogramaId: 'cronograma-geral',
      materia: 'Civil',
      assunto: 'LINDB - Vigência e Aplicação da Lei',
      duracaoSegundos: 4500, // 1h 15m
      data: '2026-09-03',
      inicioTimestamp: agora - 86400000 * 4,
      fimTimestamp: agora - 86400000 * 4 + 4500000,
      tipoTimer: 'cronometro',
      notas: 'Leitura da LINDB com anotações doutrinárias.'
    },
    {
      id: 'sessao-5',
      cronogramaId: 'cronograma-geral',
      materia: 'Constitucional',
      assunto: 'Direitos e Deveres Individuais (Art. 5º)',
      duracaoSegundos: 5400, // 1h 30m
      data: '2026-09-07',
      inicioTimestamp: agora - 10800000,
      fimTimestamp: agora - 5400000,
      tipoTimer: 'pomodoro',
      notas: 'Foco nos incisos mais cobrados em prova.'
    }
  ];
}

export function getDefaultCadernoErros(): ErroEstudo[] {
  const agora = Date.now();
  return [
    {
      id: 'erro-seed-1',
      cronogramaId: 'cronograma-geral',
      materia: 'Constitucional',
      topico: 'Controle de Constitucionalidade e Processo Legislativo',
      enunciado:
        'Nos termos da Constituição Federal, o Presidente da República, ao vetar projeto de lei, no todo ou em parte, deverá fazê-lo no prazo de ___ e comunicar os motivos ao Presidente do Senado em ___.',
      correcao:
        'Quinze dias úteis (prazo para vetar) e quarenta e oito horas (prazo para comunicar os motivos do veto ao Presidente do Senado) — Art. 66, § 1º, CF/88. Pegadinha recorrente: a banca troca "dias úteis" por "dias corridos".',
      banca: 'FGV',
      fonte: 'Art. 66, § 1º, CF/88',
      prioridade: 'alta',
      origem: 'esquecimento',
      superado: false,
      data: '2026-11-12',
      revisoesFeitas: 1,
      ultimaRevisaoEm: '2026-11-18',
      createdAt: agora - 86400000 * 14,
      updatedAt: agora - 86400000 * 8
    },
    {
      id: 'erro-seed-2',
      cronogramaId: 'cronograma-geral',
      materia: 'Constitucional',
      topico: 'Direitos e Deveres Individuais (Art. 5º)',
      enunciado:
        'A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador. Em qual hipótese exige-se que o ingresso ocorra apenas durante o dia?',
      correcao:
        'Somente por determinação judicial (Art. 5º, XI, CF/88). Nos casos de flagrante delito, desastre ou para prestar socorro, o ingresso é permitido a qualquer hora do dia ou da noite.',
      banca: 'Cebraspe',
      fonte: 'Art. 5º, XI, CF/88',
      prioridade: 'media',
      origem: 'confusao_conceitos',
      superado: true,
      superadoEm: '2026-11-22',
      data: '2026-11-10',
      revisoesFeitas: 3,
      ultimaRevisaoEm: '2026-11-22',
      createdAt: agora - 86400000 * 16,
      updatedAt: agora - 86400000 * 4
    },
    {
      id: 'erro-seed-3',
      cronogramaId: 'cronograma-geral',
      materia: 'Administrativo',
      topico: 'Organização Administrativa (Desconcentração x Descentralização)',
      enunciado:
        'A criação de uma autarquia por lei específica para executar atividade típica de Estado configura fenômeno de desconcentração administrativa?',
      correcao:
        'Errado. Trata-se de DESCENTRALIZAÇÃO por outorga (ou por serviços): cria-se nova pessoa jurídica com patrimônio próprio e controle finalístico (vinculação), não hierarquia. Desconcentração ocorre internamente na mesma pessoa jurídica (criação de órgãos).',
      banca: 'Cebraspe',
      fonte: 'Doutrina · Di Pietro',
      prioridade: 'alta',
      origem: 'confusao_conceitos',
      superado: false,
      data: '2026-11-15',
      revisoesFeitas: 0,
      createdAt: agora - 86400000 * 11,
      updatedAt: agora - 86400000 * 11
    },
    {
      id: 'erro-seed-4',
      cronogramaId: 'cronograma-geral',
      materia: 'Processo Civil',
      topico: 'Normas Fundamentais e Princípios Processuais',
      enunciado:
        'No CPC/2015, o juiz pode decidir com base em fundamento de ordem pública sem dar oportunidade prévia de manifestação às partes?',
      correcao:
        'Não! Pelo princípio da vedação à decisão surpresa (Art. 10 do CPC), o juiz não pode decidir, em grau algum de jurisdição, com base em fundamento a respeito do qual não se tenha dado às partes oportunidade de se manifestar, ainda que se trate de matéria sobre a qual deva decidir de ofício.',
      banca: 'FCC',
      fonte: 'Art. 10, CPC/2015',
      prioridade: 'alta',
      origem: 'desconhecimento',
      superado: false,
      data: '2026-11-19',
      revisoesFeitas: 1,
      ultimaRevisaoEm: '2026-11-24',
      createdAt: agora - 86400000 * 7,
      updatedAt: agora - 86400000 * 3
    },
    {
      id: 'erro-seed-5',
      cronogramaId: 'cronograma-geral',
      materia: 'Civil',
      topico: 'LINDB - Vigência e Aplicação da Lei',
      enunciado:
        'Salvo disposição contrária, a lei brasileira começa a vigorar em todo o país e nos Estados estrangeiros, quando admitida, em quais prazos após oficialmente publicada?',
      correcao:
        'No Brasil: 45 dias depois de oficialmente publicada (Art. 1º, caput, LINDB). Nos Estados estrangeiros: 3 meses depois de oficialmente publicada (Art. 1º, § 1º, LINDB). Atenção: 3 meses não equivale a 90 dias literais em questões literais de lei seca!',
      banca: 'Vunesp',
      fonte: 'Art. 1º, LINDB',
      prioridade: 'baixa',
      origem: 'interpretacao',
      superado: true,
      superadoEm: '2026-11-26',
      data: '2026-11-17',
      revisoesFeitas: 2,
      ultimaRevisaoEm: '2026-11-26',
      createdAt: agora - 86400000 * 9,
      updatedAt: agora - 86400000 * 2
    }
  ];
}

export function getDefaultSimulados(): Simulado[] {
  const agora = Date.now();
  return [
    {
      id: 'simulado-seed-1',
      cronogramaId: 'cronograma-geral',
      titulo: 'Simulado Diagnóstico — Direito Público #01',
      banca: 'FGV',
      data: '2026-11-28',
      modeloCorrecao: 'padrao',
      notaCorteAlvo: 75,
      tempoLimiteMinutos: 45,
      tempoGastoSegundos: 0,
      status: 'nao_iniciado',
      questoes: [
        {
          id: 'sq-seed-1',
          numero: 1,
          materia: 'Constitucional',
          topico: 'Processo Legislativo — Veto Presidencial',
          enunciado:
            'Sobre a apreciação do veto presidencial pelo Congresso Nacional nos termos da Constituição Federal de 1988, assinale a alternativa correta:',
          alternativas: [
            {
              letra: 'A',
              texto: 'O veto será apreciado em cada Casa separadamente, no prazo de 45 dias, exigindo maioria simples para rejeição.'
            },
            {
              letra: 'B',
              texto: 'O veto será apreciado em sessão conjunta, dentro de trinta dias a contar de seu recebimento, só podendo ser rejeitado pelo voto da maioria absoluta dos Deputados e Senadores.'
            },
            {
              letra: 'C',
              texto: 'O veto parcial pode recair sobre expressão isolada dentro de um inciso, desde que não altere o sentido da norma.'
            },
            {
              letra: 'D',
              texto: 'O Presidente da República dispõe de 15 dias corridos para vetar o projeto de lei.'
            }
          ],
          gabarito: 'B',
          resolucao:
            'Art. 66, § 4º, CF/88: o veto será apreciado em sessão conjunta, dentro de trinta dias a contar de seu recebimento, só podendo ser rejeitado pelo voto da maioria absoluta dos Deputados e Senadores. Além disso, o prazo para vetar é de 15 dias úteis (§ 1º) e o veto parcial somente abrange texto integral de artigo, parágrafo, inciso ou alínea (§ 2º).',
          fonte: 'Art. 66, §§ 1º, 2º e 4º, CF/88',
          respostaUsuario: null,
          enviadoCadernoErros: false
        },
        {
          id: 'sq-seed-2',
          numero: 2,
          materia: 'Administrativo',
          topico: 'Atos Administrativos — Anulação e Revogação',
          enunciado:
            'Constatada ilegalidade insanável em ato administrativo concessivo de vantagem financeira, a Administração Pública deve:',
          alternativas: [
            {
              letra: 'A',
              texto: 'Revogar o ato com efeitos ex nunc, por conveniência e oportunidade.'
            },
            {
              letra: 'B',
              texto: 'Anular o ato com base na autotutela, observados o contraditório e o prazo decadencial quando houver efeitos favoráveis a destinatário de boa-fé.'
            },
            {
              letra: 'C',
              texto: 'Aguardar necessariamente decisão judicial transitada em julgado para retirar o ato do ordenamento.'
            },
            {
              letra: 'D',
              texto: 'Convalidar automaticamente o ato, pois vícios de competência exclusiva são sempre sanáveis.'
            }
          ],
          gabarito: 'B',
          resolucao:
            'Pela Súmula 473 do STF e pelo Art. 54 da Lei 9.784/99, a Administração deve anular seus próprios atos quando eivados de ilegalidade (autotutela), respeitando o prazo decadencial de 5 anos para atos de que decorram efeitos favoráveis aos destinatários de boa-fé.',
          fonte: 'Súmula 473 STF · Art. 54, Lei 9.784/99',
          respostaUsuario: null,
          enviadoCadernoErros: false
        },
        {
          id: 'sq-seed-3',
          numero: 3,
          materia: 'Processo Civil',
          topico: 'Normas Fundamentais — Vedação à Decisão Surpresa',
          enunciado:
            'De acordo com o Art. 10 do CPC/2015, em relação às matérias sobre as quais o magistrado deva decidir de ofício:',
          alternativas: [
            {
              letra: 'A',
              texto: 'O juiz pode decidir imediatamente sem ouvir as partes, por se tratar de matéria de ordem pública.'
            },
            {
              letra: 'B',
              texto: 'O juiz não pode decidir, em grau algum de jurisdição, com base em fundamento a respeito do qual não se tenha dado às partes oportunidade de se manifestar.'
            },
            {
              letra: 'C',
              texto: 'A oitiva prévia das partes é exigida apenas em primeiro grau, sendo dispensada nos tribunais.'
            },
            {
              letra: 'D',
              texto: 'A vedação à decisão surpresa aplica-se apenas à prescrição, não alcançando a decadência.'
            }
          ],
          gabarito: 'B',
          resolucao:
            'Literalidade do Art. 10 do CPC/2015: o juiz não pode decidir, em grau algum de jurisdição, com base em fundamento a respeito do qual não se tenha dado às partes oportunidade de se manifestar, ainda que se trate de matéria sobre a qual deva decidir de ofício.',
          fonte: 'Art. 10, CPC/2015',
          respostaUsuario: null,
          enviadoCadernoErros: false
        },
        {
          id: 'sq-seed-4',
          numero: 4,
          materia: 'Civil',
          topico: 'LINDB — Vigência das Leis',
          enunciado:
            'Salvo disposição contrária, a lei brasileira começa a vigorar em todo o país e nos Estados estrangeiros, quando admitida, respectivamente:',
          alternativas: [
            {
              letra: 'A',
              texto: 'Na data da publicação e 45 dias depois.'
            },
            {
              letra: 'B',
              texto: '30 dias depois de oficialmente publicada e 90 dias depois.'
            },
            {
              letra: 'C',
              texto: '45 dias depois de oficialmente publicada e 3 meses depois de oficialmente publicada.'
            },
            {
              letra: 'D',
              texto: '45 dias úteis depois da publicação e 6 meses depois.'
            }
          ],
          gabarito: 'C',
          resolucao:
            'Art. 1º, caput e § 1º da LINDB: no país, 45 dias depois de oficialmente publicada; nos Estados estrangeiros, 3 meses depois de oficialmente publicada.',
          fonte: 'Art. 1º, caput e § 1º, LINDB',
          respostaUsuario: null,
          enviadoCadernoErros: false
        }
      ],
      createdAt: agora - 86400000 * 2,
      updatedAt: agora - 86400000 * 2
    }
  ];
}

// Cronograma totalmente vazio para novos usuários cadastrados
export function getEmptyUserState(): AppState {
  const defaultCronograma: Cronograma = {
    id: 'cronograma-principal',
    nome: 'Meu Cronograma',
    descricao: 'Cronograma pessoal de estudos',
    cor: '#3b82f6',
    createdAt: Date.now()
  };

  return {
    cronogramas: [defaultCronograma],
    activeCronogramaId: 'cronograma-principal',
    pontos: [],
    editais: [],
    materiasCores: {},
    gradeSemanal: [],
    sessoesEstudo: [],
    cadernoErros: [],
    simulados: [],
    metaDiariaMinutos: 180,
    ui: {
      view: 'semanal',
      activeTab: 'hoje',
      tipoEstudoFilter: 'todos',
      sidebarCollapsed: false
    },
    migs: ['v4-visual-identity', 'v3-multi-cronogramas', 'v5-weekly-focus', 'v6-caderno-erros', 'v7-simulados-legislacao']
  };
}

// Estado com dados de exemplo (usado em modo visitante ou demonstração)
export function getInitialState(): AppState {
  const seedPontos: PontoEstudo[] = RAW_SEED_PONTOS.map(([data, materia, titulo, notas], index) => {
    const isFirstCompleted = index === 1; // 2026-09-01 Constitucional

    return {
      id: uid(),
      cronogramaId: 'cronograma-geral',
      data,
      materia,
      titulo,
      tipoEstudo: 'doutrina',
      notas: notas || '',
      lido: isFirstCompleted,
      qFeitas: isFirstCompleted,
      qTotal: isFirstCompleted ? 40 : '',
      qAcertos: isFirstCompleted ? 30 : '',
      dif: null,
      showNotes: false,
      ordem: index + 1,
      createdAt: Date.now() + index,
      updatedAt: Date.now() + index
    };
  });

  const seedEditais: Edital[] = RAW_SEED_EDITAIS.map(e => ({
    ...e,
    id: e.id || uid()
  }));

  return {
    cronogramas: [...DEFAULT_CRONOGRAMAS],
    activeCronogramaId: 'cronograma-geral',
    pontos: seedPontos,
    editais: seedEditais,
    materiasCores: { ...DEFAULT_SUBJECT_COLORS },
    gradeSemanal: getDefaultGradeSemanal(),
    sessoesEstudo: getDefaultSessoesEstudo(),
    cadernoErros: getDefaultCadernoErros(),
    simulados: getDefaultSimulados(),
    metaDiariaMinutos: 180,
    ui: {
      view: 'semanal',
      activeTab: 'hoje',
      tipoEstudoFilter: 'todos',
      sidebarCollapsed: false
    },
    migs: ['v4-visual-identity', 'v5-weekly-focus', 'v6-caderno-erros', 'v7-simulados-legislacao']
  };
}

export function validateState(parsed: any, fallbackToEmpty = false): AppState {
  if (!parsed || !Array.isArray(parsed.pontos)) {
    return fallbackToEmpty ? getEmptyUserState() : getInitialState();
  }

  const cronogramas: Cronograma[] = Array.isArray(parsed.cronogramas) && parsed.cronogramas.length > 0
    ? parsed.cronogramas
    : [
        {
          id: 'cronograma-principal',
          nome: 'Meu Cronograma',
          cor: '#3b82f6',
          createdAt: Date.now()
        }
      ];

  const activeCronogramaId = parsed.activeCronogramaId || cronogramas[0]?.id || 'all';

  // Group by materia and cronograma to safely calculate or assign missing `ordem`
  const pointsByGroup: Record<string, any[]> = {};
  parsed.pontos.forEach((p: any, idx: number) => {
    const key = `${p.cronogramaId || 'default'}_${p.materia || 'Geral'}`;
    if (!pointsByGroup[key]) pointsByGroup[key] = [];
    pointsByGroup[key].push({ p, originalIdx: idx });
  });

  const calculatedOrdemMap = new Map<any, number>();
  Object.values(pointsByGroup).forEach(group => {
    // If points already have valid numbers in `ordem`, respect them
    const allHaveOrdem = group.every(item => typeof item.p.ordem === 'number' && !isNaN(item.p.ordem));
    if (allHaveOrdem) {
      group.forEach(item => {
        calculatedOrdemMap.set(item.p, item.p.ordem);
      });
    } else {
      // Sort by existing `createdAt` or original index to restore original pedagogical sequence
      const sorted = [...group].sort((a, b) => {
        if (typeof a.p.ordem === 'number' && typeof b.p.ordem === 'number') {
          return a.p.ordem - b.p.ordem;
        }
        if (typeof a.p.ordem === 'number') return -1;
        if (typeof b.p.ordem === 'number') return 1;
        const cA = a.p.createdAt || 0;
        const cB = b.p.createdAt || 0;
        if (cA !== cB) return cA - cB;
        return a.originalIdx - b.originalIdx;
      });
      sorted.forEach((item, seq) => {
        calculatedOrdemMap.set(item.p, seq + 1);
      });
    }
  });

  const migratedPontos: PontoEstudo[] = parsed.pontos.map((p: any, idx: number) => ({
    id: p.id || uid(),
    cronogramaId: p.cronogramaId || cronogramas[0]?.id || 'cronograma-principal',
    data: p.data || '',
    datas: Array.isArray(p.datas) ? p.datas : undefined,
    materia: p.materia || 'Geral',
    titulo: p.titulo || 'Sem título',
    tipoEstudo: p.tipoEstudo || 'doutrina',
    artigosLei: p.artigosLei || '',
    jurisprudenciaRef: p.jurisprudenciaRef || '',
    notas: p.notas || '',
    lido: Boolean(p.lido),
    qFeitas: Boolean(p.qFeitas),
    qTotal: p.qTotal ?? '',
    qAcertos: p.qAcertos ?? '',
    dif: p.dif || null,
    historicoQuestoes: Array.isArray(p.historicoQuestoes) ? p.historicoQuestoes : undefined,
    revisoesEspacadas: Array.isArray(p.revisoesEspacadas) ? p.revisoesEspacadas : undefined,
    showNotes: Boolean(p.showNotes),
    showChecklist: p.showChecklist !== undefined ? Boolean(p.showChecklist) : undefined,
    showEvolution: p.showEvolution !== undefined ? Boolean(p.showEvolution) : undefined,
    showSpacedRepetition: p.showSpacedRepetition !== undefined ? Boolean(p.showSpacedRepetition) : undefined,
    subTopicos: Array.isArray(p.subTopicos) ? p.subTopicos : undefined,
    ordem: calculatedOrdemMap.get(p) ?? (idx + 1),
    createdAt: p.createdAt || Date.now(),
    updatedAt: p.updatedAt || Date.now()
  }));

  const materiasCores = parsed.materiasCores || {};

  const editais: Edital[] = Array.isArray(parsed.editais) ? parsed.editais : [];

  const materiaOrder: string[] | undefined = Array.isArray(parsed.materiaOrder) ? parsed.materiaOrder : undefined;

  const gradeSemanal: BlocoHorario[] = Array.isArray(parsed.gradeSemanal)
    ? parsed.gradeSemanal
    : (fallbackToEmpty ? [] : getDefaultGradeSemanal());

  const rawSessoesEstudo: SessaoEstudo[] = Array.isArray(parsed.sessoesEstudo)
    ? parsed.sessoesEstudo
    : (fallbackToEmpty ? [] : getDefaultSessoesEstudo());

  const sessoesEstudo: SessaoEstudo[] = rawSessoesEstudo.map(s => {
    let cronogramaId = s.cronogramaId;
    if (!cronogramaId && s.pontoId) {
      const associatedPoint = migratedPontos.find(p => p.id === s.pontoId);
      if (associatedPoint) {
        cronogramaId = associatedPoint.cronogramaId;
      }
    }
    if (!cronogramaId && cronogramas.length > 0) {
      const matchingPoint = migratedPontos.find(p => p.materia === s.materia);
      if (matchingPoint && matchingPoint.cronogramaId) {
        cronogramaId = matchingPoint.cronogramaId;
      } else {
        cronogramaId = activeCronogramaId !== 'all' ? activeCronogramaId : cronogramas[0]?.id;
      }
    }
    return {
      ...s,
      cronogramaId
    };
  });

  const cadernoErros: ErroEstudo[] = Array.isArray(parsed.cadernoErros)
    ? parsed.cadernoErros
    : (fallbackToEmpty ? [] : getDefaultCadernoErros());

  const simulados: Simulado[] = Array.isArray(parsed.simulados)
    ? parsed.simulados
    : (fallbackToEmpty ? [] : getDefaultSimulados());

  const metaDiariaMinutos: number =
    typeof parsed.metaDiariaMinutos === 'number' && parsed.metaDiariaMinutos > 0
      ? parsed.metaDiariaMinutos
      : 180;

  const ui = {
    view: parsed.ui?.view || 'semanal',
    activeTab: 'hoje' as const,
    calMes: parsed.ui?.calMes,
    tipoEstudoFilter: parsed.ui?.tipoEstudoFilter || 'todos',
    sidebarCollapsed: Boolean(parsed.ui?.sidebarCollapsed)
  };

  return {
    cronogramas,
    activeCronogramaId,
    pontos: migratedPontos,
    editais,
    materiasCores,
    gradeSemanal,
    sessoesEstudo,
    cadernoErros,
    simulados,
    metaDiariaMinutos,
    materiaOrder,
    ui,
    migs: ['v4-user-isolated', 'v5-weekly-focus', 'v6-caderno-erros', 'v7-simulados']
  };
}

// Carregamento síncrono do localStorage (para render inicial rápida)
export function loadLocalUserState(userId?: string): AppState {
  try {
    const key = getUserStorageKey(userId);
    const raw = localStorage.getItem(key);

    if (raw) {
      const parsed = JSON.parse(raw);
      return validateState(parsed, Boolean(userId));
    }

    // Se for usuário autenticado mas sem cache local, retorna totalmente vazio
    if (userId) {
      return getEmptyUserState();
    }

    // Fallback legado para modo convidado
    const v2Raw = localStorage.getItem('estante_estudos_app_v2');
    if (v2Raw) {
      const parsed = JSON.parse(v2Raw);
      return validateState(parsed, false);
    }

    return getInitialState();
  } catch (err) {
    console.error('Error loading state from localStorage:', err);
    return userId ? getEmptyUserState() : getInitialState();
  }
}

// ---------------------------------------------------------------------------
// Sincronização com a nuvem (Supabase)
//
// Cada aparelho guarda, junto com o rascunho local, a "versão" da nuvem em que
// esse rascunho se baseia (o valor de updated_at da linha no Supabase) e se há
// edições ainda não enviadas. Isso permite:
//  - ao abrir o app, não trocar um rascunho local mais novo pela nuvem;
//  - ao salvar, gravar só se a nuvem ainda estiver na versão esperada, para que
//    um aparelho com dados antigos não sobrescreva o trabalho de outro.
// ---------------------------------------------------------------------------

export interface SyncMeta {
  /** updated_at da nuvem em que o rascunho local se baseia (texto exato vindo do banco). */
  baseVersion: string | null;
  /** true quando o rascunho local tem edições ainda não enviadas à nuvem. */
  dirty: boolean;
}

const getSyncMetaKey = (userId?: string): string => `${getUserStorageKey(userId)}_sync`;

export function hasLocalUserDraft(userId?: string): boolean {
  try {
    return localStorage.getItem(getUserStorageKey(userId)) !== null;
  } catch {
    return false;
  }
}

export function loadSyncMeta(userId?: string): SyncMeta | null {
  try {
    const raw = localStorage.getItem(getSyncMetaKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      baseVersion: typeof parsed?.baseVersion === 'string' ? parsed.baseVersion : null,
      dirty: Boolean(parsed?.dirty)
    };
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta: SyncMeta, userId?: string): void {
  try {
    localStorage.setItem(getSyncMetaKey(userId), JSON.stringify(meta));
  } catch (err) {
    console.error('Error saving sync metadata to localStorage:', err);
  }
}

// JSON com chaves ordenadas: o JSONB do Postgres não preserva a ordem das chaves,
// então comparar com JSON.stringify comum acusaria diferença onde não há.
function stableStringify(value: any): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map(v => (v === undefined ? 'null' : stableStringify(v))).join(',')}]`;
  }
  const keys = Object.keys(value).filter(k => value[k] !== undefined).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

export function statesAreEqual(a: AppState, b: AppState): boolean {
  return stableStringify(a) === stableStringify(b);
}

export type CloudFetchResult =
  | { status: 'found'; state: AppState; version: string }
  | { status: 'missing' }
  | { status: 'error'; error: string };

// Lê a versão atual da nuvem, sem mexer no rascunho local
export async function fetchCloudUserState(userId: string): Promise<CloudFetchResult> {
  try {
    const { data, error } = await supabase
      .from('user_schedules')
      .select('state, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.warn('Supabase fetch error:', error.message);
      return { status: 'error', error: error.message };
    }
    if (!data) {
      return { status: 'missing' };
    }
    return { status: 'found', state: validateState(data.state, true), version: String(data.updated_at) };
  } catch (err: any) {
    console.error('Error in fetchCloudUserState:', err);
    return { status: 'error', error: err?.message || 'Erro inesperado ao ler a nuvem' };
  }
}

// Salvamento exclusivo no localStorage (para rascunho local instantâneo)
export function saveLocalUserState(state: AppState, userId?: string): void {
  const key = getUserStorageKey(userId);
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (err) {
    console.error('Error saving to localStorage:', err);
  }
}

export type CloudSaveResult =
  | { status: 'saved'; version: string }
  | { status: 'conflict'; cloud: { state: AppState; version: string } }
  | { status: 'error'; error: string };

const UNIQUE_VIOLATION = '23505';

/**
 * Salva na nuvem só se ela ainda estiver na versão `baseVersion`.
 * - baseVersion = null: a linha ainda não existe (usuário novo) e é criada.
 * - Se outro aparelho salvou antes, devolve 'conflict' com a versão atual da nuvem
 *   e não grava nada.
 */
export async function saveCloudUserState(
  state: AppState,
  userId: string | undefined,
  baseVersion: string | null
): Promise<CloudSaveResult> {
  if (!userId || !isSupabaseConfigured()) {
    return { status: 'saved', version: new Date().toISOString() };
  }

  try {
    if (baseVersion) {
      // O gatilho set_updated_at do banco troca updated_at por NOW(); o valor enviado
      // aqui só garante que a versão mude mesmo onde o gatilho não exista.
      const { data, error } = await supabase
        .from('user_schedules')
        .update({ state, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('updated_at', baseVersion)
        .select('updated_at');

      if (error) {
        console.error('Error saving state to Supabase:', error.message);
        return { status: 'error', error: error.message };
      }
      if (data && data.length > 0) {
        return { status: 'saved', version: String(data[0].updated_at) };
      }
      // Nenhuma linha na versão esperada: outro aparelho salvou, ou a linha sumiu.
    }

    const current = await fetchCloudUserState(userId);
    if (current.status === 'error') {
      return { status: 'error', error: current.error };
    }
    if (current.status === 'found') {
      return { status: 'conflict', cloud: { state: current.state, version: current.version } };
    }

    const { data, error } = await supabase
      .from('user_schedules')
      .insert({ user_id: userId, state })
      .select('updated_at')
      .single();

    if (error) {
      if (error.code === UNIQUE_VIOLATION) {
        // Outro aparelho criou a linha ao mesmo tempo.
        const again = await fetchCloudUserState(userId);
        if (again.status === 'found') {
          return { status: 'conflict', cloud: { state: again.state, version: again.version } };
        }
      }
      console.error('Error saving state to Supabase:', error.message);
      return { status: 'error', error: error.message };
    }
    return { status: 'saved', version: String(data.updated_at) };
  } catch (err: any) {
    console.error('Unexpected error saving state to Supabase:', err);
    return { status: 'error', error: err?.message || 'Erro inesperado ao salvar no Supabase' };
  }
}

// Exportar e Importar Backup JSON
export function exportBackup(state: AppState): void {
  const jsonStr = JSON.stringify(state, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `meu-cronograma-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function validateAndParseBackup(jsonStr: string): AppState | null {
  try {
    const obj = JSON.parse(jsonStr);
    if (obj && Array.isArray(obj.pontos)) {
      return validateState(obj, true);
    }
    return null;
  } catch {
    return null;
  }
}
