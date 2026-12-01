import test from 'node:test';
import assert from 'node:assert/strict';
import { paraCentavos, resumoDoMes, diasNoMes, somarMes, paraCsv, validarBackup, moeda } from '../calc.js';

test('paraCentavos aceita formatos brasileiros', () => {
  assert.equal(paraCentavos('1.234,56'), 123456);
  assert.equal(paraCentavos('R$ 10,5'), 1050);
  assert.equal(paraCentavos('12'), 1200);
  assert.equal(paraCentavos('1.500'), 150000);
  assert.equal(paraCentavos('19.99'), 1999);
  for (const ruim of ['', 'abc', '1,234', '0', '-5', '1.2.3']) assert.throws(() => paraCentavos(ruim), Error, ruim);
});

test('diasNoMes e somarMes', () => {
  assert.equal(diasNoMes('2026-02'), 28);
  assert.equal(diasNoMes('2028-02'), 29);
  assert.equal(diasNoMes('2026-12'), 31);
  assert.equal(somarMes('2026-12', 1), '2027-01');
  assert.equal(somarMes('2026-01', -1), '2025-12');
});

const L = [
  { id: '1', tipo: 'entrada', valor: 300000, descricao: 'Salário', categoria: 'Renda', data: '2026-11-05', fixo: true },
  { id: '2', tipo: 'saida', valor: 90000, descricao: 'Aluguel', categoria: 'Casa', data: '2026-11-10', fixo: true },
  { id: '3', tipo: 'saida', valor: 15000, descricao: 'Feira', categoria: 'Comida', data: '2026-12-02' },
  { id: '4', tipo: 'saida', valor: 5000, descricao: 'Feira', categoria: 'Comida', data: '2026-11-20' },
];

test('fixos valem a partir do mês de criação; variáveis só no próprio mês', () => {
  const dez = resumoDoMes(L, '2026-12', '2026-12-01');
  assert.equal(dez.entradas, 300000);
  assert.equal(dez.fixas, 90000);
  assert.equal(dez.variaveis, 15000);
  assert.equal(dez.livre, 195000);
  assert.equal(dez.diasRestantes, 31);
  assert.equal(dez.porDia, Math.floor(195000 / 31));
  assert.deepEqual(dez.porCategoria, { Casa: 90000, Comida: 15000 });
  const out = resumoDoMes(L, '2026-10', '2026-12-01');
  assert.equal(out.entradas, 0);
  assert.equal(out.diasRestantes, 0);
});

test('saldo negativo não gera valor por dia', () => {
  const r = resumoDoMes([{ id: 'x', tipo: 'saida', valor: 100, descricao: 'a', categoria: 'b', data: '2026-12-01' }], '2026-12', '2026-12-31');
  assert.equal(r.livre, -100);
  assert.equal(r.porDia, 0);
  assert.equal(r.diasRestantes, 1);
});

test('CSV com ; e valor com vírgula', () => {
  const csv = paraCsv([{ ...L[2], descricao: 'Feira "do bairro"' }]);
  assert.equal(csv.split('\n')[1], '2026-12-02;saida;"Feira ""do bairro""";"Comida";150,00;nao');
});

test('validarBackup recusa dados quebrados', () => {
  assert.equal(validarBackup({ lancamentos: L }).length, 4);
  assert.throws(() => validarBackup({}), Error);
  assert.throws(() => validarBackup([{ tipo: 'saida', valor: 1.5, data: '2026-12-01', descricao: 'x' }]), Error);
});

test('moeda em real', () => {
  assert.equal(moeda(123456).replace(/\s/g, ' '), 'R$ 1.234,56');
});
