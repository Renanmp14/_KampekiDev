// Catálogo de categorias no frontend (v1.9).
//
// Até a 1.8.3 a lista de categorias de folha estava COPIADA COMO TEXTO em quatro
// lugares (pages/Custos.jsx, pages/Itens.jsx, utils/agg.js e
// dash/DashCustos.jsx). Era essa duplicação que fazia "criar uma categoria nova"
// exigir alterar o programa: a categoria podia nascer no backend e ainda assim a
// tela não pedia a Tag, e o gráfico de composição a jogava em "Outros".
//
// Agora existe UM catálogo, carregado do backend e guardado aqui no módulo. O
// estado é de módulo (e não um contexto React) de propósito: `isFolha` e
// `grupoDe` são chamados dentro de `useMemo` em vários arquivos e precisam
// continuar SÍNCRONOS — a mesma razão pela qual o backend mantém o catálogo em
// memória para o `exigeTag`.
//
// Consequência a respeitar em quem usa: como mudar o módulo não dispara render,
// a página deve dar `await carregarCategorias()` DENTRO do mesmo efeito que
// carrega seus dados, antes do `setState` — assim o render que mostra os dados já
// lê o catálogo certo.
import { categoriasApi } from '../api/resources.js';

export const GRUPOS_CATEGORIA = ['CMV', 'Despesas', 'Folha', 'Outros'];

// Semente igual à do backend (utils/switch-categoria.js). Vale enquanto o
// catálogo não chegou e se a chamada falhar — nesse caso a tela se comporta
// exatamente como a 1.8.3, em vez de ficar sem categoria nenhuma.
const SEMENTE = [
  { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV' },
  { CATEGORIA: 'DESPESA ADMINISTRATIVA', COMPORTAMENTO: 'custo', GRUPO: 'Despesas' },
  { CATEGORIA: 'DISTRIBUIÇÃO DE LUCRO', COMPORTAMENTO: 'custo', GRUPO: 'Despesas' },
  { CATEGORIA: 'FOLHA CANOAS', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
  { CATEGORIA: 'FOLHA POA', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
  { CATEGORIA: 'FOLHA TELE', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
];

// Cores dos grupos no gráfico de composição — derivadas do brand Kampeki, os
// mesmos valores que estavam fixos em DashCustos.jsx.
export const CORES_GRUPO = {
  CMV: '#ff8b7c',
  Despesas: '#4f868f',
  Folha: '#bfcb7f',
  Outros: '#d7c4b6',
};

export const normCat = (c) => String(c || '').trim().toUpperCase();

let catalogo = new Map(); // CATEGORIA (UPPER) -> { COMPORTAMENTO, GRUPO, ATIVO }
let carregado = false;
let emVoo = null;

function indexar(lista) {
  const m = new Map();
  for (const c of lista || []) {
    const nome = normCat(c?.CATEGORIA);
    if (!nome) continue;
    m.set(nome, {
      COMPORTAMENTO: String(c.COMPORTAMENTO || '').toLowerCase() === 'folha' ? 'folha' : 'custo',
      GRUPO: GRUPOS_CATEGORIA.find((g) => g.toLowerCase() === String(c.GRUPO || '').trim().toLowerCase()) || 'Outros',
      ATIVO: c.ATIVO !== false && normCat(c.ATIVO) !== 'NAO',
    });
  }
  return m;
}

const SEMEADO = indexar(SEMENTE);

/**
 * Carrega o catálogo do backend. Chamadas simultâneas compartilham a mesma
 * promessa (várias telas podem montar juntas), e a releitura é explícita: passe
 * `{ forcar: true }` depois de criar/editar uma categoria.
 *
 * Nunca rejeita: numa falha o catálogo anterior é preservado (ou a semente
 * assume), porque uma tela de lançamento sem categorias é pior que um catálogo
 * um pouco velho.
 */
export function carregarCategorias({ forcar = false } = {}) {
  if (carregado && !forcar) return Promise.resolve(listarCategorias());
  if (emVoo && !forcar) return emVoo;
  emVoo = categoriasApi.listar({ incluirInativas: true })
    .then((lista) => {
      if (Array.isArray(lista) && lista.length) {
        catalogo = indexar(lista);
        carregado = true;
      }
      emVoo = null;
      return listarCategorias();
    })
    .catch(() => {
      emVoo = null;
      return listarCategorias();
    });
  return emVoo;
}

function mapaAtual() {
  return catalogo.size ? catalogo : SEMEADO;
}

/** Entrada do catálogo, ou null. Inclui inativas: o histórico precisa resolver. */
export function categoriaInfo(categoria) {
  const key = normCat(categoria);
  if (!key) return null;
  return mapaAtual().get(key) || SEMEADO.get(key) || null;
}

/** Categorias ativas, ordenadas — alimenta os selects de lançamento. */
export function listarCategorias({ incluirInativas = false } = {}) {
  return [...mapaAtual().entries()]
    .filter(([, v]) => incluirInativas || v.ATIVO)
    .map(([CATEGORIA, v]) => ({ CATEGORIA, ...v }))
    .sort((a, b) => a.CATEGORIA.localeCompare(b.CATEGORIA));
}

export function nomesCategorias(opcoes) {
  return listarCategorias(opcoes).map((c) => c.CATEGORIA);
}

/**
 * A categoria se comporta como folha? É o que decide se a tela mostra e exige o
 * campo Tag. Mantida com a MESMA assinatura do `isFolha` local que existia em
 * Custos.jsx e Itens.jsx, para os pontos de uso não mudarem de forma.
 *
 * Fallback na semente quando a categoria não está no catálogo — idêntico ao
 * backend, para a tela nunca pedir Tag onde o servidor não pede (e vice-versa,
 * que é o caso ruim: o custo ser recusado sem a tela explicar por quê).
 */
export function isFolha(categoria) {
  return categoriaInfo(categoria)?.COMPORTAMENTO === 'folha';
}

/** Grupo de gestão onde a categoria soma nos dashboards de Custos. */
export function grupoDe(categoria) {
  return categoriaInfo(categoria)?.GRUPO || 'Outros';
}

/**
 * Grupos presentes no catálogo, na ordem canônica, para os gráficos de
 * composição. "Outros" entra sempre: ele recolhe o que está fora dos grupos —
 * inclusive custos SEM categoria (itens "a classificar") —, o que mantém o Total
 * honesto, como a nota original em utils/agg.js já registrava.
 */
export function gruposAtivos() {
  const usados = new Set(listarCategorias({ incluirInativas: true }).map((c) => c.GRUPO));
  usados.add('Outros');
  return GRUPOS_CATEGORIA.filter((g) => usados.has(g));
}

/** Classe do badge de categoria. Deriva do COMPORTAMENTO e do GRUPO em vez de
 *  casar o nome por prefixo ('FOLHA...'), que era o que format.js fazia — uma
 *  categoria de folha com outro nome ficava sem o badge verde. */
export function classeBadge(categoria) {
  const info = categoriaInfo(categoria);
  if (!info) return 'badge badge-default';
  if (info.COMPORTAMENTO === 'folha') return 'badge badge-folha';
  if (info.GRUPO === 'CMV') return 'badge badge-cmv';
  if (info.GRUPO === 'Despesas') return 'badge badge-desp';
  return 'badge badge-default';
}
