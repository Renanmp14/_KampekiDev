// Catálogo de módulos e a tradução módulo → recurso (v1.9 Fase 3).
//
// É a frente onde um erro silencioso é mais caro do projeto: errar para o lado
// frouxo dá acesso a quem não deveria ter; errar para o lado apertado TRANCA O
// CLIENTE FORA DO PRÓPRIO SISTEMA, e não há conserto remoto para isso. Daí a
// ênfase nos casos de compatibilidade.
//
// Rodar: npm test --prefix backend
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  MODULOS, IDS_MODULOS, SECOES, moduloExiste, normalizarModulos, modulosEfetivos,
  temModulo, recursosLegiveis, recursosEscreviveis, podeLerRecurso,
  podeEscreverRecurso, catalogoPorSecao,
} from '../src/utils/modulos.js';

describe('compatibilidade — o que não pode quebrar de jeito nenhum', () => {
  test('modulos NÃO DECLARADO (null) vale TODOS os módulos', () => {
    // É o comportamento da 1.8.3 e de todo .env já instalado. Se isto virar
    // "nenhum módulo", o cliente perde o acesso na subida da versão.
    assert.deepEqual(modulosEfetivos(null), IDS_MODULOS);
    assert.deepEqual(modulosEfetivos(undefined), IDS_MODULOS);
  });

  test('token de versão anterior (sem o campo) lê e escreve como antes', () => {
    // O middleware recebe `req.user.modulos === undefined` num token emitido
    // pela 1.8.3, que continua válido por até 7 dias depois do deploy.
    for (const recurso of ['custos', 'folha', 'itens', 'caixa', 'recorrentes']) {
      assert.equal(podeLerRecurso(undefined, recurso), true, `deveria ler ${recurso}`);
      assert.equal(podeEscreverRecurso(undefined, recurso, true), true, `admin deveria gravar ${recurso}`);
    }
  });

  test('lista VAZIA é diferente de não declarada — restringe de verdade', () => {
    assert.deepEqual(modulosEfetivos([]), []);
    assert.equal(podeLerRecurso([], 'custos'), false);
    assert.equal(podeEscreverRecurso([], 'custos', true), false);
  });

  test('módulo desconhecido é descartado sem derrubar o resto', () => {
    // Um .env de versão futura, ou um id escrito errado na planilha.
    const r = normalizarModulos(['dash.custos', 'modulo.que.nao.existe', 'caixa']);
    assert.deepEqual(r, ['dash.custos', 'caixa']);
  });

  test('lista só com ids inválidos vira lista vazia, não "todos"', () => {
    // O caso perigoso: se ids inválidos virassem `null`, um .env com erro de
    // digitação daria acesso TOTAL em vez de nenhum.
    assert.deepEqual(modulosEfetivos(['nada', 'invalido']), []);
  });
});

describe('escrever é a soma de duas coisas: módulo + perfil admin', () => {
  test('admin que só tem dash.custos NÃO escreve nada', () => {
    // É o que torna "dashboard só leitura" verdade por construção, e não por
    // esconder botão na tela.
    const m = ['dash.custos'];
    assert.equal(recursosEscreviveis(m).size, 0);
    for (const r of ['custos', 'folha', 'itens', 'caixa']) {
      assert.equal(podeEscreverRecurso(m, r, true), false, `não deveria gravar ${r}`);
    }
  });

  test('perfil leitura não escreve nem tendo o módulo de escrita', () => {
    assert.equal(podeEscreverRecurso(['lanc.custos'], 'custos', false), false);
  });

  test('admin com lanc.custos escreve custos — e só custos', () => {
    const m = ['lanc.custos'];
    assert.equal(podeEscreverRecurso(m, 'custos', true), true);
    for (const r of ['folha', 'caixa', 'recorrentes', 'usuarios', 'categorias']) {
      assert.equal(podeEscreverRecurso(m, r, true), false, `não deveria gravar ${r}`);
    }
  });

  test('nenhum dashboard grava em recurso nenhum', () => {
    const dashboards = MODULOS.filter((x) => x.secao === 'Dashboards');
    assert.ok(dashboards.length >= 4);
    for (const d of dashboards) {
      assert.deepEqual(d.escreve, [], `${d.id} não deveria gravar`);
    }
  });

  test('o Backup não grava — é só saída', () => {
    assert.deepEqual(MODULOS.find((m) => m.id === 'backup').escreve, []);
  });
});

describe('leitura reflete o que a TELA carrega, não só o recurso principal', () => {
  test('dash.custos lê categorias além de custos', () => {
    // Se não lesse, o dashboard tomaria 403 no meio do carregamento (o
    // frontend chama carregarCategorias no mesmo Promise.all). Errar isto não
    // deixa o sistema mais seguro, deixa a tela quebrada.
    const r = recursosLegiveis(['dash.custos']);
    assert.ok(r.has('custos'));
    assert.ok(r.has('categorias'));
  });

  test('lanc.custos lê tudo o que a tela de Custos busca', () => {
    const r = recursosLegiveis(['lanc.custos']);
    for (const dep of ['custos', 'fornecedor', 'itens', 'tag', 'subcategorias', 'categorias']) {
      assert.ok(r.has(dep), `a tela de Custos precisa ler ${dep}`);
    }
  });

  test('lanc.itens lê custos (por causa de "itens a classificar")', () => {
    assert.ok(recursosLegiveis(['lanc.itens']).has('custos'));
  });

  test('dash.folha lê folha e tag', () => {
    const r = recursosLegiveis(['dash.folha']);
    assert.ok(r.has('folha'));
    assert.ok(r.has('tag'));
  });

  test('recorrentes GRAVA custos — processar lança custo', () => {
    assert.equal(podeEscreverRecurso(['recorrentes'], 'custos', true), true);
  });

  test('caixa é desacoplado: não lê nem grava custos', () => {
    const m = ['caixa'];
    assert.equal(podeLerRecurso(m, 'custos'), false);
    assert.equal(podeEscreverRecurso(m, 'custos', true), false);
    assert.equal(podeEscreverRecurso(m, 'caixa', true), true);
  });
});

describe('sistema.usuarios — ninguém se promove', () => {
  test('sem o módulo, o recurso usuarios é inalcançável', () => {
    const m = ['dash.custos', 'lanc.custos', 'caixa', 'recorrentes'];
    assert.equal(podeLerRecurso(m, 'usuarios'), false);
    assert.equal(podeEscreverRecurso(m, 'usuarios', true), false);
  });

  test('com o módulo e admin, alcança', () => {
    assert.equal(podeLerRecurso(['sistema.usuarios'], 'usuarios'), true);
    assert.equal(podeEscreverRecurso(['sistema.usuarios'], 'usuarios', true), true);
  });

  test('com o módulo mas perfil leitura, só lê', () => {
    assert.equal(podeLerRecurso(['sistema.usuarios'], 'usuarios'), true);
    assert.equal(podeEscreverRecurso(['sistema.usuarios'], 'usuarios', false), false);
  });
});

describe('granularidade registrada — o que lanc.categorias alcança', () => {
  test('grava categorias e subcategorias, mas NÃO itens nem custos', () => {
    // Limite consciente da decisão "basta esconder as telas": as rotas de
    // subcategoria moram sob /api/itens, e o "+ Subcategoria" da tela de
    // Categorias precisa delas. O que NÃO vaza é item e custo.
    const m = ['lanc.categorias'];
    assert.equal(podeEscreverRecurso(m, 'categorias', true), true);
    assert.equal(podeEscreverRecurso(m, 'subcategorias', true), true);
    assert.equal(podeEscreverRecurso(m, 'itens', true), false);
    assert.equal(podeEscreverRecurso(m, 'custos', true), false);
  });
});

describe('o módulo da Validação de notas', () => {
  test('notas.validacao está no catálogo', () => {
    // Foi RESERVADO na Fase 3, antes de a tela existir — e foi isso que permitiu
    // entregar as permissões primeiro sem retrabalho. A Fase 2 só tirou a marca.
    assert.ok(IDS_MODULOS.includes('notas.validacao'));
  });

  test('não está mais marcado como reservado — a tela existe (Fase 2)', () => {
    assert.equal(MODULOS.find((m) => m.id === 'notas.validacao').reservado, undefined);
    const notas = catalogoPorSecao().find((s) => s.secao === 'Notas');
    assert.equal(notas.modulos[0].reservado, false);
  });

  test('grava no recurso `notas` e lê o que a tela carrega', () => {
    assert.equal(podeEscreverRecurso(['notas.validacao'], 'notas', true), true);
    const le = recursosLegiveis(['notas.validacao']);
    for (const dep of ['custos', 'fornecedor', 'tag', 'categorias']) {
      assert.ok(le.has(dep), `a tela de notas precisa ler ${dep}`);
    }
  });

  test('quem valida nota NÃO grava custo — a tela é só de conferência', () => {
    // Decisão registrada: o visto é a única escrita. Quem confere não corrige;
    // corrigir é na tela de Custos.
    assert.equal(podeEscreverRecurso(['notas.validacao'], 'custos', true), false);
  });
});

describe('integridade do catálogo', () => {
  test('a tela de Categorias (Fase 1) tem módulo — a tabela do documento não tinha', () => {
    assert.ok(IDS_MODULOS.includes('lanc.categorias'));
  });

  test('ids são únicos', () => {
    assert.equal(new Set(IDS_MODULOS).size, IDS_MODULOS.length);
  });

  test('toda seção declarada tem ao menos um módulo, e vice-versa', () => {
    const doCatalogo = new Set(MODULOS.map((m) => m.secao));
    for (const s of doCatalogo) assert.ok(SECOES.includes(s), `seção fora da lista: ${s}`);
    assert.deepEqual(catalogoPorSecao().map((s) => s.secao).sort(), [...doCatalogo].sort());
  });

  test('moduloExiste é exato (não casa por prefixo nem ignora espaços no meio)', () => {
    assert.equal(moduloExiste('dash.custos'), true);
    assert.equal(moduloExiste('  dash.custos  '), true);
    assert.equal(moduloExiste('dash'), false);
    assert.equal(moduloExiste('dash.custos.extra'), false);
    assert.equal(moduloExiste(''), false);
  });

  test('normalizarModulos preserva a ordem do catálogo, não a de entrada', () => {
    // Importa para a exportação do .env e a listagem ficarem estáveis.
    const r = normalizarModulos(['caixa', 'dash.custos']);
    assert.deepEqual(r, ['dash.custos', 'caixa']);
  });

  test('temModulo respeita a compatibilidade', () => {
    assert.equal(temModulo(null, 'sistema.usuarios'), true);
    assert.equal(temModulo([], 'sistema.usuarios'), false);
    assert.equal(temModulo(['caixa'], 'sistema.usuarios'), false);
  });

  test('todo recurso gravável também é legível pelo mesmo módulo', () => {
    // Uma tela que grava mas não lê o que gravou seria inútil — e o sintoma
    // seria 403 no carregamento, não na gravação.
    for (const m of MODULOS) {
      for (const r of m.escreve) {
        assert.ok(
          m.le.includes(r),
          `${m.id} grava "${r}" mas não o declara em \`le\``,
        );
      }
    }
  });
});
