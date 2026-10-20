// Catálogo dinâmico de categorias (v1.9).
//
// Primeiro teste do repositório. Até a 1.8.3 toda bateria vivia em pasta
// temporária e era descartada ao fim da sessão — o que significa que nenhuma
// delas podia ser rodada de novo. `exigeTag` é o lugar certo para começar: é o
// eixo de sete comportamentos do sistema (exige TAG no lançamento, o item guarda
// TAG, o recorrente carrega a TAG, mover subcategoria limpa a TAG, e o custo
// vira linha da Folha), e um erro silencioso aqui arrasta lançamentos antigos
// para dentro ou para fora do módulo Folha sem ninguém perceber.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  exigeTag, grupoDeCategoria, listarCategorias, nomesCategorias, categoriaInfo,
  setCategoriasDinamicas, normalizarComportamento, normalizarGrupo,
  categoriasSemente, CATEGORIAS_FOLHA,
} from '../src/utils/switch-categoria.js';

// O catálogo é um módulo com estado em memória (de propósito: `exigeTag` precisa
// ser síncrono). Cada teste parte do zero para não herdar o do anterior.
beforeEach(() => setCategoriasDinamicas([]));

describe('fallback sem a aba CATEGORIA (comportamento da 1.8.3)', () => {
  test('as três folhas de código continuam exigindo TAG', () => {
    for (const cat of CATEGORIAS_FOLHA) {
      assert.equal(exigeTag(cat), true, `${cat} deveria exigir TAG`);
    }
  });

  test('categoria de custo normal não exige TAG', () => {
    assert.equal(exigeTag('CMV'), false);
    assert.equal(exigeTag('DESPESA ADMINISTRATIVA'), false);
    assert.equal(exigeTag('DISTRIBUIÇÃO DE LUCRO'), false);
  });

  test('categoria desconhecida não exige TAG (não inventa folha)', () => {
    assert.equal(exigeTag('CATEGORIA QUE NINGUEM CADASTROU'), false);
  });

  test('vazio, null e undefined não quebram nem exigem TAG', () => {
    for (const v of ['', null, undefined]) assert.equal(exigeTag(v), false);
  });

  test('catálogo vazio devolve a semente do código, não lista vazia', () => {
    // Importa para os selects do frontend: lista vazia deixaria a tela de
    // lançamento sem nenhuma categoria para escolher.
    assert.equal(listarCategorias().length, categoriasSemente.length);
    assert.ok(nomesCategorias().includes('CMV'));
  });

  test('os grupos da semente reproduzem o agrupamento que já existia', () => {
    // Estes são os grupos que utils/agg.js e dash/DashCustos.jsx tinham fixos.
    // Se a semente divergir, um gráfico muda sozinho na subida da 1.9.
    assert.equal(grupoDeCategoria('CMV'), 'CMV');
    assert.equal(grupoDeCategoria('DESPESA ADMINISTRATIVA'), 'Despesas');
    assert.equal(grupoDeCategoria('DISTRIBUIÇÃO DE LUCRO'), 'Despesas');
    assert.equal(grupoDeCategoria('FOLHA CANOAS'), 'Folha');
    assert.equal(grupoDeCategoria('FOLHA POA'), 'Folha');
    assert.equal(grupoDeCategoria('FOLHA TELE'), 'Folha');
  });

  test('categoria fora de qualquer grupo cai em Outros', () => {
    assert.equal(grupoDeCategoria('INEXISTENTE'), 'Outros');
  });
});

describe('catálogo carregado da aba', () => {
  test('categoria nova marcada como folha passa a exigir TAG — o pedido da 1.9', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'FOLHA POA PRESENCIAL', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('FOLHA POA PRESENCIAL'), true);
    assert.equal(grupoDeCategoria('FOLHA POA PRESENCIAL'), 'Folha');
  });

  test('categoria nova de custo normal não exige TAG e soma no grupo escolhido', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'INVESTIMENTO', COMPORTAMENTO: 'custo', GRUPO: 'Despesas', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('INVESTIMENTO'), false);
    assert.equal(grupoDeCategoria('INVESTIMENTO'), 'Despesas');
  });

  test('a aba MANDA sobre o código: uma folha de código virada custo deixa de exigir TAG', () => {
    // É o caso "folha → custo" da tela de categorias. Se o código continuasse
    // ganhando, a troca de comportamento não teria efeito nenhum.
    setCategoriasDinamicas([
      { CATEGORIA: 'FOLHA TELE', COMPORTAMENTO: 'custo', GRUPO: 'Despesas', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('FOLHA TELE'), false);
    assert.equal(grupoDeCategoria('FOLHA TELE'), 'Despesas');
  });

  test('o inverso também: CMV virada folha passa a exigir TAG', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('CMV'), true);
  });

  test('categoria ausente do catálogo carregado ainda cai no fallback do código', () => {
    // Cenário real: a aba existe mas alguém apagou a linha da FOLHA CANOAS à
    // mão. Os custos antigos dela não podem deixar de ser folha em silêncio.
    setCategoriasDinamicas([
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('FOLHA CANOAS'), true);
  });

  test('caixa e espaços não importam na consulta', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'FOLHA NOVA', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
    ]);
    assert.equal(exigeTag('  folha nova  '), true);
    assert.equal(exigeTag('Folha Nova'), true);
  });
});

describe('ATIVO — desativar tira do select sem perder o histórico', () => {
  beforeEach(() => setCategoriasDinamicas([
    { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV', ATIVO: 'SIM' },
    { CATEGORIA: 'FOLHA ANTIGA', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'NAO' },
  ]));

  test('categoria desativada sai da lista dos selects', () => {
    assert.deepEqual(nomesCategorias(), ['CMV']);
  });

  test('mas continua visível para a tela de gestão', () => {
    const nomes = nomesCategorias({ incluirInativas: true });
    assert.deepEqual(nomes.sort(), ['CMV', 'FOLHA ANTIGA']);
  });

  test('e o comportamento dela continua resolvendo — o histórico não muda', () => {
    // Este é o ponto que justifica o teste: se desativar tirasse a categoria da
    // resolução, os custos antigos dela sairiam do módulo Folha de um dia para
    // o outro, exatamente o que "nada é apagado nunca" promete não fazer.
    assert.equal(exigeTag('FOLHA ANTIGA'), true);
    assert.equal(grupoDeCategoria('FOLHA ANTIGA'), 'Folha');
    assert.equal(categoriaInfo('FOLHA ANTIGA').ATIVO, false);
  });

  test('coluna ATIVO em branco conta como ativa', () => {
    // A aba pode ser criada/editada à mão na planilha; um campo vazio não pode
    // esconder a categoria.
    setCategoriasDinamicas([{ CATEGORIA: 'NOVA', COMPORTAMENTO: 'custo', GRUPO: 'CMV' }]);
    assert.deepEqual(nomesCategorias(), ['NOVA']);
  });
});

describe('normalização dos dois campos', () => {
  test('só "folha" liga o comportamento de folha', () => {
    assert.equal(normalizarComportamento('folha'), 'folha');
    assert.equal(normalizarComportamento('FOLHA'), 'folha');
    assert.equal(normalizarComportamento('  Folha '), 'folha');
    assert.equal(normalizarComportamento('custo'), 'custo');
  });

  test('comportamento ilegível vira custo, nunca folha (menor surpresa)', () => {
    // Virar folha por acidente exigiria TAG e arrastaria lançamentos para o
    // módulo Folha; virar custo não reinterpreta nada.
    for (const v of ['', null, undefined, 'qualquer coisa', 'FOLHAS', 'folha de pagamento']) {
      assert.equal(normalizarComportamento(v), 'custo', `"${v}" não deveria virar folha`);
    }
  });

  test('grupo desconhecido vira Outros', () => {
    assert.equal(normalizarGrupo('CMV'), 'CMV');
    assert.equal(normalizarGrupo('despesas'), 'Despesas');
    assert.equal(normalizarGrupo('inexistente'), 'Outros');
    assert.equal(normalizarGrupo(''), 'Outros');
  });
});

describe('reconciliação — nenhuma categoria soma duas vezes nem desaparece', () => {
  test('todo nome do catálogo tem exatamente um grupo', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV', ATIVO: 'SIM' },
      { CATEGORIA: 'DESPESA ADMINISTRATIVA', COMPORTAMENTO: 'custo', GRUPO: 'Despesas', ATIVO: 'SIM' },
      { CATEGORIA: 'FOLHA CANOAS', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
      { CATEGORIA: 'INVESTIMENTO', COMPORTAMENTO: 'custo', GRUPO: 'Outros', ATIVO: 'SIM' },
    ]);
    const grupos = nomesCategorias().map(grupoDeCategoria);
    assert.equal(grupos.length, 4);
    assert.ok(grupos.every((g) => ['CMV', 'Despesas', 'Folha', 'Outros'].includes(g)));
  });

  test('nome repetido na aba não duplica a categoria (a última vence)', () => {
    setCategoriasDinamicas([
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV', ATIVO: 'SIM' },
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
    ]);
    assert.deepEqual(nomesCategorias(), ['CMV']);
    assert.equal(exigeTag('CMV'), true);
  });

  test('linha sem nome de categoria é ignorada', () => {
    setCategoriasDinamicas([
      { CATEGORIA: '', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
      { CATEGORIA: '   ', COMPORTAMENTO: 'folha', GRUPO: 'Folha', ATIVO: 'SIM' },
      { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV', ATIVO: 'SIM' },
    ]);
    assert.deepEqual(nomesCategorias(), ['CMV']);
  });
});
