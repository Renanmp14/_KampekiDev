// Conferência de notas (v1.9 Fase 2).
//
// O que mais importa aqui é a detecção de "alterada após a validação": um visto
// que continua verde depois de a nota mudar é um controle que MENTE, e um
// controle que mente é pior que nenhum. Metade das asserções é sobre isso.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const abas = {};
const chamadas = [];

function reset() {
  Object.assign(abas, { CUSTOS: [], NOTAS_VALIDACAO: [] });
  chamadas.length = 0;
}

const COLS_VAL = [
  'UUID', 'CHAVE_NOTA', 'FORNECEDOR', 'NUM_NOTA', 'DATA_NOTA',
  'VALIDADO_POR', 'VALIDADO_EM', 'TOTAL_NA_VALIDACAO', 'LINHAS_NA_VALIDACAO',
];

mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects(tab) {
      chamadas.push({ op: 'getObjects', tab });
      return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
    },
    async appendRows(tab, rows) {
      chamadas.push({ op: 'appendRows', tab, n: rows.length });
      for (const r of rows) {
        abas[tab].push(Object.fromEntries(COLS_VAL.map((c, i) => [c, r[i] ?? ''])));
      }
    },
    async deleteRowsByUuid(tab, uuids) {
      chamadas.push({ op: 'deleteRowsByUuid', tab, n: uuids.length });
      abas[tab] = abas[tab].filter((o) => !uuids.includes(o.UUID));
    },
    async appendRow() {},
    async updateRowByUuid() {},
    async deleteRowByUuid() {},
  },
});

const notas = await import('../src/services/notas.js');
const { chaveNota, PLACEHOLDER } = await import('../src/utils/nota-chave.js');

const escritas = () => chamadas.filter((c) => c.op !== 'getObjects');

// Lançamento de custo (linha crua da planilha).
const custo = (uuid, { forn = 'DISTRIBUIDORA', num: n = '114238', data = '14/10/2026', item = 'ITEM', total = 100, nfe = '', sub = 'PRODUTO ORIENTAL', cat = 'CMV', tag = '' } = {}) => ({
  UUID: uuid, FORNECEDOR: forn, NUM_NOTA: n, DATA_NOTA: data, ITEM: item,
  SUB_CATEGORIA: sub, CATEGORIA: cat, TAG: tag, MES_ANO: '10/2026',
  QTD: 1, VALOR_UNIT: total, VALOR_TOTAL: total, CHAVE_NFE: nfe,
});

beforeEach(reset);

describe('a chave da nota — o espelho com o frontend', () => {
  test('a chave da NF-e vence quando existe', () => {
    assert.equal(chaveNota({ CHAVE_NFE: 'abc123', FORNECEDOR: 'X', NUM_NOTA: '1', DATA_NOTA: '01/01/2026' }), 'abc123');
  });

  test('sem NF-e, é fornecedor|numero|data', () => {
    assert.equal(
      chaveNota({ FORNECEDOR: 'HORTIFRUTI', NUM_NOTA: '77410', DATA_NOTA: '02/10/2026' }),
      'HORTIFRUTI|77410|02/10/2026',
    );
  });

  test('🔴 campo vazio usa o MESMO placeholder do frontend', () => {
    // `frontend/src/utils/notas.js` troca vazio por "—" ANTES de montar a chave
    // (normalizarLinhas). Se os dois lados divergirem, a mesma nota ganha duas
    // identidades e o visto "desaparece" sem erro na tela.
    assert.equal(PLACEHOLDER, '—');
    assert.equal(
      chaveNota({ FORNECEDOR: 'HORTIFRUTI', NUM_NOTA: '', DATA_NOTA: '02/10/2026' }),
      `HORTIFRUTI|${PLACEHOLDER}|02/10/2026`,
    );
  });

  test('espaços não geram chave diferente', () => {
    assert.equal(
      chaveNota({ FORNECEDOR: '  X  ', NUM_NOTA: ' 1 ', DATA_NOTA: ' 01/01/2026 ' }),
      'X|1|01/01/2026',
    );
  });
});

describe('agrupar', () => {
  test('linhas da mesma nota colapsam numa nota só, somando o total', () => {
    const r = notas.agrupar([
      custo('c1', { item: 'SHOYU', total: 340.8 }),
      custo('c2', { item: 'ALGA', total: 848 }),
    ]);
    assert.equal(r.length, 1);
    assert.equal(r[0].linhas.length, 2);
    assert.equal(r[0].total, 1188.8);
  });

  test('notas diferentes não se misturam', () => {
    const r = notas.agrupar([
      custo('c1', { num: '1' }),
      custo('c2', { num: '2' }),
    ]);
    assert.equal(r.length, 2);
  });

  test('decisão 5: lançamento SEM número entra, agrupado por fornecedor + data', () => {
    const r = notas.agrupar([
      custo('c1', { num: '', forn: 'MANUAL', total: 50 }),
      custo('c2', { num: '', forn: 'MANUAL', total: 70 }),
    ]);
    assert.equal(r.length, 1, 'as duas linhas são a mesma "nota sem número"');
    assert.equal(r[0].total, 120);
    assert.equal(r[0].numNota, PLACEHOLDER);
  });

  test('mesmo fornecedor sem número em DATAS diferentes são notas distintas', () => {
    const r = notas.agrupar([
      custo('c1', { num: '', forn: 'MANUAL', data: '01/10/2026' }),
      custo('c2', { num: '', forn: 'MANUAL', data: '02/10/2026' }),
    ]);
    assert.equal(r.length, 2);
  });

  test('o total em texto pt-BR na planilha soma certo', () => {
    const r = notas.agrupar([custo('c1', { total: '1.234,56' })]);
    assert.equal(r[0].total, 1234.56);
  });

  test('reconciliação: somar as notas reproduz a soma dos lançamentos', () => {
    const base = [
      custo('c1', { num: '1', total: 10.11 }),
      custo('c2', { num: '1', total: 20.22 }),
      custo('c3', { num: '2', total: 30.33 }),
      custo('c4', { num: '', forn: 'M', total: 40.44 }),
    ];
    const somaNotas = notas.agrupar(base).reduce((s, n) => s + n.total, 0);
    assert.equal(Math.round(somaNotas * 100) / 100, 101.1);
    assert.equal(notas.agrupar(base).reduce((s, n) => s + n.linhas.length, 0), 4);
  });
});

describe('situação — pendente, validada, alterada', () => {
  beforeEach(() => {
    abas.CUSTOS = [custo('c1', { total: 100 }), custo('c2', { total: 200 })];
  });

  test('sem visto, a nota é pendente', async () => {
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'pendente');
  });

  test('com visto e nada mudado, é validada — com quem e quando', async () => {
    await notas.validar({ chaves: [chaveNota(abas.CUSTOS[0])], por: 'ana@kampeki.com' });
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'validada');
    assert.equal(n.validadoPor, 'ana@kampeki.com');
    assert.ok(n.validadoEm);
  });

  test('🔴 valor corrigido depois do visto → ALTERADA', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS[1].VALOR_TOTAL = 250; // alguém corrigiu o valor
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'alterada');
    assert.equal(n.mudouTotal, true);
    assert.equal(n.mudouLinhas, false);
    assert.equal(n.totalNaValidacao, 300, 'o total do momento do visto fica registrado');
  });

  test('🔴 linha EXCLUÍDA depois do visto → ALTERADA', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS.pop();
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'alterada');
    assert.equal(n.mudouLinhas, true);
  });

  test('🔴 linha NOVA no mesmo número depois do visto → ALTERADA', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS.push(custo('c3', { item: 'EXTRA', total: 5 }));
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'alterada');
    assert.equal(n.mudouLinhas, true);
    assert.equal(n.mudouTotal, true);
  });

  test('duas linhas trocadas que mantêm o total E a contagem ficam "validada"', async () => {
    // Limite honesto da detecção, registrado: ela compara total e número de
    // linhas, não o conteúdo item a item. Trocar 100+200 por 150+150 passa.
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS[0].VALOR_TOTAL = 150;
    abas.CUSTOS[1].VALOR_TOTAL = 150;
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'validada');
  });

  test('ruído de centavo NÃO marca como alterada', async () => {
    // Um alerta que dispara sozinho é tão ruim quanto um que não dispara.
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS[0].VALOR_TOTAL = 100.001;
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'validada');
  });

  test('diferença de um centavo SIM marca como alterada', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS[0].VALOR_TOTAL = 100.01;
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'alterada');
  });

  test('revalidar tira o alerta de alterada', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com' });
    abas.CUSTOS[0].VALOR_TOTAL = 500;
    assert.equal((await notas.listar())[0].situacao, 'alterada');
    // "Olhei de novo, agora está certo." Sem isto, uma nota corrigida ficaria
    // marcada como alterada para sempre.
    const r = await notas.validar({ chaves: [chave], por: 'bruno@kampeki.com' });
    assert.equal(r.revalidadas, 1);
    const [n] = await notas.listar();
    assert.equal(n.situacao, 'validada');
    assert.equal(n.validadoPor, 'bruno@kampeki.com');
    assert.equal(abas.NOTAS_VALIDACAO.length, 1, 'não deveria ter duplicado a linha');
  });
});

describe('validar', () => {
  beforeEach(() => {
    abas.CUSTOS = [
      custo('c1', { num: '1', total: 10 }),
      custo('c2', { num: '2', total: 20 }),
      custo('c3', { num: '3', total: 30 }),
    ];
  });

  test('o total e a contagem são CALCULADOS AQUI, não aceitos do cliente', async () => {
    // É o que mantém a detecção de "alterada" honesta: um cliente com dado velho
    // não consegue registrar números errados.
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave], por: 'ana@kampeki.com', total: 99999, linhas: 42 });
    const gravada = abas.NOTAS_VALIDACAO[0];
    assert.equal(Number(gravada.TOTAL_NA_VALIDACAO), 10);
    assert.equal(Number(gravada.LINHAS_NA_VALIDACAO), 1);
  });

  test('valida em LOTE numa escrita só', async () => {
    const chaves = abas.CUSTOS.map(chaveNota);
    const r = await notas.validar({ chaves, por: 'ana@kampeki.com' });
    assert.equal(r.validadas, 3);
    assert.equal(chamadas.filter((c) => c.op === 'appendRows').length, 1, 'uma escrita para o lote');
    assert.equal(abas.NOTAS_VALIDACAO.length, 3);
  });

  test('chave repetida no pedido não grava duas vezes', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    await notas.validar({ chaves: [chave, chave, chave], por: 'ana@kampeki.com' });
    assert.equal(abas.NOTAS_VALIDACAO.length, 1);
  });

  test('o visto registra quem validou — não é anônimo', async () => {
    await notas.validar({ chaves: [chaveNota(abas.CUSTOS[0])], por: 'ana@kampeki.com' });
    assert.equal(abas.NOTAS_VALIDACAO[0].VALIDADO_POR, 'ana@kampeki.com');
  });

  test('lista vazia é recusada', async () => {
    await assert.rejects(() => notas.validar({ chaves: [] }), /ao menos uma nota/i);
  });

  test('chave que não existe mais nos lançamentos é reportada, não gravada', async () => {
    const r = await notas.validar({
      chaves: [chaveNota(abas.CUSTOS[0]), 'NOTA|QUE|NAO|EXISTE'],
      por: 'ana@kampeki.com',
    });
    assert.equal(r.validadas, 1);
    assert.deepEqual(r.inexistentes, ['NOTA|QUE|NAO|EXISTE']);
    assert.equal(abas.NOTAS_VALIDACAO.length, 1);
  });

  test('se NENHUMA chave existe, recusa e não grava nada', async () => {
    await assert.rejects(
      () => notas.validar({ chaves: ['a', 'b'], por: 'ana@kampeki.com' }),
      /existe mais nos lançamentos/i,
    );
    assert.equal(escritas().length, 0);
  });
});

describe('invalidar — decisão 4: não guarda histórico', () => {
  beforeEach(async () => {
    abas.CUSTOS = [custo('c1', { num: '1', total: 10 }), custo('c2', { num: '2', total: 20 })];
    await notas.validar({ chaves: abas.CUSTOS.map(chaveNota), por: 'ana@kampeki.com' });
  });

  test('desmarcar APAGA a linha da validação', async () => {
    const chave = chaveNota(abas.CUSTOS[0]);
    const r = await notas.invalidar({ chaves: [chave] });
    assert.equal(r.invalidadas, 1);
    assert.equal(abas.NOTAS_VALIDACAO.length, 1, 'só a outra deveria sobrar');
    assert.equal((await notas.listar()).find((n) => n.chave === chave).situacao, 'pendente');
  });

  test('desmarca em lote', async () => {
    const r = await notas.invalidar({ chaves: abas.CUSTOS.map(chaveNota) });
    assert.equal(r.invalidadas, 2);
    assert.equal(abas.NOTAS_VALIDACAO.length, 0);
  });

  test('desmarcar o que não estava marcado não é erro', async () => {
    const r = await notas.invalidar({ chaves: ['NAO|ESTAVA|MARCADA'] });
    assert.equal(r.invalidadas, 0);
  });

  test('lista vazia é recusada', async () => {
    await assert.rejects(() => notas.invalidar({ chaves: [] }), /ao menos uma nota/i);
  });
});

describe('listar', () => {
  test('ordena por data, mais recente primeiro', async () => {
    abas.CUSTOS = [
      custo('c1', { num: '1', data: '02/10/2026' }),
      custo('c2', { num: '2', data: '14/10/2026' }),
      custo('c3', { num: '3', data: '12/10/2026' }),
    ];
    const r = await notas.listar();
    assert.deepEqual(r.map((n) => n.dataNota), ['14/10/2026', '12/10/2026', '02/10/2026']);
  });

  test('devolve as linhas da nota, para o detalhe e os filtros', async () => {
    abas.CUSTOS = [
      custo('c1', { item: 'SHOYU', sub: 'PRODUTO ORIENTAL', cat: 'CMV' }),
      custo('c2', { item: 'ALGA', sub: 'PRODUTO ORIENTAL', cat: 'CMV' }),
    ];
    const [n] = await notas.listar();
    assert.equal(n.linhas.length, 2);
    assert.deepEqual(n.linhas.map((l) => l.item).sort(), ['ALGA', 'SHOYU']);
    assert.equal(n.linhas[0].categoria, 'CMV');
  });

  test('base vazia devolve lista vazia, não erro', async () => {
    assert.deepEqual(await notas.listar(), []);
  });

  test('falha ao ler a aba de validação não derruba a listagem', async () => {
    abas.CUSTOS = [custo('c1')];
    delete abas.NOTAS_VALIDACAO;
    const r = await notas.listar();
    assert.equal(r.length, 1);
    assert.equal(r[0].situacao, 'pendente');
  });
});
