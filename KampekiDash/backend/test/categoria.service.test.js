// services/categoria.js exercitado contra dublês da camada de planilha.
//
// Mesma técnica das baterias da 1.7.1/1.8.0 descritas no brief — a diferença é
// que esta vive NO REPOSITÓRIO e pode ser rodada de novo. O `.env` de
// desenvolvimento está com a chave revogada desde 26/07, então a escrita real na
// planilha continua sem ser exercitada; o que se prova aqui é a REGRA: o que o
// serviço decide gravar, em que abas e quantas vezes.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

// --- Dublê da planilha ------------------------------------------------------
// Guarda as abas em memória e registra cada escrita, para as asserções poderem
// falar sobre o NÚMERO de leituras/escritas, não só sobre o resultado.
const abas = {};
const chamadas = [];
let celulas = {};

function reset() {
  for (const k of Object.keys(abas)) delete abas[k];
  Object.assign(abas, {
    CATEGORIA: [],
    SUBCATEGORIA: [],
    ITENS: [],
    CUSTOS: [],
  });
  chamadas.length = 0;
  celulas = {};
}

const dubleSheets = {
  async getObjects(tab) {
    chamadas.push({ op: 'getObjects', tab });
    return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
  },
  async appendRow(tab, row) {
    chamadas.push({ op: 'appendRow', tab });
    abas[tab].push(linhaParaObjeto(tab, row));
  },
  async appendRows(tab, rows) {
    chamadas.push({ op: 'appendRows', tab, n: rows.length });
    for (const r of rows) abas[tab].push(linhaParaObjeto(tab, r));
  },
  async updateRowByUuid(tab, uuid, row) {
    chamadas.push({ op: 'updateRowByUuid', tab });
    const i = abas[tab].findIndex((o) => o.UUID === uuid);
    if (i < 0) throw new Error(`uuid ${uuid} não encontrado em ${tab}`);
    abas[tab][i] = linhaParaObjeto(tab, row);
  },
  async deleteRowByUuid(tab, uuid) {
    chamadas.push({ op: 'deleteRowByUuid', tab });
    abas[tab] = abas[tab].filter((o) => o.UUID !== uuid);
  },
  async updateCellsByUuid(tab, updates) {
    chamadas.push({ op: 'updateCellsByUuid', tab, n: updates.length });
    for (const { uuid, field, value } of updates) {
      const alvo = abas[tab].find((o) => o.UUID === uuid);
      if (alvo) alvo[field] = value;
    }
  },
  async getCellValue(a1) {
    chamadas.push({ op: 'getCellValue', a1 });
    return celulas[a1] ?? '';
  },
  async setCellValue(a1, v) {
    chamadas.push({ op: 'setCellValue', a1 });
    celulas[a1] = v;
  },
};

const COLUNAS = {
  CATEGORIA: ['UUID', 'CATEGORIA', 'COMPORTAMENTO', 'GRUPO', 'ATIVO'],
  SUBCATEGORIA: ['UUID', 'SUB_CATEGORIA', 'CATEGORIA'],
  ITENS: ['UUID', 'DESCRICAO_ITEM', 'SUB_CATEGORIA', 'CATEGORIA', 'TAG'],
};
function linhaParaObjeto(tab, row) {
  const cols = COLUNAS[tab] || [];
  return Object.fromEntries(cols.map((c, i) => [c, row[i] ?? '']));
}

mock.module('../src/services/sheets.js', { namedExports: dubleSheets });

const categoria = await import('../src/services/categoria.js');
const { exigeTag, grupoDeCategoria, setCategoriasDinamicas } = await import('../src/utils/switch-categoria.js');

const escritas = () => chamadas.filter((c) => c.op !== 'getObjects' && c.op !== 'getCellValue');
const porAba = (tab, op) => chamadas.filter((c) => c.tab === tab && c.op === op);

// Atalhos para montar cenários.
const cat = (nome, comportamento, grupo, ativo = 'SIM') => ({
  UUID: `cat-${nome}`, CATEGORIA: nome, COMPORTAMENTO: comportamento, GRUPO: grupo, ATIVO: ativo,
});
const item = (uuid, sub, categoriaNome, tag = '') => ({
  UUID: uuid, DESCRICAO_ITEM: uuid, SUB_CATEGORIA: sub, CATEGORIA: categoriaNome, TAG: tag,
});
const custo = (uuid, categoriaNome, total, tag = '') => ({
  UUID: uuid, CATEGORIA: categoriaNome, SUB_CATEGORIA: 'SUB', VALOR_TOTAL: total, TAG: tag,
});

beforeEach(() => {
  reset();
  setCategoriasDinamicas([]);
});

describe('semeadura — roda uma vez e nunca ressuscita o que foi excluído', () => {
  test('primeira carga semeia as 6 categorias do código e grava o marcador', async () => {
    await categoria.carregar();
    assert.equal(abas.CATEGORIA.length, 6);
    assert.equal(celulas['CATEGORIA!A2'], 'SEMEADO_V190');
    const nomes = abas.CATEGORIA.map((c) => c.CATEGORIA).sort();
    assert.deepEqual(nomes, [
      'CMV', 'DESPESA ADMINISTRATIVA', 'DISTRIBUIÇÃO DE LUCRO',
      'FOLHA CANOAS', 'FOLHA POA', 'FOLHA TELE',
    ]);
  });

  test('a semente também recolhe categoria que só existe NOS DADOS', async () => {
    // Até a 1.8.3 a aplicação não deixava criar categoria nova, mas nada impedia
    // alguém de digitar uma direto na planilha, que é aberta no dia a dia.
    // Semear só o código deixaria essa categoria fora dos selects e dos filtros.
    abas.CUSTOS.push(custo('c1', 'CATEGORIA DIGITADA NA MAO', 100));
    abas.ITENS.push(item('i1', 'SUB', 'OUTRA DA PLANILHA'));
    await categoria.carregar();
    const nomes = abas.CATEGORIA.map((c) => c.CATEGORIA);
    assert.ok(nomes.includes('CATEGORIA DIGITADA NA MAO'));
    assert.ok(nomes.includes('OUTRA DA PLANILHA'));
    assert.equal(abas.CATEGORIA.length, 8);
  });

  test('categoria desconhecida com nome de folha é semeada como folha', async () => {
    abas.CUSTOS.push(custo('c1', 'FOLHA GRAMADO', 100));
    await categoria.carregar();
    const nova = abas.CATEGORIA.find((c) => c.CATEGORIA === 'FOLHA GRAMADO');
    assert.equal(nova.COMPORTAMENTO, 'folha');
    assert.equal(nova.GRUPO, 'Folha');
  });

  test('categoria desconhecida de custo vai para Outros, não para um grupo adivinhado', async () => {
    // Adivinhar CMV ou Despesas erraria calado e mudaria um gráfico. "Outros" é
    // visível na tela de gestão e pede correção.
    abas.CUSTOS.push(custo('c1', 'INVESTIMENTO', 100));
    await categoria.carregar();
    assert.equal(abas.CATEGORIA.find((c) => c.CATEGORIA === 'INVESTIMENTO').GRUPO, 'Outros');
  });

  test('com o marcador gravado, a segunda carga NÃO semeia nada', async () => {
    await categoria.carregar();
    const depoisDaPrimeira = abas.CATEGORIA.length;
    chamadas.length = 0;
    await categoria.carregar();
    assert.equal(abas.CATEGORIA.length, depoisDaPrimeira);
    assert.equal(escritas().length, 0, 'a segunda carga não deveria escrever nada');
  });

  test('categoria EXCLUÍDA pelo usuário não volta no próximo boot', async () => {
    // É o bug que o marcador existe para evitar, e que a 1.4.1 já tinha pago
    // para aprender nas subcategorias.
    await categoria.carregar();
    abas.CATEGORIA = abas.CATEGORIA.filter((c) => c.CATEGORIA !== 'FOLHA TELE');
    await categoria.carregar();
    const nomes = abas.CATEGORIA.map((c) => c.CATEGORIA);
    assert.ok(!nomes.includes('FOLHA TELE'), 'FOLHA TELE ressuscitou');
  });

  test('falha de leitura não derruba o boot e cai no fallback do código', async () => {
    const original = dubleSheets.getObjects;
    dubleSheets.getObjects = async () => { throw new Error('429 do Google'); };
    try {
      await categoria.carregar(); // não deve lançar
      assert.equal(exigeTag('FOLHA CANOAS'), true, 'fallback da semente deveria valer');
    } finally {
      dubleSheets.getObjects = original;
    }
  });
});

describe('criar', () => {
  beforeEach(async () => { await categoria.carregar(); });

  test('categoria nova de folha passa a exigir TAG em todo o sistema', async () => {
    await categoria.criar({ CATEGORIA: 'folha poa presencial', COMPORTAMENTO: 'folha', GRUPO: 'Folha' });
    // O catálogo em memória é realimentado, então o `exigeTag` que custos.js,
    // itens.js, recorrentes.js e folha.js chamam já vê a categoria nova.
    assert.equal(exigeTag('FOLHA POA PRESENCIAL'), true);
    assert.equal(grupoDeCategoria('FOLHA POA PRESENCIAL'), 'Folha');
  });

  test('o nome é normalizado para maiúsculas', async () => {
    const r = await categoria.criar({ CATEGORIA: '  investimento  ', COMPORTAMENTO: 'custo', GRUPO: 'Despesas' });
    assert.equal(r.CATEGORIA, 'INVESTIMENTO');
  });

  test('nome repetido é recusado', async () => {
    await assert.rejects(
      () => categoria.criar({ CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV' }),
      /já cadastrada/i,
    );
  });

  test('grupo é obrigatório (decisão da 1.9)', async () => {
    await assert.rejects(
      () => categoria.criar({ CATEGORIA: 'NOVA', COMPORTAMENTO: 'custo' }),
      /Grupo é obrigatório/i,
    );
  });

  test('grupo inválido é recusado em vez de virar Outros em silêncio', async () => {
    await assert.rejects(
      () => categoria.criar({ CATEGORIA: 'NOVA', COMPORTAMENTO: 'custo', GRUPO: 'Inventado' }),
      /Grupo inválido/i,
    );
  });

  test('nome vazio é recusado', async () => {
    await assert.rejects(
      () => categoria.criar({ CATEGORIA: '   ', COMPORTAMENTO: 'custo', GRUPO: 'CMV' }),
      /obrigatória/i,
    );
  });
});

describe('impacto — a prévia que a tela mostra antes de salvar', () => {
  beforeEach(async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV'), cat('FOLHA CANOAS', 'folha', 'Folha')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.SUBCATEGORIA = [{ UUID: 's1', SUB_CATEGORIA: 'PEIXES', CATEGORIA: 'CMV' }];
    abas.ITENS = [item('i1', 'PEIXES', 'CMV'), item('i2', 'PEIXES', 'CMV')];
    abas.CUSTOS = [custo('c1', 'CMV', 100), custo('c2', 'CMV', 50.5), custo('c3', 'FOLHA CANOAS', 999, 'COZINHA')];
    await categoria.carregar();
  });

  test('conta o uso nas três abas e soma o valor', async () => {
    const i = await categoria.impacto({ CATEGORIA: 'CMV' });
    assert.equal(i.subcategorias, 1);
    assert.equal(i.itens, 2);
    assert.equal(i.custos, 2);
    assert.equal(i.valorCustos, 150.5);
  });

  test('custo → folha: diz quantos lançamentos ficarão SEM TAG', async () => {
    const i = await categoria.impacto({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha' });
    assert.equal(i.mudaComportamento, true);
    assert.equal(i.custosSemTag, 2, 'nenhum custo de CMV tem tag, logo os 2 ficam sem');
    assert.equal(i.itensSemTag, 2);
    assert.equal(i.valorEntraNaFolha, 150.5);
    assert.equal(i.valorSaiDaFolha, 0);
  });

  test('folha → custo: diz quanto valor SAI da Folha e quantas tags se perdem', async () => {
    const i = await categoria.impacto({ CATEGORIA: 'FOLHA CANOAS', NOVO_COMPORTAMENTO: 'custo' });
    assert.equal(i.valorSaiDaFolha, 999);
    assert.equal(i.tagsLimpas, 1);
    assert.equal(i.custosSemTag, 0);
  });

  test('sem troca de comportamento, os números de reinterpretação são zero', async () => {
    const i = await categoria.impacto({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'custo' });
    assert.equal(i.mudaComportamento, false);
    assert.equal(i.custosSemTag, 0);
    assert.equal(i.tagsLimpas, 0);
    assert.equal(i.valorEntraNaFolha, 0);
  });

  test('não grava nada — é prévia', async () => {
    chamadas.length = 0;
    await categoria.impacto({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha' });
    assert.equal(escritas().length, 0);
  });

  test('valor em texto pt-BR na planilha ainda soma certo', async () => {
    abas.CUSTOS = [custo('c1', 'CMV', '1.234,56')];
    const i = await categoria.impacto({ CATEGORIA: 'CMV' });
    assert.equal(i.valorCustos, 1234.56);
  });
});

describe('editar — a trava de confirmação', () => {
  beforeEach(async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV'), cat('VAZIA', 'custo', 'Outros')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.ITENS = [item('i1', 'PEIXES', 'CMV')];
    abas.CUSTOS = [custo('c1', 'CMV', 100)];
    await categoria.carregar();
  });

  test('trocar comportamento de categoria EM USO é recusado sem confirmação', async () => {
    await assert.rejects(
      () => categoria.editar({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha' }),
      (e) => {
        assert.equal(e.code, 'CONFIRMACAO_NECESSARIA');
        // O erro carrega o impacto: é o que a tela usa para mostrar números em
        // vez de um "tem certeza?" vazio.
        assert.equal(e.impacto.custos, 1);
        assert.equal(e.impacto.custosSemTag, 1);
        return true;
      },
    );
  });

  test('a recusa não grava nada', async () => {
    chamadas.length = 0;
    await categoria.editar({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha' }).catch(() => {});
    assert.equal(escritas().length, 0);
    assert.equal(exigeTag('CMV'), false, 'o comportamento não deveria ter mudado');
  });

  test('com confirmado:true a troca é aplicada', async () => {
    const r = await categoria.editar({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha', confirmado: true });
    assert.equal(r.comportamentoAlterado, true);
    assert.equal(exigeTag('CMV'), true);
  });

  test('categoria SEM uso troca de comportamento sem pedir confirmação', async () => {
    // Não há passado para reinterpretar, então a pergunta seria ruído.
    const r = await categoria.editar({ CATEGORIA: 'VAZIA', NOVO_COMPORTAMENTO: 'folha' });
    assert.equal(r.COMPORTAMENTO, 'folha');
    assert.equal(exigeTag('VAZIA'), true);
  });

  test('mudar só o GRUPO não pede confirmação (não reinterpreta nada)', async () => {
    const r = await categoria.editar({ CATEGORIA: 'CMV', NOVO_GRUPO: 'Despesas' });
    assert.equal(r.GRUPO, 'Despesas');
    assert.equal(grupoDeCategoria('CMV'), 'Despesas');
    assert.equal(r.comportamentoAlterado, false);
  });
});

describe('editar — cascata da renomeação', () => {
  beforeEach(async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.SUBCATEGORIA = [
      { UUID: 's1', SUB_CATEGORIA: 'PEIXES', CATEGORIA: 'CMV' },
      { UUID: 's2', SUB_CATEGORIA: 'OUTRA', CATEGORIA: 'DESPESA ADMINISTRATIVA' },
    ];
    abas.ITENS = [item('i1', 'PEIXES', 'CMV'), item('i2', 'OUTRA', 'DESPESA ADMINISTRATIVA')];
    abas.CUSTOS = [custo('c1', 'CMV', 10), custo('c2', 'CMV', 20), custo('c3', 'DESPESA ADMINISTRATIVA', 30)];
    await categoria.carregar();
  });

  test('renomear propaga para SUBCATEGORIA, ITENS e CUSTOS', async () => {
    const r = await categoria.editar({ CATEGORIA: 'CMV', NOVO_NOME: 'CUSTO DA MERCADORIA' });
    assert.equal(r.renomeada, true);
    assert.equal(r.subcategorias, 1);
    assert.equal(r.itens, 1);
    assert.equal(r.custos, 2);
    assert.equal(abas.SUBCATEGORIA.find((s) => s.UUID === 's1').CATEGORIA, 'CUSTO DA MERCADORIA');
    assert.equal(abas.ITENS.find((i) => i.UUID === 'i1').CATEGORIA, 'CUSTO DA MERCADORIA');
    assert.equal(abas.CUSTOS.find((c) => c.UUID === 'c1').CATEGORIA, 'CUSTO DA MERCADORIA');
  });

  test('quem NÃO era da categoria fica intacto', async () => {
    await categoria.editar({ CATEGORIA: 'CMV', NOVO_NOME: 'CUSTO DA MERCADORIA' });
    assert.equal(abas.SUBCATEGORIA.find((s) => s.UUID === 's2').CATEGORIA, 'DESPESA ADMINISTRATIVA');
    assert.equal(abas.CUSTOS.find((c) => c.UUID === 'c3').CATEGORIA, 'DESPESA ADMINISTRATIVA');
  });

  test('uma escrita por aba, não uma por linha', async () => {
    chamadas.length = 0;
    await categoria.editar({ CATEGORIA: 'CMV', NOVO_NOME: 'NOVO NOME' });
    for (const tab of ['SUBCATEGORIA', 'ITENS', 'CUSTOS']) {
      assert.equal(porAba(tab, 'updateCellsByUuid').length, 1, `${tab} deveria ter 1 escrita`);
    }
  });

  test('renomear para um nome que já existe é recusado', async () => {
    abas.CATEGORIA.push(cat('OUTRA CAT', 'custo', 'Outros'));
    await categoria.carregar();
    await assert.rejects(
      () => categoria.editar({ CATEGORIA: 'CMV', NOVO_NOME: 'outra cat' }),
      /já existe uma categoria/i,
    );
  });

  test('salvar sem mudar nada não dispara cascata nenhuma', async () => {
    chamadas.length = 0;
    const r = await categoria.editar({ CATEGORIA: 'CMV', NOVO_NOME: 'CMV', NOVO_GRUPO: 'CMV' });
    assert.equal(r.renomeada, false);
    // Só a linha da própria aba CATEGORIA é reescrita; as outras três, não.
    assert.equal(chamadas.filter((c) => c.op === 'updateCellsByUuid').length, 0);
  });

  test('categoria inexistente é recusada', async () => {
    await assert.rejects(
      () => categoria.editar({ CATEGORIA: 'NAO EXISTE', NOVO_GRUPO: 'CMV' }),
      /não encontrada/i,
    );
  });
});

describe('editar — folha → custo limpa a TAG', () => {
  beforeEach(async () => {
    abas.CATEGORIA = [cat('FOLHA CANOAS', 'folha', 'Folha')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.ITENS = [item('i1', 'FGTS', 'FOLHA CANOAS', 'COZINHA')];
    abas.CUSTOS = [
      custo('c1', 'FOLHA CANOAS', 10, 'COZINHA'),
      custo('c2', 'FOLHA CANOAS', 20, ''), // já sem tag
    ];
    await categoria.carregar();
  });

  test('a tag é apagada em ITENS e CUSTOS, como ao mover subcategoria para fora da folha', async () => {
    await categoria.editar({
      CATEGORIA: 'FOLHA CANOAS', NOVO_COMPORTAMENTO: 'custo', confirmado: true,
    });
    assert.equal(abas.ITENS.find((i) => i.UUID === 'i1').TAG, '');
    assert.equal(abas.CUSTOS.find((c) => c.UUID === 'c1').TAG, '');
  });

  test('custo → folha NÃO inventa tag nenhuma', async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV')];
    abas.ITENS = [item('i1', 'PEIXES', 'CMV')];
    abas.CUSTOS = [custo('c1', 'CMV', 10)];
    await categoria.carregar();
    await categoria.editar({ CATEGORIA: 'CMV', NOVO_COMPORTAMENTO: 'folha', confirmado: true });
    // Ficam em branco de propósito — é o que a tela avisa que vai acontecer, e o
    // que a edição em massa de Tag resolve depois.
    assert.equal(abas.CUSTOS.find((c) => c.UUID === 'c1').TAG, '');
  });

  test('a cascata roda mesmo quando NENHUM item casa — só custos', async () => {
    // Regressão do bug corrigido junto nesta versão: o espelho desta função em
    // subcategoria.js tinha um `if (it.n)` sem corpo antes do return, e devolvia
    // `undefined` nesse caso exato, estourando no destructuring de quem chamou.
    abas.ITENS = [];
    const r = await categoria.editar({
      CATEGORIA: 'FOLHA CANOAS', NOVO_COMPORTAMENTO: 'custo', confirmado: true,
    });
    assert.equal(r.itens, 0);
    assert.equal(r.custos, 2);
    assert.equal(abas.CUSTOS.find((c) => c.UUID === 'c1').TAG, '');
  });
});

describe('ATIVO e remover — nada é apagado quando há histórico', () => {
  beforeEach(async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV'), cat('VAZIA', 'custo', 'Outros')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.CUSTOS = [custo('c1', 'CMV', 100)];
    await categoria.carregar();
  });

  test('desativar tira dos selects mas o comportamento continua resolvendo', async () => {
    await categoria.definirAtivo({ CATEGORIA: 'CMV', ATIVO: false });
    assert.ok(!categoria.nomes().includes('CMV'), 'deveria sair dos selects');
    assert.equal(grupoDeCategoria('CMV'), 'CMV', 'o histórico não pode mudar de grupo');
  });

  test('reativar devolve ao select', async () => {
    await categoria.definirAtivo({ CATEGORIA: 'CMV', ATIVO: false });
    await categoria.definirAtivo({ CATEGORIA: 'CMV', ATIVO: true });
    assert.ok(categoria.nomes().includes('CMV'));
  });

  test('excluir categoria EM USO é recusado e orienta a desativar', async () => {
    await assert.rejects(
      () => categoria.remover({ CATEGORIA: 'CMV' }),
      (e) => {
        assert.equal(e.code, 'CATEGORIA_EM_USO');
        assert.match(e.message, /Desative/i);
        return true;
      },
    );
    assert.ok(abas.CATEGORIA.some((c) => c.CATEGORIA === 'CMV'), 'não deveria ter sido apagada');
  });

  test('excluir categoria sem uso funciona', async () => {
    await categoria.remover({ CATEGORIA: 'VAZIA' });
    assert.ok(!abas.CATEGORIA.some((c) => c.CATEGORIA === 'VAZIA'));
  });

  test('uma subcategoria pendurada já basta para barrar a exclusão', async () => {
    abas.SUBCATEGORIA = [{ UUID: 's1', SUB_CATEGORIA: 'X', CATEGORIA: 'VAZIA' }];
    await assert.rejects(() => categoria.remover({ CATEGORIA: 'VAZIA' }), /em uso/i);
  });
});

describe('listarGestao — o que a tela mostra', () => {
  test('traz contagem de uso, a flag de sistema e inclui as desativadas', async () => {
    abas.CATEGORIA = [cat('CMV', 'custo', 'CMV'), cat('INVENTADA', 'custo', 'Outros', 'NAO')];
    celulas['CATEGORIA!A2'] = 'SEMEADO_V190';
    abas.SUBCATEGORIA = [{ UUID: 's1', SUB_CATEGORIA: 'PEIXES', CATEGORIA: 'CMV' }];
    abas.ITENS = [item('i1', 'PEIXES', 'CMV')];
    abas.CUSTOS = [custo('c1', 'CMV', 10), custo('c2', 'CMV', 20)];
    await categoria.carregar();

    const g = await categoria.listarGestao();
    const cmv = g.find((c) => c.CATEGORIA === 'CMV');
    assert.equal(cmv.subcategorias, 1);
    assert.equal(cmv.itens, 1);
    assert.equal(cmv.custos, 2);
    assert.equal(cmv.doSistema, true, 'CMV vem da semente do código');

    const inventada = g.find((c) => c.CATEGORIA === 'INVENTADA');
    assert.equal(inventada.ATIVO, false, 'a desativada tem de aparecer na gestão');
    assert.equal(inventada.doSistema, false);
    assert.equal(inventada.custos, 0);
  });
});
