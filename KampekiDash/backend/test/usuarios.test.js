// services/usuarios.js — autenticação, três fontes e compatibilidade.
//
// O teste que não pode faltar, e que o documento de definição nomeou como "o que
// separa versão nova de cliente sem acesso ao sistema": subir com a aba USUARIOS
// VAZIA e um `.env` antigo (só ADMIN_EMAIL + ADMIN_PASSWORD) e confirmar que o
// admin entra e vê TUDO. É o cenário de toda instalação existente — a máquina do
// cliente e a VM.
//
// Rodar: npm test --prefix backend
import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const abas = {};
const chamadas = [];

function reset() {
  Object.assign(abas, { USUARIOS: [] });
  chamadas.length = 0;
}

const COLS = ['UUID', 'EMAIL', 'NOME', 'HASH_SENHA', 'PERFIL', 'MODULOS', 'ATIVO', 'CRIADO_EM'];
const paraObjeto = (row) => Object.fromEntries(COLS.map((c, i) => [c, row[i] ?? '']));

mock.module('../src/services/sheets.js', {
  namedExports: {
    async getObjects(tab) {
      chamadas.push({ op: 'getObjects', tab });
      return (abas[tab] || []).map((o, i) => ({ _row: 3 + i, ...o }));
    },
    async appendRow(tab, row) {
      chamadas.push({ op: 'appendRow', tab });
      abas[tab].push(paraObjeto(row));
    },
    async updateRowByUuid(tab, uuid, row) {
      chamadas.push({ op: 'updateRowByUuid', tab });
      const i = abas[tab].findIndex((o) => o.UUID === uuid);
      abas[tab][i] = paraObjeto(row);
    },
    async deleteRowByUuid(tab, uuid) {
      chamadas.push({ op: 'deleteRowByUuid', tab });
      abas[tab] = abas[tab].filter((o) => o.UUID !== uuid);
    },
  },
});

const usuarios = await import('../src/services/usuarios.js');
const { IDS_MODULOS } = await import('../src/utils/modulos.js');

// O `.env` do processo é global: cada teste guarda e restaura o que mexeu.
const ENV_KEYS = ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'USUARIOS_JSON'];
let envSalvo = {};

beforeEach(() => {
  reset();
  envSalvo = {};
  for (const k of ENV_KEYS) { envSalvo[k] = process.env[k]; delete process.env[k]; }
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (envSalvo[k] === undefined) delete process.env[k];
    else process.env[k] = envSalvo[k];
  }
});

// Senha das fixtures: o gerarHash exige 4+ caracteres (regra do cadastro).
const SENHA = 'senha1234';

const linha = (uuid, email, segredo, perfil, modulos = '', ativo = 'SIM') => ({
  UUID: uuid, EMAIL: email, NOME: email, HASH_SENHA: segredo,
  PERFIL: perfil, MODULOS: modulos, ATIVO: ativo, CRIADO_EM: '19/10/2026',
});

describe('🔴 o cenário de toda instalação existente', () => {
  beforeEach(() => {
    // `.env` antigo: SÓ o admin, senha em claro, nenhum USUARIOS_JSON.
    process.env.ADMIN_EMAIL = 'admin@kampeki.com';
    process.env.ADMIN_PASSWORD = 'senha-antiga-do-cliente';
    // E a aba USUARIOS vazia, como ficará no primeiro boot da 1.9.
    abas.USUARIOS = [];
  });

  test('o admin do .env antigo ENTRA', async () => {
    const u = await usuarios.autenticar('admin@kampeki.com', 'senha-antiga-do-cliente');
    assert.ok(u, 'o admin do .env antigo não conseguiu entrar');
    assert.equal(u.perfil, 'admin');
  });

  test('e recebe TODOS os módulos', async () => {
    const u = await usuarios.autenticar('admin@kampeki.com', 'senha-antiga-do-cliente');
    assert.deepEqual(u.modulos, IDS_MODULOS);
  });

  test('e-mail é case-insensitive, como antes', async () => {
    assert.ok(await usuarios.autenticar('ADMIN@Kampeki.COM', 'senha-antiga-do-cliente'));
  });

  test('senha errada não entra', async () => {
    assert.equal(await usuarios.autenticar('admin@kampeki.com', 'outra'), null);
  });

  test('senha em CLARO no .env continua valendo (nada precisa ser editado)', async () => {
    // A migração para hash é opcional por construção: o `.env` do cliente guarda
    // senha literal e nenhuma versão pode exigir que ele mexa no arquivo.
    assert.ok(await usuarios.autenticar('admin@kampeki.com', 'senha-antiga-do-cliente'));
  });
});

describe('aba USUARIOS como fonte da verdade', () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@kampeki.com';
    process.env.ADMIN_PASSWORD = 'adm';
  });

  test('usuário da aba entra com a senha em hash', async () => {
    const hash = usuarios.gerarHash('senha-do-maria');
    abas.USUARIOS = [linha('u1', 'maria@kampeki.com', hash, 'leitura', 'dash.custos,dash.folha')];
    const u = await usuarios.autenticar('maria@kampeki.com', 'senha-do-maria');
    assert.ok(u);
    assert.equal(u.perfil, 'leitura');
    assert.deepEqual(u.modulos, ['dash.custos', 'dash.folha']);
  });

  test('senha errada contra o hash não entra', async () => {
    abas.USUARIOS = [linha('u1', 'maria@kampeki.com', usuarios.gerarHash('certa'), 'leitura', 'caixa')];
    assert.equal(await usuarios.autenticar('maria@kampeki.com', 'errada'), null);
  });

  test('MODULOS em branco na aba = todos (compatibilidade)', async () => {
    abas.USUARIOS = [linha('u1', 'joao@kampeki.com', usuarios.gerarHash(SENHA), 'admin', '')];
    const u = await usuarios.autenticar('joao@kampeki.com', SENHA);
    assert.deepEqual(u.modulos, IDS_MODULOS);
  });

  test('usuário ATIVO=NAO não entra', async () => {
    abas.USUARIOS = [linha('u1', 'ex@kampeki.com', usuarios.gerarHash(SENHA), 'admin', 'caixa', 'NAO')];
    assert.equal(await usuarios.autenticar('ex@kampeki.com', SENHA), null);
  });

  test('o admin do .env continua entrando ao lado da aba', async () => {
    abas.USUARIOS = [linha('u1', 'maria@kampeki.com', usuarios.gerarHash(SENHA), 'leitura', 'caixa')];
    assert.ok(await usuarios.autenticar('admin@kampeki.com', 'adm'), 'a chave de emergência falhou');
  });

  test('módulo inválido na aba é descartado, o resto vale', async () => {
    abas.USUARIOS = [linha('u1', 'maria@kampeki.com', usuarios.gerarHash(SENHA), 'leitura', 'dash.custos,lixo')];
    const u = await usuarios.autenticar('maria@kampeki.com', SENHA);
    assert.deepEqual(u.modulos, ['dash.custos']);
  });

  test('falha ao ler a aba não impede o admin do .env de entrar', async () => {
    delete abas.USUARIOS; // getObjects devolve []
    assert.ok(await usuarios.autenticar('admin@kampeki.com', 'adm'));
  });
});

describe('USUARIOS_JSON é TRAVA LOCAL — a aba é ignorada', () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@kampeki.com';
    process.env.ADMIN_PASSWORD = 'adm';
    // A aba tem um admin cheio de poder…
    abas.USUARIOS = [linha('u1', 'chefe@kampeki.com', usuarios.gerarHash(SENHA), 'admin', '')];
    // …mas esta máquina recebeu um .env exportado só com a consulta.
    process.env.USUARIOS_JSON = JSON.stringify([{
      email: 'consulta@kampeki.com',
      hash: usuarios.gerarHash('so-consulta'),
      perfil: 'leitura',
      modulos: ['dash.custos'],
    }]);
  });

  test('o usuário do arquivo entra', async () => {
    const u = await usuarios.autenticar('consulta@kampeki.com', 'so-consulta');
    assert.ok(u);
    assert.deepEqual(u.modulos, ['dash.custos']);
  });

  test('e o usuário da ABA NÃO entra nesta máquina — é o ponto da trava', async () => {
    // É o que faz o ".env exportado" significar algo numa instalação que lê a
    // mesma planilha: limita a MÁQUINA, não distribui o usuário.
    assert.equal(await usuarios.autenticar('chefe@kampeki.com', SENHA), null);
  });

  test('o admin do .env ainda entra — chave de emergência', async () => {
    assert.ok(await usuarios.autenticar('admin@kampeki.com', 'adm'));
  });

  test('USUARIOS_JSON inválido não derruba o login do admin', async () => {
    process.env.USUARIOS_JSON = '{isso nao e json}';
    assert.ok(await usuarios.autenticar('admin@kampeki.com', 'adm'));
  });

  test('aceita o campo legado `senha` em claro, além de `hash`', async () => {
    process.env.USUARIOS_JSON = JSON.stringify([
      { email: 'legado@kampeki.com', senha: 'clara', perfil: 'admin' },
    ]);
    const u = await usuarios.autenticar('legado@kampeki.com', 'clara');
    assert.ok(u);
    assert.deepEqual(u.modulos, IDS_MODULOS, 'sem modulos declarados = todos');
  });
});

describe('hash e conferência de senha', () => {
  test('o hash não é a senha, e confere', () => {
    const h = usuarios.gerarHash('minha-senha');
    assert.notEqual(h, 'minha-senha');
    assert.match(h, /^\$2[aby]\$\d{2}\$/);
    assert.equal(usuarios.conferirSenha('minha-senha', h), true);
    assert.equal(usuarios.conferirSenha('outra', h), false);
  });

  test('dois hashes da mesma senha são diferentes (salt) e ambos conferem', () => {
    const a = usuarios.gerarHash('igual');
    const b = usuarios.gerarHash('igual');
    assert.notEqual(a, b);
    assert.ok(usuarios.conferirSenha('igual', a) && usuarios.conferirSenha('igual', b));
  });

  test('segredo em claro cai na comparação literal', () => {
    assert.equal(usuarios.conferirSenha('abc', 'abc'), true);
    assert.equal(usuarios.conferirSenha('abc', 'abd'), false);
  });

  test('senha ou segredo vazio nunca confere', () => {
    assert.equal(usuarios.conferirSenha('', 'abc'), false);
    assert.equal(usuarios.conferirSenha('abc', ''), false);
    assert.equal(usuarios.conferirSenha('', ''), false);
  });

  test('senha curta é recusada no cadastro', () => {
    assert.throws(() => usuarios.gerarHash('ab'), /pelo menos 4/i);
  });
});

describe('CRUD da tela de usuários', () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@kampeki.com';
    process.env.ADMIN_PASSWORD = 'adm';
  });

  test('criar grava o HASH, nunca a senha em claro', async () => {
    await usuarios.criar({
      email: 'Nova@Kampeki.com', nome: 'Nova', senha: 'segredo123',
      perfil: 'leitura', modulos: ['dash.custos'],
    });
    const gravado = abas.USUARIOS[0];
    assert.equal(gravado.EMAIL, 'nova@kampeki.com', 'e-mail normalizado para minúsculas');
    assert.notEqual(gravado.HASH_SENHA, 'segredo123');
    assert.match(gravado.HASH_SENHA, /^\$2[aby]\$/);
    assert.equal(gravado.MODULOS, 'dash.custos');
    assert.equal(gravado.ATIVO, 'SIM');
  });

  test('listar NUNCA devolve senha nem hash', async () => {
    await usuarios.criar({ email: 'a@b.com', senha: 'segredo123', perfil: 'admin', modulos: ['caixa'] });
    const lista = await usuarios.listar();
    const serial = JSON.stringify(lista);
    assert.ok(!serial.includes('segredo123'));
    assert.ok(!serial.includes('$2a$') && !serial.includes('$2b$'));
    assert.equal(lista[0].temSenha, true);
  });

  test('e-mail repetido é recusado', async () => {
    await usuarios.criar({ email: 'a@b.com', senha: 'segredo123' });
    await assert.rejects(() => usuarios.criar({ email: 'A@B.com', senha: 'outra123' }), /já existe/i);
  });

  test('cadastrar com o e-mail do admin do .env é recusado com a razão', async () => {
    // Senão o admin do .env venceria no login e o cadastro novo seria ignorado
    // em silêncio.
    await assert.rejects(
      () => usuarios.criar({ email: 'admin@kampeki.com', senha: 'segredo123' }),
      /arquivo de configuração/i,
    );
  });

  test('e-mail inválido é recusado', async () => {
    await assert.rejects(() => usuarios.criar({ email: 'sem-arroba', senha: 'segredo123' }), /inválido/i);
  });

  test('módulo desconhecido é recusado no cadastro', async () => {
    await assert.rejects(
      () => usuarios.criar({ email: 'a@b.com', senha: 'segredo123', modulos: ['nao.existe'] }),
      /Módulo desconhecido/i,
    );
  });

  test('senha em branco na edição MANTÉM a atual', async () => {
    const { UUID } = await usuarios.criar({ email: 'a@b.com', senha: 'original123', modulos: ['caixa'] });
    const antes = abas.USUARIOS[0].HASH_SENHA;
    await usuarios.atualizar(UUID, { perfil: 'admin' });
    assert.equal(abas.USUARIOS[0].HASH_SENHA, antes, 'o hash não deveria ter mudado');
    assert.equal(abas.USUARIOS[0].PERFIL, 'admin');
    assert.ok(await usuarios.autenticar('a@b.com', 'original123'), 'a senha original deveria seguir valendo');
  });

  test('senha informada na edição substitui', async () => {
    const { UUID } = await usuarios.criar({ email: 'a@b.com', senha: 'original123', modulos: ['caixa'] });
    await usuarios.atualizar(UUID, { senha: 'nova12345' });
    assert.equal(await usuarios.autenticar('a@b.com', 'original123'), null);
    assert.ok(await usuarios.autenticar('a@b.com', 'nova12345'));
  });

  test('desativar impede o login sem apagar a linha', async () => {
    const { UUID } = await usuarios.criar({ email: 'a@b.com', senha: 'segredo123', modulos: ['caixa'] });
    await usuarios.atualizar(UUID, { ativo: false });
    assert.equal(await usuarios.autenticar('a@b.com', 'segredo123'), null);
    assert.equal(abas.USUARIOS.length, 1, 'a linha deveria continuar lá');
  });

  test('remover apaga a linha', async () => {
    const { UUID } = await usuarios.criar({ email: 'a@b.com', senha: 'segredo123' });
    await usuarios.remover(UUID);
    assert.equal(abas.USUARIOS.length, 0);
  });
});

describe('exportação do .env', () => {
  beforeEach(() => {
    process.env.ADMIN_EMAIL = 'admin@kampeki.com';
    process.env.ADMIN_PASSWORD = 'adm';
  });

  test('gera a linha USUARIOS_JSON com o HASH, nunca a senha', async () => {
    await usuarios.criar({
      email: 'consulta@kampeki.com', senha: 'minha-senha', perfil: 'leitura', modulos: ['dash.custos'],
    });
    const r = await usuarios.exportarEnv([]);
    assert.ok(r.linha.startsWith('USUARIOS_JSON=['));
    assert.ok(!r.linha.includes('minha-senha'), 'a senha em claro NÃO pode sair no arquivo');
    assert.ok(r.linha.includes('"hash":"$2'));
  });

  test('NÃO leva ADMIN_EMAIL nem ADMIN_PASSWORD — limita a máquina', async () => {
    await usuarios.criar({ email: 'a@b.com', senha: 'segredo123', modulos: ['caixa'] });
    const r = await usuarios.exportarEnv([]);
    assert.ok(!r.linha.includes('ADMIN_EMAIL'));
    assert.ok(!r.linha.includes('ADMIN_PASSWORD'));
    assert.ok(!r.linha.includes('adm'));
  });

  test('o arquivo exportado é válido como USUARIOS_JSON de verdade', async () => {
    // Fecha o ciclo: exporta, carrega na variável e autentica com ela.
    await usuarios.criar({
      email: 'consulta@kampeki.com', senha: 'minha-senha', perfil: 'leitura', modulos: ['dash.custos'],
    });
    const { linha: exportada } = await usuarios.exportarEnv([]);
    process.env.USUARIOS_JSON = exportada.slice('USUARIOS_JSON='.length);
    abas.USUARIOS = []; // a outra máquina pode nem ter a aba preenchida
    const u = await usuarios.autenticar('consulta@kampeki.com', 'minha-senha');
    assert.ok(u, 'o .env exportado deveria autenticar na outra máquina');
    assert.deepEqual(u.modulos, ['dash.custos']);
    assert.equal(u.perfil, 'leitura');
  });

  test('usuário sem módulos declarados é exportado com a lista EXPLÍCITA', async () => {
    // Exportar "vazio" faria a outra máquina interpretar como "todos" — o que
    // por acaso é o mesmo resultado aqui, mas deixaria o arquivo ambíguo e
    // frágil se o padrão mudasse. Melhor explicitar.
    await usuarios.criar({ email: 'a@b.com', senha: 'segredo123', modulos: [] });
    await usuarios.atualizar(abas.USUARIOS[0].UUID, {});
    abas.USUARIOS[0].MODULOS = ''; // simula "não declarado"
    const r = await usuarios.exportarEnv([]);
    assert.deepEqual(r.usuarios[0].modulos, IDS_MODULOS);
  });

  test('seleção específica exporta só os escolhidos', async () => {
    const a = await usuarios.criar({ email: 'a@b.com', senha: 'segredo123', modulos: ['caixa'] });
    await usuarios.criar({ email: 'c@d.com', senha: 'segredo123', modulos: ['dash.custos'] });
    const r = await usuarios.exportarEnv([a.UUID]);
    assert.equal(r.usuarios.length, 1);
    assert.equal(r.usuarios[0].email, 'a@b.com');
  });

  test('sem ninguém para exportar, recusa com mensagem', async () => {
    await assert.rejects(() => usuarios.exportarEnv([]), /ao menos um usuário/i);
  });
});
