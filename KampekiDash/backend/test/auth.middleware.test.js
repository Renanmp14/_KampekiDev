// middleware/auth.js — `exigePermissao`, a camada que ninguém contorna.
//
// É a trava REAL (as outras três — rota da SPA, menu e botão — são experiência).
// Testada com req/res de mentira, sem subir servidor nem encostar na planilha.
//
// Rodar: npm test --prefix backend
import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';

// `middleware/auth.js` importa `services/usuarios.js`, que importa `sheets.js`.
// Nada disto é exercitado aqui (só `podeEscrever`, que é puro), mas os módulos
// precisam instanciar.
mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects() { return []; },
    async appendRow() {},
    async updateRowByUuid() {},
    async deleteRowByUuid() {},
  },
});

const { exigePermissao, escritaRequerAdmin } = await import('../src/middleware/auth.js');

// --- req/res de mentira ----------------------------------------------------
function chamar(middleware, { metodo = 'GET', user, path = '/' } = {}) {
  const req = { method: metodo, user, path };
  const resultado = { status: null, corpo: null, passou: false };
  const res = {
    status(c) { resultado.status = c; return res; },
    json(b) { resultado.corpo = b; return res; },
  };
  middleware(req, res, () => { resultado.passou = true; });
  return resultado;
}

const usuario = (perfil, modulos) => ({ email: 'x@y.com', perfil, role: perfil, modulos });

describe('🔴 compatibilidade — token sem `modulos` não tranca ninguém', () => {
  test('token da 1.8.3 (sem o campo) LÊ tudo', () => {
    // Tokens antigos seguem válidos por até 7 dias depois do deploy. Se este
    // caso falhasse, todo mundo logado no momento da subida perderia acesso.
    const mw = exigePermissao('custos');
    const r = chamar(mw, { user: { email: 'a@b.com', perfil: 'admin' } });
    assert.equal(r.passou, true);
  });

  test('token da 1.8.3 de admin ESCREVE, como antes', () => {
    const mw = exigePermissao('custos');
    const r = chamar(mw, { metodo: 'POST', user: { email: 'a@b.com', perfil: 'admin', role: 'admin' } });
    assert.equal(r.passou, true);
  });

  test('token da 1.8.3 de leitura NÃO escreve, como antes', () => {
    const mw = exigePermissao('custos');
    const r = chamar(mw, { metodo: 'POST', user: { email: 'a@b.com', perfil: 'leitura', role: 'leitura' } });
    assert.equal(r.passou, false);
    assert.equal(r.status, 403);
    assert.equal(r.corpo.code, 'SEM_PERFIL');
  });
});

describe('leitura por módulo', () => {
  test('quem tem dash.custos lê custos', () => {
    const r = chamar(exigePermissao('custos'), { user: usuario('leitura', ['dash.custos']) });
    assert.equal(r.passou, true);
  });

  test('e também lê categorias, que a tela carrega junto', () => {
    const r = chamar(exigePermissao('categorias'), { user: usuario('leitura', ['dash.custos']) });
    assert.equal(r.passou, true);
  });

  test('mas NÃO lê caixa', () => {
    const r = chamar(exigePermissao('caixa'), { user: usuario('leitura', ['dash.custos']) });
    assert.equal(r.passou, false);
    assert.equal(r.status, 403);
    assert.equal(r.corpo.code, 'SEM_MODULO');
  });

  test('nem usuarios — ninguém se promove', () => {
    const r = chamar(exigePermissao('usuarios'), { user: usuario('admin', ['dash.custos', 'lanc.custos']) });
    assert.equal(r.passou, false);
    assert.equal(r.corpo.code, 'SEM_MODULO');
  });

  test('sem módulo nenhum não lê nada', () => {
    const r = chamar(exigePermissao('custos'), { user: usuario('admin', []) });
    assert.equal(r.passou, false);
  });
});

describe('escrita = módulo + perfil admin', () => {
  test('admin com lanc.custos grava custos', () => {
    const r = chamar(exigePermissao('custos'), { metodo: 'POST', user: usuario('admin', ['lanc.custos']) });
    assert.equal(r.passou, true);
  });

  test('ADMIN com só dash.custos NÃO grava — e a razão é o módulo', () => {
    // O caso que torna "dashboard só leitura" verdade por construção.
    const r = chamar(exigePermissao('custos'), { metodo: 'POST', user: usuario('admin', ['dash.custos']) });
    assert.equal(r.passou, false);
    assert.equal(r.status, 403);
    assert.equal(r.corpo.code, 'SEM_MODULO', 'a recusa é por módulo, não por perfil');
  });

  test('leitura com lanc.custos NÃO grava — e a razão é o perfil', () => {
    // As duas recusas têm mensagens distintas de propósito: sem isso, ninguém
    // sabe o que pedir a quem administra.
    const r = chamar(exigePermissao('custos'), { metodo: 'POST', user: usuario('leitura', ['lanc.custos']) });
    assert.equal(r.passou, false);
    assert.equal(r.corpo.code, 'SEM_PERFIL');
    assert.match(r.corpo.error, /apenas de consulta/i);
  });

  test('PUT e DELETE seguem a mesma regra do POST', () => {
    for (const metodo of ['PUT', 'PATCH', 'DELETE']) {
      const ok = chamar(exigePermissao('caixa'), { metodo, user: usuario('admin', ['caixa']) });
      assert.equal(ok.passou, true, `${metodo} deveria passar`);
      const nao = chamar(exigePermissao('caixa'), { metodo, user: usuario('admin', ['dash.custos']) });
      assert.equal(nao.passou, false, `${metodo} não deveria passar`);
    }
  });

  test('GET, HEAD e OPTIONS são leitura', () => {
    for (const metodo of ['GET', 'HEAD', 'OPTIONS']) {
      const r = chamar(exigePermissao('custos'), { metodo, user: usuario('leitura', ['dash.custos']) });
      assert.equal(r.passou, true, `${metodo} deveria ser tratado como leitura`);
    }
  });
});

describe('recurso resolvido por função — /api/itens serve dois', () => {
  // É o que permite dar a tela de Categorias a alguém sem lhe dar os itens: as
  // rotas de subcategoria moram sob /api/itens/subcategorias desde a 1.4.1.
  const resolver = (req) => (req.path.startsWith('/subcategorias') ? 'subcategorias' : 'itens');

  test('lanc.categorias grava em /subcategorias', () => {
    const r = chamar(exigePermissao(resolver), {
      metodo: 'POST', path: '/subcategorias', user: usuario('admin', ['lanc.categorias']),
    });
    assert.equal(r.passou, true);
  });

  test('mas NÃO grava em /itens — é o limite da granularidade', () => {
    const r = chamar(exigePermissao(resolver), {
      metodo: 'POST', path: '/', user: usuario('admin', ['lanc.categorias']),
    });
    assert.equal(r.passou, false);
    assert.equal(r.corpo.code, 'SEM_MODULO');
  });

  test('lanc.itens grava nos dois', () => {
    for (const path of ['/', '/subcategorias']) {
      const r = chamar(exigePermissao(resolver), {
        metodo: 'POST', path, user: usuario('admin', ['lanc.itens']),
      });
      assert.equal(r.passou, true, `deveria gravar em ${path}`);
    }
  });
});

describe('recorrentes grava custos — processar lança', () => {
  test('quem tem o módulo recorrentes grava no recurso custos', () => {
    const r = chamar(exigePermissao('custos'), { metodo: 'POST', user: usuario('admin', ['recorrentes']) });
    assert.equal(r.passou, true);
  });
});

describe('escritaRequerAdmin segue valendo isolada', () => {
  test('leitura passa em GET', () => {
    assert.equal(chamar(escritaRequerAdmin, { user: usuario('leitura', []) }).passou, true);
  });

  test('e é barrada em POST', () => {
    const r = chamar(escritaRequerAdmin, { metodo: 'POST', user: usuario('leitura', []) });
    assert.equal(r.passou, false);
    assert.equal(r.status, 403);
  });

  test('admin passa em POST, sem olhar módulo', () => {
    assert.equal(chamar(escritaRequerAdmin, { metodo: 'POST', user: usuario('admin', []) }).passou, true);
  });
});

describe('usuário sem req.user (não deveria acontecer) não vaza acesso', () => {
  test('escrita sem user é recusada', () => {
    // `authRequired` roda antes e barraria, mas a camada não pode depender disso.
    const r = chamar(exigePermissao('custos'), { metodo: 'POST', user: undefined });
    assert.equal(r.passou, false);
    assert.equal(r.corpo.code, 'SEM_PERFIL');
  });
});
