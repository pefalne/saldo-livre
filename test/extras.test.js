import test from 'node:test';
import assert from 'node:assert/strict';
import { contasDoMes, comprometidoNoMes, vencimentoNoMes, mesesAte, situacaoMeta, validarExtras } from '../calc.js';

const contas = [
  { id: 'a', nome: 'Luz', valor: 18000, dia: 10, desde: '2026-11', pagas: ['2026-11'] },
  { id: 'b', nome: 'Água', valor: 9000, dia: 5, desde: '2026-12', pagas: [] },
  { id: 'c', nome: 'Cartão', valor: 50000, dia: 31, desde: '2026-12', pagas: ['2026-12'] },
];

test('contas do mês: situação e ordem por vencimento', () => {
  const dez = contasDoMes(contas, '2026-12', '2026-12-07');
  assert.deepEqual(dez.map((c) => [c.nome, c.situacao, c.vencimento]), [
    ['Água', 'atrasada', '2026-12-05'], ['Luz', 'aberta', '2026-12-10'], ['Cartão', 'paga', '2026-12-31'],
  ]);
  assert.equal(contasDoMes(contas, '2026-11', '2026-12-07').length, 1); // só a Luz já existia
  assert.equal(comprometidoNoMes(contas, '2026-12', '2026-12-07'), 27000);
});

test('dia 31 vira o último dia do mês', () => {
  assert.equal(vencimentoNoMes({ dia: 31 }, '2027-02'), '2027-02-28');
  assert.equal(vencimentoNoMes({ dia: 31 }, '2028-02'), '2028-02-29');
});

test('metas: quanto guardar por mês', () => {
  assert.equal(mesesAte('2027-06', '2026-12-01'), 7);
  assert.equal(mesesAte('2026-12', '2026-12-20'), 1);
  const s = situacaoMeta({ alvo: 400000, guardado: 50000, prazo: '2027-06' }, '2026-12-01');
  assert.deepEqual(s, { falta: 350000, pct: 12, concluida: false, atrasada: false, meses: 7, porMes: 50000 });
  const atrasada = situacaoMeta({ alvo: 1000, guardado: 0, prazo: '2026-10' }, '2026-12-01');
  assert.equal(atrasada.atrasada, true);
  assert.equal(atrasada.porMes, 1000);
  assert.equal(situacaoMeta({ alvo: 1000, guardado: 1500, prazo: '2026-10' }, '2026-12-01').concluida, true);
});

test('backup de contas e metas', () => {
  assert.equal(validarExtras({ contas, metas: [] }).contas.length, 3);
  assert.deepEqual(validarExtras({}), { contas: [], metas: [] });
  assert.throws(() => validarExtras({ contas: [{ nome: 'x', valor: 10, dia: 40, desde: '2026-12' }] }));
  assert.throws(() => validarExtras({ metas: [{ nome: 'x', alvo: 10, guardado: -1, prazo: '2026-12' }] }));
});
