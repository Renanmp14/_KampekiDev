// A folha que nasce de CUSTO tem de carregar a NOTA de origem (v1.9.1).
//
// O Cruzamento Tag × Categoria do Dash Folha passou a abrir "as notas que fazem
// parte" da linha/célula clicada. Isso só é possível porque `custoParaFolha`
// repassa os campos da nota; se o mapeamento parar de repassá-los, o drill não
// quebra com erro — ele abre uma dialog de notas vazias ou sem número, que é o
// tipo de regressão que passa batida.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const abas = {};

function reset() {
  Object.assign(abas, { FOLHA: [], CUSTOS: [], CATEGORIA: [] });
}

mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects(tab) {
      return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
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

const folha = await import('../src/services/folha.js');

const linhaCat = (nome, comportamento, grupo = 'Folha') => ({
  UUID: 'cat-' + nome, CATEGORIA: nome, COMPORTAMENTO: comportamento, GRUPO: grupo, ATIVO: 'SIM',
});

describe('folha.listar() repassa a nota de origem', () => {
  beforeEach(reset);

  test('custo de folha chega com nota, item, qtd e unitário', async () => {
    abas.CATEGORIA = [linhaCat('FOLHA CANOAS', 'folha')];
    abas.CUSTOS = [{
      UUID: 'c1',
      DATA_NOTA: '05/10/2026',
      NUM_NOTA: '1234',
      CHAVE_NFE: '4321',
      MES_ANO: '10/2026',
      MES_NUM: 10,
      ANO: 2026,
      FORNECEDOR: 'CONTABILIDADE LTDA',
      ITEM: 'SALARIOS',
      SUB_CATEGORIA: 'FOLHA',
      CATEGORIA: 'FOLHA CANOAS',
      QTD: 1,
      VALOR_UNIT: 3000,
      VALOR_TOTAL: 3000,
      TAG: 'ADM',
    }];

    const [r] = await folha.listar();
    assert.equal(r.DATA_NOTA, '05/10/2026');
    assert.equal(r.NUM_NOTA, '1234');
    assert.equal(r.CHAVE_NFE, '4321');
    assert.equal(r.ITEM, 'SALARIOS');
    assert.equal(r.SUB_CATEGORIA, 'FOLHA');
    assert.equal(r.QTD, 1);
    assert.equal(r.VALOR_UNIT, 3000);
    assert.equal(r.VALOR_TOTAL, 3000);
    // O contrato antigo continua valendo — é o que os dashboards somam.
    assert.equal(r.VALOR, 3000);
    assert.equal(r.ITEM_FOLHA, 'SALARIOS');
    assert.equal(r._origem, 'custo');
  });

  test('lançamento MANUAL da aba FOLHA segue sem nota (o front o rotula)', async () => {
    abas.CATEGORIA = [linhaCat('FOLHA CANOAS', 'folha')];
    abas.FOLHA = [{
      UUID: 'f1', MES_ANO: '10/2026', MES_NUM: 10, ANO: 2026,
      TAG: 'ADM', ITEM_FOLHA: 'PRO-LABORE', VALOR: 2000, OBSERVACAO: '',
    }];

    const [r] = await folha.listar();
    assert.equal(r._origem, 'folha');
    assert.equal(r.NUM_NOTA, undefined, 'não existe nota para inventar aqui');
    assert.equal(r.VALOR, 2000);
  });
});
