// Usuários e perfis de acesso.
//
// --- Três fontes, com papéis distintos (v1.9 Fase 3) -----------------------
//
//   1. aba USUARIOS      FONTE DA VERDADE. É o que a tela de cadastro cria e
//                        edita, e o que vale no login. Senha em bcrypt.
//   2. USUARIOS_JSON     TRAVA LOCAL DA MÁQUINA. Quando a variável existe nesta
//                        instalação, SÓ os usuários dela entram aqui — é o que
//                        faz o ".env exportado" significar algo numa máquina que
//                        lê a mesma planilha. (Decisão do gestor, 19/10/2026: o
//                        arquivo serve para LIMITAR A MÁQUINA, não para
//                        distribuir o usuário — a planilha compartilhada já faz
//                        isso sozinha.)
//   3. ADMIN_EMAIL/      CHAVE DE EMERGÊNCIA. Entra sempre, com TODOS os
//      ADMIN_PASSWORD    módulos. É o que evita trancar o sistema por fora, e é
//                        o `.env` que está hoje na máquina do cliente e na VM.
//
// --- Compatibilidade, que é o requisito mais rígido desta frente -----------
//
// Um `.env` antigo contendo APENAS `ADMIN_EMAIL` + `ADMIN_PASSWORD` continua
// entrando e é tratado como **admin com todos os módulos**, sem nenhuma edição de
// arquivo em nenhuma máquina. Usuário sem `modulos` declarados também recebe
// todos — é o comportamento da 1.8.3. Uma versão que invertesse esse padrão
// trancaria o cliente fora do próprio sistema, que é o único erro desta frente
// que não tem conserto remoto.
//
// --- Alcance real da restrição ---------------------------------------------
//
// Na versão WEB o backend roda no servidor, então perfil e módulos são trava de
// verdade. No app DESKTOP o backend roda na máquina do próprio usuário, que tem
// acesso de leitura/escrita ao `.env` — ali a restrição evita engano, não
// intenção. Para acesso restrito de verdade, entregue a web.
import bcrypt from 'bcryptjs';

import { getObjects, appendRow, updateRowByUuid, deleteRowByUuid } from './sheets.js';
import { newUuid } from '../utils/uuid.js';
import {
  IDS_MODULOS, modulosEfetivos, normalizarModulos, moduloExiste,
  podeLerRecurso, podeEscreverRecurso,
} from '../utils/modulos.js';

const TAB = 'USUARIOS';
const CUSTO_BCRYPT = 10;

export const PERFIS = ['admin', 'leitura'];

const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const normEmail = (e) => String(e || '').trim().toLowerCase();

// Aceita alguns sinônimos comuns. Qualquer coisa não reconhecida cai em
// 'leitura' — menor privilégio: um perfil escrito errado nunca deve virar
// acesso total por acidente.
export function normalizarPerfil(valor) {
  const p = String(valor || '').trim().toLowerCase();
  if (['admin', 'administrador', 'gestor'].includes(p)) return 'admin';
  if (['leitura', 'consulta', 'somente-leitura', 'readonly', 'read-only'].includes(p)) return 'leitura';
  if (p) console.warn(`[usuarios] perfil desconhecido "${valor}" — tratado como "leitura"`);
  return 'leitura';
}

/** Hash bcrypt de uma senha em claro. Usado pelo cadastro e pela exportação. */
export function gerarHash(senha) {
  const s = String(senha ?? '');
  if (s.length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres');
  return bcrypt.hashSync(s, CUSTO_BCRYPT);
}

function pareceHash(v) {
  // bcrypt: $2a$ / $2b$ / $2y$ + custo + salt/hash (60 chars).
  return /^\$2[aby]\$\d{2}\$.{53}$/.test(String(v || ''));
}

/**
 * Confere uma senha contra o segredo guardado, que pode ser:
 *   - um hash bcrypt (o caminho novo), ou
 *   - a senha em CLARO (legado: todo `.env` existente guarda assim).
 * Aceitar os dois é o que permite que nenhum arquivo precise ser editado.
 */
export function conferirSenha(senha, segredo) {
  const s = String(senha ?? '');
  const alvo = String(segredo ?? '');
  if (!s || !alvo) return false;
  if (pareceHash(alvo)) {
    try { return bcrypt.compareSync(s, alvo); } catch { return false; }
  }
  return s === alvo;
}

function linhaParaUsuario(o) {
  const brutos = String(o.MODULOS ?? '').trim();
  return {
    UUID: o.UUID,
    email: String(o.EMAIL || '').trim(),
    nome: String(o.NOME || '').trim(),
    segredo: String(o.HASH_SENHA || ''),
    perfil: normalizarPerfil(o.PERFIL),
    // Campo VAZIO = não declarado = todos os módulos (compatibilidade). Só uma
    // lista escrita restringe.
    modulos: brutos ? normalizarModulos(brutos.split(',')) : null,
    ativo: String(o.ATIVO ?? '').trim().toUpperCase() !== 'NAO',
    criadoEm: String(o.CRIADO_EM || ''),
    _origem: 'planilha',
    _row: o._row,
  };
}

/** Usuários da aba USUARIOS (só os ativos). Tolerante a falha: sem a aba, o
 *  login ainda funciona pelo `.env`, que é a rede de segurança. */
async function daPlanilha() {
  try {
    const objs = await getObjects(TAB);
    return objs.map(linhaParaUsuario).filter((u) => u.email && u.ativo);
  } catch {
    return [];
  }
}

/** Usuários do USUARIOS_JSON do `.env` (a trava local da máquina). */
function doEnv() {
  const lista = [];
  const raw = process.env.USUARIOS_JSON;
  if (!raw || !raw.trim()) return lista;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) throw new Error('deve ser uma lista []');
    arr.forEach((u) => {
      const email = String(u?.email || '').trim();
      // `hash` é o campo novo (o que a exportação gera); `senha`/`password` são o
      // legado em claro e seguem aceitos.
      const segredo = String(u?.hash ?? u?.senha ?? u?.password ?? '');
      if (!email || !segredo) return;
      lista.push({
        email,
        nome: String(u?.nome || '').trim(),
        segredo,
        perfil: normalizarPerfil(u?.perfil ?? u?.role),
        modulos: Array.isArray(u?.modulos) ? normalizarModulos(u.modulos) : null,
        ativo: true,
        _origem: 'env',
      });
    });
  } catch (e) {
    // Não derruba o login: o fallback do admin abaixo mantém o acesso.
    console.error('[usuarios] USUARIOS_JSON inválido —', e.message);
  }
  return lista;
}

/** O admin do `.env` — chave de emergência, sempre admin e com todos os módulos. */
function adminDoEnv() {
  const email = String(process.env.ADMIN_EMAIL || '').trim();
  const segredo = String(process.env.ADMIN_PASSWORD || '');
  if (!email || !segredo) return null;
  return {
    email,
    nome: 'Administrador',
    segredo,
    perfil: 'admin',
    modulos: null, // null = todos
    ativo: true,
    _origem: 'admin-env',
  };
}

/**
 * Lista de usuários que podem entrar NESTA instalação.
 *
 * A regra da trava local: se `USUARIOS_JSON` existe, a aba é IGNORADA e valem só
 * os usuários do arquivo (+ o admin). Sem a variável, vale a aba (+ o admin) —
 * que é o caso da máquina do cliente e da VM hoje.
 */
export async function listarUsuariosDeLogin() {
  const doArquivo = doEnv();
  const lista = doArquivo.length ? doArquivo : await daPlanilha();

  const admin = adminDoEnv();
  if (admin && !lista.some((u) => igual(u.email, admin.email))) {
    lista.push(admin);
  }
  return lista;
}

/**
 * Valida email + senha. Devolve `{ email, nome, perfil, modulos }` ou null.
 * Email é case-insensitive; a senha passa por bcrypt quando o segredo é hash e
 * por comparação literal quando é legado em claro.
 */
export async function autenticar(email, senha) {
  const lista = await listarUsuariosDeLogin();
  const achado = lista.find((u) => igual(u.email, email) && conferirSenha(senha, u.segredo));
  if (!achado) return null;
  return {
    email: achado.email,
    nome: achado.nome || '',
    perfil: achado.perfil,
    // Resolve a compatibilidade AQUI, para o token já sair com a lista final e
    // o middleware não precisar reinterpretar `null` em cada requisição.
    modulos: modulosEfetivos(achado.modulos),
  };
}

/** Só 'admin' escreve. Mantido para compatibilidade de assinatura. */
export function podeEscrever(perfil) {
  return normalizarPerfil(perfil) === 'admin';
}

// Reexporta as checagens de módulo para o middleware não importar de dois lugares.
export { podeLerRecurso, podeEscreverRecurso, IDS_MODULOS };

// --- CRUD (tela de usuários) -----------------------------------------------

/** Lista para a tela. NUNCA devolve o segredo — nem o hash. */
export async function listar() {
  const objs = await getObjects(TAB).catch(() => []);
  return objs.map(linhaParaUsuario).map((u) => ({
    UUID: u.UUID,
    email: u.email,
    nome: u.nome,
    perfil: u.perfil,
    modulos: u.modulos, // null = todos (a tela mostra isso explicitamente)
    ativo: u.ativo,
    criadoEm: u.criadoEm,
    temSenha: Boolean(u.segredo),
  }));
}

function validarEntrada({ email, perfil, modulos }) {
  const e = normEmail(email);
  if (!e) throw new Error('E-mail é obrigatório');
  if (!/^[^\s@]+@[^\s@]+$/.test(e)) throw new Error(`E-mail inválido: ${email}`);
  if (perfil !== undefined && !PERFIS.includes(normalizarPerfil(perfil))) {
    throw new Error(`Perfil inválido: ${perfil}`);
  }
  if (modulos !== undefined && modulos !== null) {
    if (!Array.isArray(modulos)) throw new Error('modulos deve ser uma lista');
    const invalidos = modulos.filter((m) => !moduloExiste(m));
    if (invalidos.length) throw new Error(`Módulo desconhecido: ${invalidos.join(', ')}`);
  }
  return e;
}

export async function criar({
  email, nome, senha, perfil = 'leitura', modulos = [],
} = {}) {
  const e = validarEntrada({ email, perfil, modulos });
  if (!senha) throw new Error('Senha é obrigatória');

  const existentes = await getObjects(TAB).catch(() => []);
  if (existentes.some((o) => igual(o.EMAIL, e))) {
    throw new Error('Já existe um usuário com esse e-mail');
  }
  // Colidir com o admin do `.env` faria o admin vencer no login (ele é
  // acrescentado só quando não há homônimo) e o cadastro novo seria ignorado em
  // silêncio — melhor recusar com a razão na cara.
  const admin = adminDoEnv();
  if (admin && igual(admin.email, e)) {
    throw new Error(
      'Este e-mail é o do administrador definido no arquivo de configuração (.env) '
      + 'e não pode ser cadastrado aqui.',
    );
  }

  const uuid = newUuid();
  const linha = [
    uuid,
    e,
    String(nome || '').trim(),
    gerarHash(senha),
    normalizarPerfil(perfil),
    (normalizarModulos(modulos) || []).join(','),
    'SIM',
    new Date().toISOString().slice(0, 10).split('-').reverse().join('/'),
  ];
  await appendRow(TAB, linha);
  return { UUID: uuid, email: e };
}

/**
 * Edita um usuário. `senha` em branco MANTÉM a atual — a tela não precisa (nem
 * consegue) reenviar a senha para mudar só o perfil ou os módulos.
 */
export async function atualizar(uuid, {
  email, nome, senha, perfil, modulos, ativo,
} = {}) {
  const existentes = await getObjects(TAB).catch(() => []);
  const atual = existentes.find((o) => o.UUID === uuid);
  if (!atual) throw new Error('Usuário não encontrado');

  // Valida sempre com o e-mail efetivo (o novo, ou o que já estava), para que
  // perfil e módulos sejam conferidos mesmo numa edição que não toca no e-mail.
  const e = validarEntrada({
    email: email !== undefined ? email : atual.EMAIL,
    perfil,
    modulos,
  });

  if (e !== normEmail(atual.EMAIL)
      && existentes.some((o) => o.UUID !== uuid && igual(o.EMAIL, e))) {
    throw new Error('Já existe um usuário com esse e-mail');
  }

  const linha = [
    uuid,
    e,
    nome !== undefined ? String(nome || '').trim() : String(atual.NOME || ''),
    senha ? gerarHash(senha) : String(atual.HASH_SENHA || ''),
    perfil !== undefined ? normalizarPerfil(perfil) : normalizarPerfil(atual.PERFIL),
    modulos !== undefined
      ? (normalizarModulos(modulos) || []).join(',')
      : String(atual.MODULOS || ''),
    (ativo === undefined ? String(atual.ATIVO ?? '').trim().toUpperCase() !== 'NAO' : Boolean(ativo))
      ? 'SIM' : 'NAO',
    String(atual.CRIADO_EM || ''),
  ];
  await updateRowByUuid(TAB, uuid, linha);
  return { UUID: uuid, email: e };
}

export async function remover(uuid) {
  const existentes = await getObjects(TAB).catch(() => []);
  if (!existentes.some((o) => o.UUID === uuid)) throw new Error('Usuário não encontrado');
  await deleteRowByUuid(TAB, uuid);
  return { ok: true };
}

/**
 * Gera a linha `USUARIOS_JSON=...` para colar no `.env` de outra máquina.
 *
 * Leva o HASH, nunca a senha em claro — então o arquivo pode ser enviado por
 * e-mail sem revelar a senha de ninguém. E NÃO leva `ADMIN_EMAIL`/
 * `ADMIN_PASSWORD`: a máquina que receber este arquivo fica restrita aos perfis
 * exportados, que é exatamente o objetivo (limitar a máquina).
 */
export async function exportarEnv(uuids) {
  const objs = await getObjects(TAB).catch(() => []);
  const alvo = Array.isArray(uuids) && uuids.length
    ? objs.filter((o) => uuids.includes(o.UUID))
    : objs;
  if (!alvo.length) throw new Error('Selecione ao menos um usuário para exportar');

  const lista = alvo.map(linhaParaUsuario)
    .filter((u) => u.email && u.segredo)
    .map((u) => ({
      email: u.email,
      nome: u.nome || undefined,
      // Se o segredo guardado ainda for legado em claro, exporta como hash —
      // o arquivo que sai desta tela nunca carrega senha legível.
      hash: pareceHash(u.segredo) ? u.segredo : gerarHash(u.segredo),
      perfil: u.perfil,
      modulos: u.modulos === null ? [...IDS_MODULOS] : u.modulos,
    }));
  if (!lista.length) throw new Error('Nenhum dos usuários escolhidos tem senha cadastrada');

  return {
    linha: `USUARIOS_JSON=${JSON.stringify(lista)}`,
    usuarios: lista.map((u) => ({ email: u.email, perfil: u.perfil, modulos: u.modulos })),
  };
}
