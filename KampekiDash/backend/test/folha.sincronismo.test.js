// `folha.listar()` precisa reler o catálogo de categorias antes de filtrar.
//
// Regressão de um bug achado durante a validação manual da 1.9 Fase 1: o filtro
// de `listar()` é `exigeTag`, que consulta o catálogo EM MEMÓRIA, e cada processo
// tem o seu (a VM e o backend embutido de cada desktop). Sem o sincronismo, um
// custo numa categoria de folha criada em OUTRO processo era silenciosamente
// descartado — o Dash Folha, a página Folha e a Análise por Período mostravam
// totais menores que a realidade, sem erro nenhum na tela.
//
// O teste simula exatamente isso: o catálogo em memória começa SEM a categoria
// nova (como num processo que subiu antes de ela existir), mas a aba CATEGORIA
// já a tem. Se `listar()` não sincronizar, a linha não volta.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const abas = {};
const leituras = [];

function reset() {
  Object.assign(abas, { FOLHA: [], CUSTOS: [], CATEGORIA: [] });
  leituras.length = 0;
}

// O dublê precisa expor TODO o contrato de sheets.js que a cadeia de imports
// usa — `folha.js` importa `categoria.js`, que usa mais primitivas que a folha.
// Export faltando aqui vira SyntaxError na instanciação do módulo, não falha de
// asserção.
mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects(tab) {
      leituras.push(tab);
      return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
    },
    async appendRow() {},
    async appendRows() {},
    async updateRowByUuid() {},
    async deleteRowByUuid() {},
    async updateCellsByUuid() {},
    // O marcador de semeadura já existe: assim `carregar()` não semearia nada se
    // fosse chamado. A listagem usa `sincronizar()`, que não encosta nisto.
    async getCellValue() { return 'SEMEADO_V190'; },
    async setCellValue() {},
  },
});

// `tagExiste` encostaria na aba TAG; a listagem não usa, mas o módulo importa.
mock.module('../src/services/tag.js', {
  namedExports: { async tagExiste() { return true; } },
});

const folha = await import('../src/services/folha.js');
const { setCategoriasDinamicas } = await import('../src/utils/switch-categoria.js');

const custo = (uuid, categoria, total, tag = '') => ({
  UUID: uuid,
  MES_ANO: '10/2026',
  MES_NUM: 10,
  ANO: 2026,
  CATEGORIA: categoria,
  ITEM: 'ITEM ' + uuid,
  VALOR_TOTAL: total,
  TAG: tag,
  FORNECEDOR: 'FORN',
});

const linhaCat = (nome, comportamento, grupo = 'Folha') => ({
  UUID: 'cat-' + nome, CATEGORIA: nome, COMPORTAMENTO: comportamento, GRUPO: grupo, ATIVO: 'SIM',
});

beforeEach(() => {
  reset();
  setCategoriasDinamicas([]);
});

describe('folha.listar() relê o catálogo antes de filtrar', () => {
  test('custo em categoria de folha CRIADA EM OUTRO PROCESSO aparece na folha', async () => {
    // A aba já tem a categoria nova…
    abas.CATEGORIA = [
      linhaCat('FOLHA CANOAS', 'folha'),
      linhaCat('FOLHA POA PRESENCIAL', 'folha'),
    ];
    // …mas o catálogo em memória deste processo não a conhece.
    setCategoriasDinamicas([linhaCat('FOLHA CANOAS', 'folha')]);
    abas.CUSTOS = [custo('c1', 'FOLHA POA PRESENCIAL', 1500, 'COZINHA')];

    const r = await folha.listar();
    assert.equal(r.length, 1, 'o custo da categoria nova deveria estar na folha');
    assert.equal(r[0].VALOR, 1500);
    assert.equal(r[0].TAG, 'COZINHA');
    assert.equal(r[0].CATEGORIA, 'FOLHA POA PRESENCIAL');
    assert.ok(leituras.includes('CATEGORIA'), 'listar() deveria ter lido a aba CATEGORIA');
  });

  test('o valor não some do total — é o que o bug fazia em silêncio', async () => {
    abas.CATEGORIA = [linhaCat('FOLHA CANOAS', 'folha'), linhaCat('FOLHA POA PRESENCIAL', 'folha')];
    setCategoriasDinamicas([linhaCat('FOLHA CANOAS', 'folha')]);
    abas.CUSTOS = [
      custo('c1', 'FOLHA CANOAS', 1000),
      custo('c2', 'FOLHA POA PRESENCIAL', 500),
    ];
    const total = (await folha.listar()).reduce((s, l) => s + Number(l.VALOR), 0);
    assert.equal(total, 1500, 'sem o sincronismo o total viria 1000 e ninguém perceberia');
  });

  test('categoria de CUSTO continua fora da folha', async () => {
    abas.CATEGORIA = [linhaCat('CMV', 'custo', 'CMV'), linhaCat('FOLHA CANOAS', 'folha')];
    abas.CUSTOS = [custo('c1', 'CMV', 300), custo('c2', 'FOLHA CANOAS', 700)];
    const r = await folha.listar();
    assert.equal(r.length, 1);
    assert.equal(r[0].CATEGORIA, 'FOLHA CANOAS');
  });

  test('categoria que DEIXOU de ser folha em outro processo sai da folha', async () => {
    // O espelho do primeiro caso, e igualmente silencioso: o total viria inflado.
    abas.CATEGORIA = [linhaCat('FOLHA TELE', 'custo', 'Despesas')];
    setCategoriasDinamicas([linhaCat('FOLHA TELE', 'folha')]);
    abas.CUSTOS = [custo('c1', 'FOLHA TELE', 900)];
    assert.equal((await folha.listar()).length, 0);
  });

  test('lançamentos manuais da aba FOLHA entram sempre, sem passar pelo filtro', async () => {
    abas.CATEGORIA = [linhaCat('FOLHA CANOAS', 'folha')];
    abas.FOLHA = [{
      UUID: 'f1', MES_ANO: '10/2026', MES_NUM: 10, ANO: 2026,
      TAG: 'ADM', ITEM_FOLHA: 'PRO-LABORE', VALOR: 2000, OBSERVACAO: '',
    }];
    const r = await folha.listar();
    assert.equal(r.length, 1);
    assert.equal(r[0]._origem, 'folha');
  });

  test('falha ao ler a aba CATEGORIA não derruba a listagem', async () => {
    // `sincronizar()` engole o erro e preserva o catálogo atual — melhor um
    // catálogo um pouco velho que uma tela de folha vazia.
    setCategoriasDinamicas([linhaCat('FOLHA CANOAS', 'folha')]);
    abas.CUSTOS = [custo('c1', 'FOLHA CANOAS', 400)];
    delete abas.CATEGORIA; // getObjects devolve [] -> catálogo preservado
    const r = await folha.listar();
    assert.equal(r.length, 1, 'deveria continuar listando pelo catálogo em memória');
  });
});
