// Regras do Saldo Livre, sem dependência de navegador (testadas no Node).
// Valores sempre em centavos (inteiros) para não ter erro de ponto flutuante.

/** "1.234,56" | "1234.56" | "12" -> centavos (inteiro). Lança erro se inválido. */
export function paraCentavos(texto) {
  let s = String(texto ?? '').trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
  if (!s) throw new Error('Digite um valor.');
  if (s.includes(',')) {
    if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$|^\d+,\d{1,2}$/.test(s)) throw new Error('Valor inválido. Use, por exemplo, 1.234,56.');
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    throw new Error('Valor inválido. Use, por exemplo, 1.234,56.');
  }
  const [int, dec = ''] = s.split('.');
  const c = Number(int) * 100 + Number((dec + '00').slice(0, 2));
  if (!Number.isSafeInteger(c) || c <= 0) throw new Error('O valor precisa ser maior que zero.');
  return c;
}

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const moeda = (centavos) => fmt.format(centavos / 100);

/** "2026-12" a partir de uma data ISO "2026-12-05". */
export const mesDe = (iso) => iso.slice(0, 7);

export function diasNoMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/**
 * Resumo de um mês.
 * lancamentos: [{ id, tipo: 'entrada'|'saida', valor (centavos), descricao, categoria, data: 'AAAA-MM-DD', fixo?: bool }]
 * Lançamentos fixos (salário, aluguel) valem para todos os meses a partir do mês em que foram criados.
 * hoje: 'AAAA-MM-DD' (para calcular quanto sobra por dia).
 */
export function resumoDoMes(lancamentos, mes, hoje) {
  const doMes = lancamentos.filter((l) => (l.fixo ? mesDe(l.data) <= mes : mesDe(l.data) === mes));
  const soma = (fn) => doMes.filter(fn).reduce((t, l) => t + l.valor, 0);
  const entradas = soma((l) => l.tipo === 'entrada');
  const fixas = soma((l) => l.tipo === 'saida' && l.fixo);
  const variaveis = soma((l) => l.tipo === 'saida' && !l.fixo);
  const livre = entradas - fixas - variaveis;

  const total = diasNoMes(mes);
  let diasRestantes;
  if (mesDe(hoje) === mes) diasRestantes = total - Number(hoje.slice(8, 10)) + 1;
  else if (mesDe(hoje) < mes) diasRestantes = total;
  else diasRestantes = 0;
  const porDia = diasRestantes > 0 && livre > 0 ? Math.floor(livre / diasRestantes) : 0;

  const porCategoria = {};
  for (const l of doMes) if (l.tipo === 'saida') porCategoria[l.categoria] = (porCategoria[l.categoria] || 0) + l.valor;

  return { entradas, fixas, variaveis, livre, diasRestantes, porDia, porCategoria, lancamentos: doMes };
}

/** Soma um mês a "AAAA-MM". */
export function somarMes(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** CSV com ; (abre direto no Excel em português). */
export function paraCsv(lancamentos) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const linhas = [['data', 'tipo', 'descricao', 'categoria', 'valor', 'fixo'].join(';')];
  for (const l of [...lancamentos].sort((x, y) => x.data.localeCompare(y.data))) {
    linhas.push([l.data, l.tipo, esc(l.descricao), esc(l.categoria), (l.valor / 100).toFixed(2).replace('.', ','), l.fixo ? 'sim' : 'nao'].join(';'));
  }
  return linhas.join('\n');
}

/** Valida um backup importado. Retorna a lista limpa ou lança erro. */
export function validarBackup(dados) {
  const lista = Array.isArray(dados) ? dados : dados?.lancamentos;
  if (!Array.isArray(lista)) throw new Error('Arquivo sem lançamentos.');
  return lista.map((l, i) => {
    const ok = l && ['entrada', 'saida'].includes(l.tipo) && Number.isSafeInteger(l.valor) && l.valor > 0 &&
      /^\d{4}-\d{2}-\d{2}$/.test(l.data) && typeof l.descricao === 'string';
    if (!ok) throw new Error(`Lançamento ${i + 1} inválido.`);
    return { id: String(l.id || `${Date.now()}-${i}`), tipo: l.tipo, valor: l.valor, descricao: l.descricao.slice(0, 80),
      categoria: String(l.categoria || 'Outros').slice(0, 30), data: l.data, fixo: Boolean(l.fixo) };
  });
}
