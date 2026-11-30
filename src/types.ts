export type Dificuldade = 'facil' | 'medio' | 'dificil' | null;

export type TipoEstudo = 'doutrina' | 'lei_seca' | 'jurisprudencia';

export type TipoRevisaoEspacada = '24h' | '7d' | '30d' | '60d' | 'personalizada';

export interface RevisaoAgendada {
  id: string;
  tipo: TipoRevisaoEspacada;
  dataPrevista: string; // YYYY-MM-DD
  concluida: boolean;
  concluidaEm?: string; // YYYY-MM-DD
  notas?: string;
  createdAt?: number;
}

export interface BateriaQuestoes {
  id: string;
  data: string; // YYYY-MM-DD
  qAcertos: number;
  qTotal: number;
  pct: number;
  dif?: Dificuldade;
  tipo?: string; // e.g. "1ª Bateria", "Revisão 24h", "Revisão 7d", "Simulado"
  notas?: string;
  createdAt: number;
}

export interface SubTopico {
  id: string;
  titulo: string;
  concluido: boolean;
}

export interface Cronograma {
  id: string;
  nome: string;
  descricao?: string;
  editalId?: string; // Optional link to an Edital
  dataProva?: string; // YYYY-MM-DD - Date of the exam for this schedule
  cor?: string;
  createdAt?: number;
}

export interface PontoEstudo {
  id: string;
  cronogramaId?: string; // ID of the schedule it belongs to
  data: string; // YYYY-MM-DD
  datas?: string[]; // Array of YYYY-MM-DD dates for split study points
  materia: string;
  titulo: string;
  tipoEstudo?: TipoEstudo; // 'doutrina' | 'lei_seca' | 'jurisprudencia'
  artigosLei?: string;
  jurisprudenciaRef?: string;
  notas?: string;
  lido: boolean;
  qFeitas: boolean;
  qTotal: number | "";
  qAcertos: number | "";
  dif: Dificuldade;
  historicoQuestoes?: BateriaQuestoes[]; // Histórico cumulativo de baterias de questões
  revisoesEspacadas?: RevisaoAgendada[]; // Régua de repetições espaçadas (não polui o calendário)
  showNotes?: boolean;
  showChecklist?: boolean;
  showEvolution?: boolean;
  showSpacedRepetition?: boolean;
  ordem?: number; // Ordem lógica / sequência pedagógica no edital
  subTopicos?: SubTopico[];
  createdAt?: number;
  updatedAt?: number;
}

export interface MateriaInfo {
  nome: string;
  cor: string;
}

export type EditalStatus = 'Pretendo fazer' | 'Inscrito' | 'Aguardando edital' | 'Prova realizada';

export interface Edital {
  id: string;
  nome: string;
  cargo: string;
  banca: string;
  dataProva: string; // YYYY-MM-DD
  status: EditalStatus;
  conteudo: string;
  link?: string;
  createdAt?: number;
}

export type ViewMode = 'semanal' | 'calendario' | 'materias';
export type TabMode =
  | 'hoje'
  | 'pontos'
  | 'organizacao_semanal'
  | 'foco'
  | 'revisao'
  | 'caderno_erros'
  | 'simulados'
  | 'editais'
  | 'desempenho';

export type ModeloCorrecaoSimulado = 'padrao' | 'cebraspe_liquida';

export type StatusSimulado = 'nao_iniciado' | 'em_andamento' | 'finalizado';

export interface AlternativaSimulado {
  letra: string;
  texto: string;
}

export interface QuestaoSimulado {
  id: string;
  numero: number;
  materia: string;
  topico?: string;
  enunciado: string;
  alternativas?: AlternativaSimulado[]; // Vazio ou C/E para Certo/Errado
  gabarito: string; // 'A'..'E' ou 'CERTO' | 'ERRADO'
  resolucao?: string;
  fonte?: string;
  respostaUsuario?: string | null; // null/undefined = em branco
  riscadas?: string[]; // Letras eliminadas pelo aluno durante a prova
  marcadaRevisao?: boolean;
  enviadoCadernoErros?: boolean;
}

export interface Simulado {
  id: string;
  cronogramaId?: string;
  titulo: string;
  banca?: string;
  data: string; // YYYY-MM-DD
  modeloCorrecao: ModeloCorrecaoSimulado;
  notaCorteAlvo?: number; // % ex: 75
  tempoLimiteMinutos?: number;
  tempoGastoSegundos?: number;
  status: StatusSimulado;
  questoes: QuestaoSimulado[];
  finalizadoEm?: string; // YYYY-MM-DD
  createdAt: number;
  updatedAt: number;
}

export type PrioridadeErro = 'alta' | 'media' | 'baixa';

export type OrigemErro =
  | 'desconhecimento'
  | 'confusao_conceitos'
  | 'esquecimento'
  | 'interpretacao'
  | 'falta_atencao'
  | 'nao_classificado';

export interface ErroEstudo {
  id: string;
  cronogramaId?: string;
  pontoId?: string;
  simuladoId?: string;
  materia: string;
  topico: string;
  enunciado: string;
  correcao: string;
  imagemEnunciado?: string;
  imagemCorrecao?: string;
  banca?: string;
  fonte?: string;
  prioridade: PrioridadeErro;
  origem: OrigemErro;
  superado: boolean;
  superadoEm?: string; // YYYY-MM-DD
  data: string; // YYYY-MM-DD
  revisoesFeitas?: number;
  ultimaRevisaoEm?: string; // YYYY-MM-DD
  createdAt: number;
  updatedAt: number;
}

export type CategoriaHorario = 'estudo' | 'trabalho' | 'afazeres';

export interface BlocoHorario {
  id: string;
  diaSemana: number; // 0 = Domingo, 1 = Segunda, 2 = Terça, 3 = Quarta, 4 = Quinta, 5 = Sexta, 6 = Sábado
  horaInicio: number; // 0 to 23 (e.g. 8 for 08:00)
  horaFim: number; // 1 to 24 (e.g. 12 for 12:00)
  categoria: CategoriaHorario;
  titulo: string;
  materia?: string;
  cor?: string;
  notas?: string;
  pontoId?: string;
  tipoEstudo?: TipoEstudo;
}

export interface SessaoEstudo {
  id: string;
  cronogramaId?: string;
  materia: string;
  assunto: string;
  pontoId?: string;
  duracaoSegundos: number; // net study duration in seconds
  data: string; // YYYY-MM-DD
  inicioTimestamp: number;
  fimTimestamp: number;
  tipoTimer: 'cronometro' | 'pomodoro';
  notas?: string;
  tipoEstudo?: TipoEstudo;
}

export interface AppState {
  cronogramas: Cronograma[];
  activeCronogramaId: string; // 'all' or specific cronograma ID
  pontos: PontoEstudo[];
  editais: Edital[];
  materiasCores: Record<string, string>;
  gradeSemanal?: BlocoHorario[];
  sessoesEstudo?: SessaoEstudo[];
  cadernoErros?: ErroEstudo[];
  simulados?: Simulado[];
  metaDiariaMinutos?: number;
  materiaOrder?: string[];
  ui: {
    view: ViewMode;
    calMes?: string; // YYYY-MM
    activeTab: TabMode;
    tipoEstudoFilter?: TipoEstudo | 'todos';
    sidebarCollapsed?: boolean;
  };
  migs?: string[];
}
