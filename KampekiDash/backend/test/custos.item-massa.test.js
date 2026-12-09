// Edição em massa do ITEM (v1.9.1).
//
// O que está sob teste não é "gravar uma coluna": é a COERÊNCIA do lançamento.
// Em CUSTOS o item é texto (ITEM) e a classificação é COPIADA do cadastro na
// hora do lançamento (ver montarLinha). Trocar só o nome deixaria o custo com o
// item de um lado e a categoria/subcategoria de outro — e aí o Dash de Custos
// soma no grupo errado sem nenhum erro na tela.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const abas = {};
const escritas = []; // { tab, field, uuids, value }

function reset() {
  Object.assign(abas, { CUSTOS: [], ITENS: [] });
  escritas.length = 0;
}

// O dublê expõe TODO o contrato de sheets.js que a cadeia de imports de
// custos.js usa (itens, fornecedor, tag, subcategoria, categoria) — export
// faltando aqui vira SyntaxError na instanciação, não falha de asserção.
mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects(tab) {
      return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
    },
    async updateColumnForUuids(tab, field, uuids, value) {
      escritas.push({ tab, field, uuids: [...uuids], value });
      const alvo = new Set(uuids);
      let n = 0;
      for (const o of abas[tab] || []) {
        if (alvo.has(o.UUID)) { o[field] = value; n += 1; }
      }
      return n;
    },
    async deleteRowsByUuid(tab, uuids) {
      const alvo = new Set(uuids);
      const antes = (abas[tab] || []).length;
      abas[tab] = (abas[tab] || []).filter((o) => !alvo.has(o.UUID));
      return antes - abas[tab].length;
    },
    async appendRow() {},
    async appendRows() {},
    async updateRowByUuid() {},
    async deleteRowByUuid() {},
    async updateCellsByUuid() {},
    async getCellValue() { return 'SEMEADO_V190'; },
    async setCellValue() {},
  },
});

mock.module('../src/services/tag.js', {
  namedExports: { async tagExiste() { return true; } },
});
// A sincronização de subcategorias não tem papel aqui: a classificação vem do
// item destino, não do mapa.
mock.module('../src/services/subcategoria.js', {
  namedExports: { async sincronizar() {} },
});

const custos = await import('../src/services/custos.js');

const custo = (uuid, item, sub, cat, tag = '') => ({
  UUID: uuid,
  DATA_NOTA: '05/10/2026',
  NUM_NOTA: '1',
  MES_ANO: '10/2026',
  FORNECEDOR: 'FORN',
  ITEM: item,
  SUB_CATEGORIA: sub,
  CATEGORIA: cat,
  QTD: 1,
  VALOR_UNIT: 10,
  VALOR_TOTAL: 10,
  TAG: tag,
});

const item = (uuid, desc, sub, cat) => ({
  UUID: uuid, DESCRICAO_ITEM: desc, SUB_CATEGORIA: sub, CATEGORIA: cat,
});

describe('edição em massa do ITEM', () => {
  beforeEach(reset);

  test('aponta os lançamentos para o item destino e leva a classificação dele', async () => {
    abas.ITENS = [
      item('i1', 'AZEITE E.V. 500ML', '', ''),            // o nome torto da importação
      item('i2', 'AZEITE EXTRA VIRGEM 500ML', 'MERCEARIA', 'CMV'),
    ];
    abas.CUSTOS = [
      custo('c1', 'AZEITE E.V. 500ML', '', ''),
      custo('c2', 'AZEITE E.V. 500ML', '', ''),
    ];

    const r = await custos.atualizarEmMassa({
      uuids: ['c1', 'c2'], campo: 'ITEM', valor: 'AZEITE EXTRA VIRGEM 500ML',
    });

    assert.equal(r.atualizados, 2);
    assert.equal(r.ITEM, 'AZEITE EXTRA VIRGEM 500ML');
    for (const c of abas.CUSTOS) {
      assert.equal(c.ITEM, 'AZEITE EXTRA VIRGEM 500ML');
      assert.equal(c.SUB_CATEGORIA, 'MERCEARIA', 'custo ficaria com item e classificação divergentes');
      assert.equal(c.CATEGORIA, 'CMV');
    }
  });

  test('grava a descrição do CADASTRO, não o texto digitado', async () => {
    abas.ITENS = [item('i2', 'AZEITE EXTRA VIRGEM 500ML', 'MERCEARIA', 'CMV')];
    abas.CUSTOS = [custo('c1', 'OUTRO', '', '')];

    await custos.atualizarEmMassa({
      uuids: ['c1'], campo: 'ITEM', valor: '  azeite extra virgem 500ml  ',
    });

    assert.equal(abas.CUSTOS[0].ITEM, 'AZEITE EXTRA VIRGEM 500ML');
  });

  test('item inexistente é recusado — a operação não cria item', async () => {
    abas.ITENS = [item('i2', 'AZEITE EXTRA VIRGEM 500ML', 'MERCEARIA', 'CMV')];
    abas.CUSTOS = [custo('c1', 'OUTRO', '', '')];

    await assert.rejects(
      () => custos.atualizarEmMassa({ uuids: ['c1'], campo: 'ITEM', valor: 'AZEITE NOVO' }),
      /não cadastrado/i,
    );
    assert.equal(escritas.length, 0, 'não pode ter gravado nada antes de recusar');
  });

  test('item vazio é recusado', async () => {
    abas.CUSTOS = [custo('c1', 'OUTRO', '', '')];
    await assert.rejects(
      () => custos.atualizarEmMassa({ uuids: ['c1'], campo: 'ITEM', valor: '' }),
      /obrigatório/i,
    );
  });

  test('a TAG do lançamento é preservada — ela é do lançamento, não do item', async () => {
    abas.ITENS = [
      item('i1', 'FOLHA ERRADA', '', ''),
      item('i2', 'SALARIOS', 'FOLHA', 'FOLHA CANOAS'),
    ];
    abas.CUSTOS = [custo('c1', 'FOLHA ERRADA', '', '', 'ADM')];

    await custos.atualizarEmMassa({ uuids: ['c1'], campo: 'ITEM', valor: 'SALARIOS' });

    assert.equal(abas.CUSTOS[0].TAG, 'ADM');
    assert.ok(
      !escritas.some((e) => e.field === 'TAG'),
      'a edição de item não deve encostar na coluna TAG',
    );
  });

  test('o item antigo "a classificar" que ficou sem lançamento sai do cadastro', async () => {
    abas.ITENS = [
      item('i1', 'AZEITE E.V. 500ML', '', ''),
      item('i2', 'AZEITE EXTRA VIRGEM 500ML', 'MERCEARIA', 'CMV'),
    ];
    abas.CUSTOS = [custo('c1', 'AZEITE E.V. 500ML', '', '')];

    const r = await custos.atualizarEmMassa({
      uuids: ['c1'], campo: 'ITEM', valor: 'AZEITE EXTRA VIRGEM 500ML',
    });

    assert.equal(r.itensRemovidos, 1);
    assert.deepEqual(abas.ITENS.map((i) => i.UUID), ['i2']);
  });

  test('item antigo JÁ CLASSIFICADO nunca é removido, mesmo sem lançamento', async () => {
    // Classificação é curadoria do usuário: o item fica no cadastro à espera do
    // próximo lançamento.
    abas.ITENS = [
      item('i1', 'AZEITE ANTIGO', 'MERCEARIA', 'CMV'),
      item('i2', 'AZEITE EXTRA VIRGEM 500ML', 'MERCEARIA', 'CMV'),
    ];
    abas.CUSTOS = [custo('c1', 'AZEITE ANTIGO', 'MERCEARIA', 'CMV')];

    const r = await custos.atualizarEmMassa({
      uuids: ['c1'], campo: 'ITEM', valor: 'AZEITE EXTRA VIRGEM 500ML',
    });

    assert.equal(r.itensRemovidos, 0);
    assert.equal(abas.ITENS.length, 2);
  });

  test('campo fora da lista continua recusado', async () => {
    await assert.rejects(
      () => custos.atualizarEmMassa({ uuids: ['c1'], campo: 'DATA_NOTA', valor: '01/01/2026' }),
      /não permitido/i,
    );
  });
});
