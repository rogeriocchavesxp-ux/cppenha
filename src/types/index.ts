export type Papel = 'admin' | 'secretaria' | 'coordenador' | 'professor' | 'pai'

export type Perfil = {
  id: string
  nome: string
  telefone: string | null
  papel: Papel
  ativo: boolean
  criado_em: string
  atualizado_em: string
}

export type NivelEnsino = 'infantil' | 'fundamental_1' | 'fundamental_2' | 'medio'
export type Turno = 'manha' | 'tarde' | 'integral'

export type AnoLetivo = {
  id: string
  ano: number
  ativo: boolean
  inicio: string
  termino: string
}

export type Turma = {
  id: string
  ano_letivo_id: string
  nome: string
  serie: string
  nivel: NivelEnsino
  turno: Turno
  capacidade: number
}

export type Aluno = {
  id: string
  nome_completo: string
  data_nascimento: string
  cpf: string | null
  foto_url: string | null
  matricula: string | null
  ativo: boolean
}

export type StatusMatricula = 'ativa' | 'trancada' | 'cancelada' | 'concluida' | 'transferida'

export type Matricula = {
  id: string
  aluno_id: string
  turma_id: string
  ano_letivo_id: string
  status: StatusMatricula
  data_matricula: string
}

export type StatusMensalidade = 'pendente' | 'pago' | 'atrasado' | 'isento' | 'cancelado'

export type Mensalidade = {
  id: string
  aluno_id: string
  ano_letivo_id: string
  mes: number
  valor: number
  vencimento: string
  status: StatusMensalidade
  pago_em: string | null
  valor_pago: number | null
}

export type Disciplina = {
  id: string
  nome: string
  codigo: string | null
  descricao: string | null
}

export type Atribuicao = {
  id: string
  perfil_id: string
  turma_id: string
  disciplina_id: string
  ano_letivo_id: string
}

export type Nota = {
  id: string
  matricula_id: string
  disciplina_id: string
  bimestre: 1 | 2 | 3 | 4
  nota: number | null
  recuperacao: number | null
  observacao: string | null
  lancado_por: string | null
}

export type Frequencia = {
  id: string
  matricula_id: string
  disciplina_id: string
  data: string
  presente: boolean
  justificada: boolean
  observacao: string | null
}

export type NavItem = {
  label: string
  href: string
  icon?: string
  roles: Papel[]
}

export type ColaboradorListado = Perfil & {
  email: string | null
  convitePendente: boolean
}

export type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string }

export const CATEGORIAS_DESPESA = ['Pessoal', 'Instalações', 'Operacional', 'Parcelamentos', 'Impostos', 'A classificar'] as const
export type CategoriaDespesa = typeof CATEGORIAS_DESPESA[number]
export type StatusDespesa = 'previsto' | 'pago' | 'cancelado'

export type Despesa = {
  id: string
  descricao: string
  categoria: CategoriaDespesa
  valor: number
  competencia: string
  data_pagamento: string | null
  status: StatusDespesa
  origem: string
  observacao: string | null
  favorecido_id: string | null
  parcelamento_id: string | null
  comprovante_path: string | null
}

export type TipoFavorecido = 'fornecedor' | 'colaborador' | 'prestador' | 'orgao' | 'outro'

export type Favorecido = {
  id: string
  nome: string
  tipo: TipoFavorecido
  documento: string | null
  observacao: string | null
  ativo: boolean
}

export type Parcelamento = {
  id: string
  descricao: string
  favorecido_id: string | null
  total_parcelas: number
  valor_parcela: number
  primeira_competencia: string | null
  observacao: string | null
  ativo: boolean
}

export type StatusPreMatricula = 'interessado' | 'contatado' | 'aguardando_pagamento' | 'matriculado' | 'desistiu'

export type PreMatricula = {
  id: string
  aluno_nome: string
  data_nascimento: string | null
  serie_pretendida: string | null
  ano_pretendido: number
  responsavel_nome: string | null
  responsavel_parentesco: string | null
  telefone: string | null
  email: string | null
  origem: string | null
  observacao: string | null
  status: StatusPreMatricula
  valor_pago: number | null
  pago_em: string | null
  forma_pagamento: string | null
  aluno_id: string | null
  matricula_id: string | null
  escola_atual: string | null
  segmento: string | null
  periodo: string | null
  autoriza_contato: boolean | null
}

export type TipoWhatsApp = 'interessado' | 'mensalidade' | 'comunicado'

export type DestinatarioWhatsApp = {
  chave: string
  nome: string
  responsavel: string
  telefone: string | null
  resumo: string
  bloqueio: string | null
}

export type ConfigWhatsApp = {
  envioAtivo: boolean
  fluxoInteressados: string
  fluxoMensalidade: string
  fluxoComunicado: string
  chaveConfigurada: boolean
}

export type MensagemWhatsApp = {
  id: string
  tipo: TipoWhatsApp
  destinatario: string
  telefone: string | null
  status: 'simulado' | 'enviado' | 'erro' | 'bloqueado'
  detalhe: string | null
  criado_em: string
}

export type Livro = {
  id: string
  titulo: string
  autor: string | null
  editora: string | null
  isbn: string | null
  ano_publicacao: number | null
  categoria: string | null
  localizacao: string | null
  observacao: string | null
  ativo: boolean
  total: number
  disponiveis: number
  reservas: number
  exemplares: { id: string; tombo: string; baixado: boolean; motivo_baixa: string | null; emprestado: boolean }[]
}

export type EmprestimoLivro = {
  id: string
  exemplar_id: string
  livro_id: string
  titulo: string
  tombo: string
  tomador_tipo: 'aluno' | 'colaborador'
  tomador_nome: string
  tomador_turma: string | null
  emprestado_em: string
  prazo_devolucao: string
  devolvido_em: string | null
  atrasado: boolean
  dias_atraso: number
}

export type ReservaLivro = {
  id: string
  livro_id: string
  titulo: string
  tomador_tipo: 'aluno' | 'colaborador'
  tomador_nome: string
  status: 'ativa' | 'atendida' | 'cancelada'
  criado_em: string
  disponivel_agora: boolean
}

export type Tomador = { tipo: 'aluno' | 'colaborador'; id: string; nome: string; detalhe: string }

export type DestinoComunicado = 'todos' | 'serie' | 'turma' | 'colaboradores' | 'aluno'

export type PreviaEnvio = {
  total: number
  semEmail: number
  descricao: string
  jaEnviado: { vezes: number; ultimo: string | null; enviados: number }
}
