import { paraCentavos, moeda, resumoDoMes, somarMes, paraCsv, validarBackup, diasNoMes } from './calc.js';

const CHAVE = 'saldo-livre:v1';
const $ = (id) => document.getElementById(id);

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function carregar() {
  try { return validarBackup(JSON.parse(localStorage.getItem(CHAVE) || '[]')); } catch { return []; }
}
let salvo = true;
function guardar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(lancamentos)); salvo = true; } catch { salvo = false; }
}

let lancamentos = carregar();
let mes = hojeIso().slice(0, 7);

// "dezembro de 2026" (minúsculo, para usar no meio da frase)
const mesPorExtenso = (m) => {
  const [a, n] = m.split('-').map(Number);
  return new Date(a, n - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};
// "Dezembro de 2026" (para o título)
const nomeMes = (m) => {
  const t = mesPorExtenso(m);
  return t.charAt(0).toUpperCase() + t.slice(1);
};

function render() {
  const hoje = hojeIso();
  const r = resumoDoMes(lancamentos, mes, hoje);
  $('mes-nome').textContent = nomeMes(mes);

  const frase = $('frase');
  const ultimoDia = `${diasNoMes(mes)}/${mes.slice(5)}`;
  frase.classList.toggle('negativo', r.livre < 0);
  if (!r.entradas && !r.fixas && !r.variaveis) {
    frase.innerHTML = 'Lance o que entrou este mês e veja quanto sobra.';
    $('por-dia').textContent = '';
  } else if (r.livre >= 0) {
    frase.innerHTML = `${r.diasRestantes > 0 ? 'Você ainda pode gastar' : 'Sobrou'} <strong>${moeda(r.livre)}</strong> ${r.diasRestantes > 0 ? `até ${ultimoDia}` : 'neste mês'}`;
    $('por-dia').textContent = r.diasRestantes > 0
      ? `Dá ${moeda(r.porDia)} por dia nos ${r.diasRestantes} ${r.diasRestantes === 1 ? 'dia que falta' : 'dias que faltam'}.`
      : '';
  } else {
    frase.innerHTML = `Os gastos passaram a renda em <strong>${moeda(-r.livre)}</strong>`;
    $('por-dia').textContent = 'Veja no extrato o que dá para cortar ou adiar.';
  }

  // Régua: quanto da renda foi para contas fixas, gastos e o que ainda está livre
  const base = Math.max(r.entradas, r.fixas + r.variaveis, 1);
  const pct = (v) => `${(Math.max(v, 0) / base) * 100}%`;
  const regua = $('regua');
  regua.innerHTML = `<span class="r-fixas" style="flex-basis:${pct(r.fixas)}"></span><span class="r-var" style="flex-basis:${pct(r.variaveis)}"></span><span class="r-livre" style="flex-basis:${pct(r.livre)}"></span>`;
  regua.setAttribute('aria-label', `Contas fixas ${moeda(r.fixas)}, gastos ${moeda(r.variaveis)}, livre ${moeda(Math.max(r.livre, 0))}`);

  $('t-entradas').textContent = moeda(r.entradas);
  $('t-fixas').textContent = moeda(r.fixas);
  $('t-variaveis').textContent = moeda(r.variaveis);

  // Categorias (maiores gastos primeiro)
  const cats = Object.entries(r.porCategoria).sort((a, b) => b[1] - a[1]);
  $('cats').replaceChildren(...cats.map(([c, v]) => {
    const s = document.createElement('span'); s.textContent = `${c} ${moeda(v)}`; return s;
  }));
  const todas = [...new Set(['Comida', 'Casa', 'Transporte', 'Saúde', 'Lazer', 'Renda', ...lancamentos.map((l) => l.categoria)])];
  $('categorias').replaceChildren(...todas.map((c) => Object.assign(document.createElement('option'), { value: c })));

  // Extrato
  const itens = [...r.lancamentos].sort((a, b) => (b.fixo === a.fixo ? b.data.localeCompare(a.data) : a.fixo ? -1 : 1));
  $('lista').replaceChildren(...itens.map((l) => {
    const li = document.createElement('li');
    const dia = document.createElement('span'); dia.className = 'dia'; dia.textContent = l.fixo ? 'fixo' : l.data.slice(8, 10);
    const desc = document.createElement('span'); desc.className = 'desc';
    const b = document.createElement('b'); b.textContent = l.descricao;
    const sm = document.createElement('small'); sm.textContent = l.fixo ? `${l.categoria}, todo mês desde ${mesPorExtenso(l.data.slice(0, 7))}` : l.categoria;
    desc.append(b, sm);
    const v = document.createElement('span'); v.className = `v ${l.tipo}`; v.textContent = `${l.tipo === 'entrada' ? '+' : '−'} ${moeda(l.valor)}`;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '×';
    x.setAttribute('aria-label', `Apagar ${l.descricao}`);
    x.addEventListener('click', () => {
      const msg = l.fixo ? `Apagar "${l.descricao}"? Ele sai de todos os meses.` : `Apagar "${l.descricao}"?`;
      if (confirm(msg)) { lancamentos = lancamentos.filter((y) => y.id !== l.id); guardar(); render(); }
    });
    li.append(dia, desc, v, x);
    return li;
  }));
  $('vazio').hidden = itens.length > 0;
  $('aviso-dados').textContent = salvo ? '' : 'Este navegador não deixou guardar os dados (janela anônima?). Baixe uma cópia antes de fechar.';
}

// Formulário
const form = $('novo');
const dataPadrao = () => (mes === hojeIso().slice(0, 7) ? hojeIso() : `${mes}-01`);
$('f-data').value = dataPadrao();

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const erro = $('erro');
  try {
    const valor = paraCentavos($('f-valor').value);
    const descricao = $('f-desc').value.trim();
    if (!descricao) throw new Error('Diga com o que foi, por exemplo "Feira".');
    const data = $('f-data').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Escolha a data.');
    const tipo = form.tipo.value;
    lancamentos.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      tipo, valor, descricao,
      categoria: $('f-cat').value.trim() || (tipo === 'entrada' ? 'Renda' : 'Outros'),
      data, fixo: $('f-fixo').checked,
    });
    guardar();
    erro.textContent = '';
    form.reset();
    $('f-data').value = data;
    mes = data.slice(0, 7);
    render();
    $('f-valor').focus();
  } catch (err) {
    erro.textContent = err.message;
  }
});

$('mes-ant').addEventListener('click', () => { mes = somarMes(mes, -1); $('f-data').value = dataPadrao(); render(); });
$('mes-prox').addEventListener('click', () => { mes = somarMes(mes, 1); $('f-data').value = dataPadrao(); render(); });

// Dados
function baixar(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('b-json').addEventListener('click', () => baixar(`saldo-livre-${hojeIso()}.json`, JSON.stringify({ app: 'saldo-livre', versao: 1, lancamentos }, null, 2), 'application/json'));
$('b-csv').addEventListener('click', () => baixar(`saldo-livre-${hojeIso()}.csv`, '﻿' + paraCsv(lancamentos), 'text/csv'));
$('b-import').addEventListener('change', async (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  try {
    const novos = validarBackup(JSON.parse(await arq.text()));
    if (confirm(`Restaurar ${novos.length} lançamentos? Os dados atuais deste navegador serão substituídos.`)) {
      lancamentos = novos; guardar(); render();
      $('aviso-dados').textContent = `${novos.length} lançamentos restaurados.`;
    }
  } catch (err) {
    $('aviso-dados').textContent = `Não foi possível restaurar: ${err.message}`;
  }
  e.target.value = '';
});
$('b-apagar').addEventListener('click', () => {
  if (confirm('Apagar todos os lançamentos deste navegador? Isso não tem volta.')) { lancamentos = []; guardar(); render(); }
});

render();
