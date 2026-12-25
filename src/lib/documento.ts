export function soDigitos(v: string) {
  return v.replace(/\D/g, '')
}

function dv(base: string, pesos: number[]) {
  const soma = base.split('').reduce((s, d, i) => s + Number(d) * pesos[i], 0)
  const r = soma % 11
  return r < 2 ? 0 : 11 - r
}

export function cpfValido(c: string) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false
  const p1 = [10, 9, 8, 7, 6, 5, 4, 3, 2]
  const p2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]
  return dv(c.slice(0, 9), p1) === Number(c[9]) && dv(c.slice(0, 10), p2) === Number(c[10])
}

export function cnpjValido(c: string) {
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  return dv(c.slice(0, 12), p1) === Number(c[12]) && dv(c.slice(0, 13), p2) === Number(c[13])
}

export function formatarDocumento(d: string | null) {
  if (!d) return ''
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  return d
}
