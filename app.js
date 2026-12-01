import { paraCentavos, moeda, resumoDoMes, somarMes, paraCsv, validarBackup, diasNoMes,
  contasDoMes, comprometidoNoMes, situacaoMeta, validarExtras } from './calc.js';

const CHAVE = 'saldo-livre:v1';
const $ = (id) => document.getElementById(id);

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function carregar() {
  try { return validarBackup(JSON.parse(localStorage.getItem(CHAVE) || '[]')); } catch { return []; }
}
const CHAVE_EXTRAS = 'saldo-livre:extras:v1';
function carregarExtras() {
  try { return validarExtras(JSON.parse(localStorage.getItem(CHAVE_EXTRAS) || '{}')); } catch { return { contas: [], metas: [] }; }
}
let salvo = true;
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lancamentos));
    localStorage.setItem(CHAVE_EXTRAS, JSON.stringify({ contas, metas }));
    salvo = true;
  } catch { salvo = false; }
}

let lancamentos = carregar();
let { contas, metas } = carregarExtras();
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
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
  const r0 = resumoDoMes(lancamentos, mes, hoje);
  // Contas ainda não pagas já estão comprometidas: saem do que dá para gastar
  const comprometido = comprometidoNoMes(contas, mes, hoje);
  const livre = r0.livre - comprometido;
  const r = { ...r0, livre, porDia: r0.diasRestantes > 0 && livre > 0 ? Math.floor(livre / r0.diasRestantes) : 0 };
  $('mes-nome').textContent = nomeMes(mes);

  const frase = $('frase');
  const ultimoDia = `${diasNoMes(mes)}/${mes.slice(5)}`;
  frase.classList.toggle('negativo', r.livre < 0);
  if (!r.entradas && !r.fixas && !r.variaveis && !comprometido) {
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
  const base = Math.max(r.entradas, r.fixas + r.variaveis + comprometido, 1);
  const pct = (v) => `${(Math.max(v, 0) / base) * 100}%`;
  const regua = $('regua');
  regua.innerHTML = `<span class="r-fixas" style="flex-basis:${pct(r.fixas)}"></span><span class="r-var" style="flex-basis:${pct(r.variaveis)}"></span><span class="r-contas" style="flex-basis:${pct(comprometido)}"></span><span class="r-livre" style="flex-basis:${pct(r.livre)}"></span>`;
  regua.setAttribute('aria-label', `Contas fixas ${moeda(r.fixas)}, gastos ${moeda(r.variaveis)}, contas a pagar ${moeda(comprometido)}, livre ${moeda(Math.max(r.livre, 0))}`);
  renderContas(hoje);
  renderMetas(hoje);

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

function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

function renderContas(hoje) {
  const lista = contasDoMes(contas, mes, hoje);
  const aPagar = lista.filter((c) => c.situacao !== 'paga');
  $('contas-resumo').textContent = lista.length
    ? (aPagar.length ? `Falta pagar ${moeda(aPagar.reduce((t, c) => t + c.valor, 0))} em ${aPagar.length} ${aPagar.length === 1 ? 'conta' : 'contas'}. Já desconta do que dá para gastar.` : 'Tudo pago neste mês.')
    : 'Cadastre as contas que vencem todo mês para não esquecer nenhuma.';
  $('contas').replaceChildren(...lista.map((c) => {
    const caixa = el('input', { type: 'checkbox', checked: c.situacao === 'paga' });
    caixa.setAttribute('aria-label', `${c.nome} paga`);
    caixa.addEventListener('change', () => marcarConta(c, caixa.checked, hoje));
    const dia = c.vencimento.slice(8, 10) + '/' + c.vencimento.slice(5, 7);
    const nota = c.situacao === 'paga' ? `paga · vencia ${dia}` : c.situacao === 'atrasada' ? `atrasada · venceu ${dia}` : `vence ${dia}`;
    const x = el('button', { type: 'button', className: 'x', textContent: '×' });
    x.setAttribute('aria-label', `Apagar a conta ${c.nome}`);
    x.addEventListener('click', () => {
      if (confirm(`Apagar a conta "${c.nome}" de todos os meses? Os pagamentos já lançados continuam no extrato.`)) {
        contas = contas.filter((y) => y.id !== c.id); guardar(); render();
      }
    });
    return el('li', { className: c.situacao }, caixa, el('span', { className: 'nome' }, el('b', { textContent: c.nome }), el('small', { textContent: nota })),
      el('span', { className: 'v', textContent: moeda(c.valor) }), x);
  }));
}

// Marcar como paga lança o gasto no extrato; desmarcar tira o lançamento.
function marcarConta(c, paga, hoje) {
  const ref = `conta:${c.id}:${mes}`;
  const conta = contas.find((y) => y.id === c.id);
  if (paga) {
    conta.pagas = [...new Set([...(conta.pagas || []), mes])];
    const data = mes === hoje.slice(0, 7) ? hoje : c.vencimento;
    lancamentos.push({ id: novoId(), tipo: 'saida', valor: c.valor, descricao: c.nome, categoria: 'Contas', data, fixo: false, ref });
  } else {
    conta.pagas = (conta.pagas || []).filter((m) => m !== mes);
    lancamentos = lancamentos.filter((l) => l.ref !== ref);
  }
  guardar(); render();
}

function renderMetas(hoje) {
  $('metas').replaceChildren(...metas.map((m) => {
    const guardado = m.guardado + lancamentos.filter((l) => l.ref === `meta:${m.id}`).reduce((t, l) => t + l.valor, 0);
    const s = situacaoMeta({ ...m, guardado }, hoje);
    const prazo = m.prazo.slice(5) + '/' + m.prazo.slice(0, 4);
    const nota = s.concluida ? `meta batida: ${moeda(guardado)} 🎉`
      : s.atrasada ? `prazo (${prazo}) passou · faltam ${moeda(s.falta)}`
      : `${moeda(guardado)} de ${moeda(m.alvo)} · guarde ${moeda(s.porMes)} por mês até ${prazo}`;
    const guardar_ = el('button', { type: 'button', textContent: '+ Guardar' });
    guardar_.setAttribute('aria-label', `Guardar dinheiro na meta ${m.nome}`);
    guardar_.addEventListener('click', () => {
      const t = prompt(`Quanto guardou para "${m.nome}"?`, s.porMes ? (s.porMes / 100).toFixed(2).replace('.', ',') : '');
      if (t == null) return;
      try {
        const valor = paraCentavos(t);
        const data = mes === hoje.slice(0, 7) ? hoje : `${mes}-01`;
        lancamentos.push({ id: novoId(), tipo: 'saida', valor, descricao: `Guardado: ${m.nome}`, categoria: 'Metas', data, fixo: false, ref: `meta:${m.id}` });
        guardar(); render();
      } catch (e) { alert(e.message); }
    });
    const x = el('button', { type: 'button', className: 'x', textContent: '×' });
    x.setAttribute('aria-label', `Apagar a meta ${m.nome}`);
    x.addEventListener('click', () => {
      if (confirm(`Apagar a meta "${m.nome}"? O que você guardou continua no extrato.`)) { metas = metas.filter((y) => y.id !== m.id); guardar(); render(); }
    });
    const barra = el('div', { className: 'barra' }, el('span', { style: `width:${s.pct}%` }));
    barra.setAttribute('role', 'progressbar'); barra.setAttribute('aria-valuenow', String(s.pct)); barra.setAttribute('aria-valuemin', '0'); barra.setAttribute('aria-valuemax', '100');
    barra.setAttribute('aria-label', `${m.nome}: ${s.pct}%`);
    return el('li', { className: 'meta' + (s.atrasada ? ' atrasada' : '') }, el('span', { className: 'nome' }, el('b', { textContent: m.nome }), el('small', { textContent: nota })), guardar_, x, barra);
  }));
}

function formExtra(id, montar) {
  const f = $(id);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const erro = f.querySelector('.erro');
    try {
      montar(new FormData(f));
      guardar(); f.reset(); erro.textContent = ''; f.closest('details').open = false; render();
    } catch (err) { erro.textContent = err.message; }
  });
}
formExtra('f-conta', (d) => {
  const nome = String(d.get('nome')).trim();
  if (!nome) throw new Error('Diga qual é a conta, por exemplo "Luz".');
  const dia = Number(d.get('dia'));
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error('O dia do vencimento vai de 1 a 31.');
  contas.push({ id: novoId(), nome, valor: paraCentavos(d.get('valor')), dia, desde: mes, pagas: [] });
});
formExtra('f-meta', (d) => {
  const nome = String(d.get('nome')).trim();
  if (!nome) throw new Error('Diga para que é a meta, por exemplo "Notebook".');
  const prazo = String(d.get('prazo'));
  if (!/^\d{4}-\d{2}$/.test(prazo)) throw new Error('Escolha até quando.');
  const g = String(d.get('guardado') || '').trim();
  metas.push({ id: novoId(), nome, alvo: paraCentavos(d.get('alvo')), guardado: g ? paraCentavos(g) : 0, prazo });
});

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
$('b-json').addEventListener('click', () => baixar(`saldo-livre-${hojeIso()}.json`, JSON.stringify({ app: 'saldo-livre', versao: 2, lancamentos, contas, metas }, null, 2), 'application/json'));
$('b-csv').addEventListener('click', () => baixar(`saldo-livre-${hojeIso()}.csv`, '﻿' + paraCsv(lancamentos), 'text/csv'));
$('b-import').addEventListener('change', async (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  try {
    const dados = JSON.parse(await arq.text());
    const novos = validarBackup(dados);
    const extras = validarExtras(Array.isArray(dados) ? {} : dados);
    if (confirm(`Restaurar ${novos.length} lançamentos? Os dados atuais deste navegador serão substituídos.`)) {
      lancamentos = novos; contas = extras.contas; metas = extras.metas; guardar(); render();
      $('aviso-dados').textContent = `${novos.length} lançamentos restaurados.`;
    }
  } catch (err) {
    $('aviso-dados').textContent = `Não foi possível restaurar: ${err.message}`;
  }
  e.target.value = '';
});
$('b-apagar').addEventListener('click', () => {
  if (confirm('Apagar todos os lançamentos, contas e metas deste navegador? Isso não tem volta.')) { lancamentos = []; contas = []; metas = []; guardar(); render(); }
});

render();
