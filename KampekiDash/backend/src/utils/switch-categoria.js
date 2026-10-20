// Mapeamento SUB_CATEGORIA → CATEGORIA.
// CATEGORIA é sempre derivada pela aplicação, nunca enviada pelo frontend.

export const categoriaMap = {
  // CMV
  'ALIMENTOS EM GERAL': 'CMV',
  'HORTIFRUTI': 'CMV',
  'BEBIDAS': 'CMV',
  'DESTILADOS': 'CMV',
  'CERVEJA': 'CMV',
  'DOCES': 'CMV',
  'PRODUTO ORIENTAL': 'CMV',
  'VINHOS E ESPUMANTES': 'CMV',
  'CAMARÃO': 'CMV',
  'PEIXES': 'CMV',
  'POLVO': 'CMV',
  'OSTRA': 'CMV',
  'SALMÃO': 'CMV',
  'ATUM': 'CMV',
  'BLUEFIN': 'CMV',
  'WAGYU': 'CMV',
  'GELO': 'CMV',
  'EMBALAGENS': 'CMV',
  'CARNE VERMELHA': 'CMV',
  'MOTOBOY CASA': 'CMV',
  'MOTOBOY OCTO': 'CMV',
  // FOLHA CANOAS
  'INSUMOS FUNCIONÁRIOS': 'FOLHA CANOAS',
  'CARNE FUNCIONÁRIO': 'FOLHA CANOAS',
  'UNIFORME': 'FOLHA CANOAS',
  'FGTS': 'FOLHA CANOAS',
  'FOLHA CANOAS': 'FOLHA CANOAS',
  // FOLHA POA
  'FOLHA POA': 'FOLHA POA',
  // FOLHA TELE
  'FOLHA TELE': 'FOLHA TELE',
  // DESPESA ADMINISTRATIVA
  'MATERIAL DE OPERAÇÃO': 'DESPESA ADMINISTRATIVA',
  'MATERIAL LIMPEZA': 'DESPESA ADMINISTRATIVA',
  'PRODUTO DE LIMPEZA': 'DESPESA ADMINISTRATIVA',
  'MATERIAL DE MANUTENÇÃO': 'DESPESA ADMINISTRATIVA',
  'MANUTENÇÃO': 'DESPESA ADMINISTRATIVA',
  'MATERIAL ESCRITÓRIO': 'DESPESA ADMINISTRATIVA',
  'UTENSILIOS': 'DESPESA ADMINISTRATIVA',
  'MARKETING': 'DESPESA ADMINISTRATIVA',
  'MATERIAL DE MARKETING': 'DESPESA ADMINISTRATIVA',
  'SISTEMA': 'DESPESA ADMINISTRATIVA',
  'INTERNET': 'DESPESA ADMINISTRATIVA',
  'ALUGUEL CANOAS': 'DESPESA ADMINISTRATIVA',
  'ALUGUEL POA': 'DESPESA ADMINISTRATIVA',
  'GAS': 'DESPESA ADMINISTRATIVA',
  'GAS NATURAL': 'DESPESA ADMINISTRATIVA',
  'LUZ POA': 'DESPESA ADMINISTRATIVA',
  'TAXAS': 'DESPESA ADMINISTRATIVA',
  'TAXAS POA': 'DESPESA ADMINISTRATIVA',
  'ADVOGADO': 'DESPESA ADMINISTRATIVA',
  'SEGURANÇA': 'DESPESA ADMINISTRATIVA',
  'FRETE': 'DESPESA ADMINISTRATIVA',
  'ATIVO IMOBILIZADO': 'DESPESA ADMINISTRATIVA',
  'LOUÇAS': 'DESPESA ADMINISTRATIVA',
  // DESPESA ADMINISTRATIVA (complementos vindos da planilha de importação)
  'AGUA CANOAS': 'DESPESA ADMINISTRATIVA',
  'AGUA POA': 'DESPESA ADMINISTRATIVA',
  'LUZ CANOAS': 'DESPESA ADMINISTRATIVA',
  'SEGURANÇA DO TRABALHO': 'DESPESA ADMINISTRATIVA',
  'PLANO CELULAR': 'DESPESA ADMINISTRATIVA',
  'CONTABILIDADE': 'DESPESA ADMINISTRATIVA',
  'COLETA LIXO': 'DESPESA ADMINISTRATIVA',
  'ICMS CANOAS': 'DESPESA ADMINISTRATIVA',
  'ICMS POA': 'DESPESA ADMINISTRATIVA',
  // FOLHA CANOAS (complementos)
  'UTENSILIOS FUNCIONÁRIOS': 'FOLHA CANOAS',
  'FARMACIA': 'FOLHA CANOAS',
  // FOLHA TELE (complementos)
  'TELE ENTREGA': 'FOLHA TELE',
  // OUTROS
  'DISTRIBUIÇÃO DE LUCRO': 'DISTRIBUIÇÃO DE LUCRO',
};

// Lista ordenada de subcategorias FIXAS (definidas em código) para popular
// selects. As subcategorias criadas em runtime ficam em `dynamicMap` (abaixo).
export const subCategorias = Object.keys(categoriaMap);

// Categorias consideradas "folha" — exigem TAG no lançamento de custo.
// A partir da v1.9 esta lista é apenas a SEMENTE e o fallback: a aba CATEGORIA é
// a fonte da verdade e `exigeTag` consulta o catálogo dinâmico (abaixo).
export const CATEGORIAS_FOLHA = ['FOLHA CANOAS', 'FOLHA POA', 'FOLHA TELE'];

// Conjunto fixo de categorias possíveis (valores distintos do mapa), usado para
// validar/oferecer categorias ao criar uma subcategoria nova.
export const categoriasFixas = [...new Set(Object.values(categoriaMap))];

// --- Categorias cadastráveis (aba CATEGORIA, v1.9) -------------------------
// Antes da 1.9 as categorias eram os valores distintos do `categoriaMap` e o
// comportamento "é folha?" era a lista fixa acima — criar categoria nova exigia
// alterar o código e gerar versão. Agora a aba CATEGORIA manda, no MESMO padrão
// que a 1.4.1 aplicou às subcategorias: o código é semente + fallback.
//
// O catálogo vive em MEMÓRIA pelo mesmo motivo do `dynamicMap`: `exigeTag` é
// chamado no meio do fluxo de custos (custos.js, itens.js, recorrentes.js,
// folha.js, subcategoria.js — 8 pontos) e precisa continuar SÍNCRONO. Tornar a
// lista dinâmica propaga os sete comportamentos de uma vez, sem tocar em nenhum
// desses chamadores.

export const COMPORTAMENTOS = ['folha', 'custo'];
export const GRUPOS_CATEGORIA = ['CMV', 'Despesas', 'Folha', 'Outros'];

// Comportamento e grupo das categorias que existem hoje em código. É a semente
// da aba na primeira execução, e o fallback enquanto a aba não carregou.
// Os grupos reproduzem EXATAMENTE o agrupamento que os dashboards já faziam com
// a lista fixa (utils/agg.js e dash/DashCustos.jsx), para a 1.9 não mudar
// silenciosamente nenhum gráfico já existente.
export const categoriasSemente = [
  { CATEGORIA: 'CMV', COMPORTAMENTO: 'custo', GRUPO: 'CMV' },
  { CATEGORIA: 'DESPESA ADMINISTRATIVA', COMPORTAMENTO: 'custo', GRUPO: 'Despesas' },
  { CATEGORIA: 'DISTRIBUIÇÃO DE LUCRO', COMPORTAMENTO: 'custo', GRUPO: 'Despesas' },
  { CATEGORIA: 'FOLHA CANOAS', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
  { CATEGORIA: 'FOLHA POA', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
  { CATEGORIA: 'FOLHA TELE', COMPORTAMENTO: 'folha', GRUPO: 'Folha' },
];

export function normalizarComportamento(valor) {
  const c = String(valor || '').trim().toLowerCase();
  // Menor surpresa: só 'folha' liga a exigência de TAG. Qualquer outra coisa é
  // custo normal — um comportamento escrito errado nunca deve passar a exigir
  // TAG e arrastar lançamentos antigos para o módulo Folha por acidente.
  return c === 'folha' ? 'folha' : 'custo';
}

export function normalizarGrupo(valor) {
  const g = String(valor || '').trim().toLowerCase();
  const achado = GRUPOS_CATEGORIA.find((x) => x.toLowerCase() === g);
  return achado || 'Outros';
}

let catalogoMap = {}; // CATEGORIA (UPPER) -> { COMPORTAMENTO, GRUPO, ATIVO }

/**
 * Alimenta o catálogo em memória com as linhas da aba CATEGORIA.
 * Lista vazia LIMPA o catálogo — aí `exigeTag` e `grupoDeCategoria` voltam ao
 * fallback do código, que é o comportamento da 1.8.3.
 */
export function setCategoriasDinamicas(linhas) {
  const m = {};
  for (const l of linhas || []) {
    const cat = String(l?.CATEGORIA || '').trim().toUpperCase();
    if (!cat) continue;
    m[cat] = {
      COMPORTAMENTO: normalizarComportamento(l.COMPORTAMENTO),
      GRUPO: normalizarGrupo(l.GRUPO),
      // Só 'NAO' desativa: linha sem o campo (aba recém-criada, edição manual na
      // planilha) continua ativa, senão uma coluna em branco esconderia tudo.
      ATIVO: String(l.ATIVO ?? '').trim().toUpperCase() !== 'NAO',
    };
  }
  catalogoMap = m;
  return catalogoMap;
}

/** Lista o catálogo (da aba quando carregada; senão a semente do código). */
export function listarCategorias({ incluirInativas = false } = {}) {
  const entradas = Object.entries(catalogoMap);
  if (!entradas.length) {
    return categoriasSemente.map((c) => ({ ...c, ATIVO: true }));
  }
  return entradas
    .filter(([, v]) => incluirInativas || v.ATIVO)
    .map(([CATEGORIA, v]) => ({
      CATEGORIA, COMPORTAMENTO: v.COMPORTAMENTO, GRUPO: v.GRUPO, ATIVO: v.ATIVO,
    }))
    .sort((a, b) => a.CATEGORIA.localeCompare(b.CATEGORIA));
}

/** Nomes das categorias ativas — é o que valida uma subcategoria nova. */
export function nomesCategorias({ incluirInativas = false } = {}) {
  return listarCategorias({ incluirInativas }).map((c) => c.CATEGORIA);
}

/** Entrada do catálogo de uma categoria, ou null. Inclui as inativas: o
 *  histórico tem de continuar sendo resolvido depois de desativar a categoria. */
export function categoriaInfo(categoria) {
  const key = String(categoria || '').trim().toUpperCase();
  if (!key) return null;
  if (catalogoMap[key]) return catalogoMap[key];
  const semente = categoriasSemente.find((c) => c.CATEGORIA === key);
  return semente ? { ...semente, ATIVO: true } : null;
}

/** Grupo de gestão onde a categoria soma nos dashboards de Custos. */
export function grupoDeCategoria(categoria) {
  return categoriaInfo(categoria)?.GRUPO || 'Outros';
}

// --- Subcategorias dinâmicas (aba SUBCATEGORIA) ----------------------------
// Estendem o mapa fixo do código. Carregadas uma vez no boot e recarregadas ao
// criar uma subcategoria nova; ficam em memória para que `categoriaDe` continue
// síncrono (usado em vários pontos do lançamento de custo).
let dynamicMap = {}; // SUB (UPPER) -> CATEGORIA

export function setSubcategoriasDinamicas(pares) {
  const m = {};
  for (const { SUB_CATEGORIA, CATEGORIA } of pares || []) {
    const sub = String(SUB_CATEGORIA || '').trim().toUpperCase();
    const cat = String(CATEGORIA || '').trim().toUpperCase();
    if (sub && cat) m[sub] = cat;
  }
  dynamicMap = m;
  return dynamicMap;
}

// A partir da v1.4.1 a aba SUBCATEGORIA é a fonte da verdade das subcategorias
// (semeada com o mapa fixo no boot — ver services/subcategoria.js), o que permite
// editar/mover/excluir inclusive as "fixas". O `categoriaMap` do código passa a
// ser apenas a SEMENTE inicial + um fallback de resolução.

// Lista as subcategorias (da aba, quando carregada), ordenada, para os selects.
export function listarSubcategorias() {
  const dyn = Object.entries(dynamicMap);
  if (dyn.length) {
    return dyn
      .map(([sub, cat]) => ({ SUB_CATEGORIA: sub, CATEGORIA: cat }))
      .sort((a, b) => a.SUB_CATEGORIA.localeCompare(b.SUB_CATEGORIA));
  }
  // Fallback: aba ainda não semeada/carregada — usa o mapa fixo do código.
  return subCategorias
    .map((sub) => ({ SUB_CATEGORIA: sub, CATEGORIA: categoriaMap[sub] }))
    .sort((a, b) => a.SUB_CATEGORIA.localeCompare(b.SUB_CATEGORIA));
}

export function categoriaDe(subCategoria) {
  if (!subCategoria) return null;
  const key = String(subCategoria).trim().toUpperCase();
  // Dinâmico (aba) primeiro — edições/movimentações prevalecem; código é fallback.
  return dynamicMap[key] || categoriaMap[key] || null;
}

/**
 * A categoria se comporta como FOLHA? É o eixo de sete comportamentos do sistema
 * (exige TAG no lançamento, o item guarda TAG, o recorrente carrega a TAG, mover
 * subcategoria para fora limpa a TAG, e o custo vira linha da Folha — entrando no
 * Dash Folha e na Análise por Período). Até a 1.8.3 consultava a lista fixa
 * `CATEGORIAS_FOLHA`; agora consulta o catálogo da aba CATEGORIA.
 *
 * Continua SÍNCRONO de propósito: é chamado no meio do fluxo de custos, e tornar
 * esta função assíncrona obrigaria a mexer nos 8 chamadores.
 *
 * Fallback: categoria que não está no catálogo (aba vazia, boot antes da carga,
 * ou um nome digitado à mão na planilha) cai na lista fixa do código — é
 * exatamente o comportamento da 1.8.3, o que mantém toda instalação existente
 * funcionando mesmo se a aba CATEGORIA nunca for preenchida.
 */
export function exigeTag(categoria) {
  const info = categoriaInfo(categoria);
  if (info) return info.COMPORTAMENTO === 'folha';
  return CATEGORIAS_FOLHA.includes(String(categoria || '').trim().toUpperCase());
}
