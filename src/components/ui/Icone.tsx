const CAMINHOS: Record<string, string[]> = {
  dashboard:  ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  alunos:     ['M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1', 'M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7', 'M21 19v-1a4 4 0 00-3-3.9', 'M15 3.2a3.5 3.5 0 010 6.6'],
  turmas:     ['M3 9l9-5 9 5-9 5-9-5z', 'M7 11.5V16c0 1.2 2.2 3 5 3s5-1.8 5-3v-4.5'],
  matriculas: ['M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  prematriculas: ['M9 4h6a1 1 0 011 1v1H8V5a1 1 0 011-1z', 'M16 6h2a1 1 0 011 1v13a1 1 0 01-1 1H6a1 1 0 01-1-1V7a1 1 0 011-1h2', 'M9 13l2 2 4-4'],
  biblioteca: ['M4 5a2 2 0 012-2h4v18H6a2 2 0 01-2-2V5z', 'M10 3h4v18h-4z', 'M16.5 4.5l3.6.9-4 16-3.6-.9z'],
  whatsapp:   ['M21 11.5a8.4 8.4 0 01-12.3 7.4L3 21l2.1-5.5A8.4 8.4 0 1121 11.5z', 'M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.9-1-.9.6a3.5 3.5 0 01-1.6-1.6l.6-.9-1-1.9L9 9.5z'],
  disciplinas:['M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z', 'M4 19a2 2 0 012-2h13'],
  notas:      ['M4 20h16', 'M6 16V9', 'M11 16V5', 'M16 16v-5'],
  chamada:    ['M8 3v3', 'M16 3v3', 'M4 8h16', 'M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z', 'M9 15l2 2 4-4'],
  comunicados:['M4 11v3a1 1 0 001 1h2l5 4V6L7 10H5a1 1 0 00-1 1z', 'M16 9a4 4 0 010 6', 'M18.5 6.5a8 8 0 010 11'],
  calendario: ['M8 3v3', 'M16 3v3', 'M4 9h16', 'M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z'],
  financeiro: ['M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7z', 'M3 10h18', 'M7 15h3'],
  despesas:   ['M12 3v18', 'M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3'],
  colaboradores:['M12 12a4 4 0 100-8 4 4 0 000 8', 'M4 21v-1a6 6 0 016-6h4a6 6 0 016 6v1'],
  configuracoes:['M12 15a3 3 0 100-6 3 3 0 000 6', 'M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z'],
  inicio:     ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  boletim:    ['M4 20h16', 'M6 16V9', 'M11 16V5', 'M16 16v-5'],
  frequencia: ['M8 3v3', 'M16 3v3', 'M4 8h16', 'M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z', 'M9 15l2 2 4-4'],
  menu:       ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  fechar:     ['M6 6l12 12', 'M18 6L6 18'],
  recolher:   ['M15 6l-6 6 6 6'],
  expandir:   ['M9 6l6 6-6 6'],
  sair:       ['M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  mais:       ['M12 5v14', 'M5 12h14'],
}

type Props = { nome: string; tamanho?: number }

export function Icone({ nome, tamanho = 18 }: Props) {
  const caminhos = CAMINHOS[nome] ?? CAMINHOS.dashboard
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {caminhos.map(d => <path key={d} d={d} />)}
    </svg>
  )
}
