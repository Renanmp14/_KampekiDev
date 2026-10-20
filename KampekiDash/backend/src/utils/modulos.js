// Catálogo de MÓDULOS e a tradução módulo → recurso (v1.9 Fase 3).
//
// Esta é a fonte única da verdade da permissão. A distinção que a sustenta, e que
// o documento de definição levantou antes de qualquer código:
//
//   RECURSO  = o que o backend entende. Tem rota própria e pode ser barrado no
//              servidor, em leitura e em escrita. É trava REAL.
//   MÓDULO   = uma TELA. Várias telas olham para o mesmo recurso (Dash Custos,
//              Custos, Análise por Período, Visões avançadas e Backup todas
//              pedem GET /api/custos). Esconder a tela é trava de INTERFACE.
//
// Decisão registrada (19/10/2026): basta esconder as telas. Quem tem só
// `dash.custos` não lança, não edita, não apaga e não vê as outras telas — isso é
// garantido no servidor. Não se promete que ela esteja impedida de LER os mesmos
// números chamando a API direto, porque para o servidor Dash Custos e Custos são
// a mesma consulta. Isolar dado por submódulo exigiria endpoints recortados, que
// ficaram fora do escopo.
//
// Por isso cada módulo declara DUAS listas:
//   `le`      — os recursos que aquela TELA precisa carregar para funcionar. Não
//               é só o recurso "principal": a tela de Custos lê fornecedor,
//               itens, tag, subcategorias e categorias além de custos. Errar
//               isto não deixa a tela mais segura, deixa ela QUEBRADA (403 no
//               meio do carregamento).
//   `escreve` — os recursos em que aquela tela grava. Vazio nos dashboards, que
//               é o que torna "dashboard só leitura" verdade por construção.

export const SECOES = [
  'Dashboards', 'Lançamentos', 'Recorrentes', 'Caixa', 'Notas', 'Backup', 'Sistema',
];

export const MODULOS = [
  // --- Dashboards: nenhum escreve ------------------------------------------
  {
    id: 'dash.custos', secao: 'Dashboards', rotulo: 'Dash Custos',
    le: ['custos', 'categorias'], escreve: [],
  },
  {
    id: 'dash.folha', secao: 'Dashboards', rotulo: 'Dash Folha',
    le: ['folha', 'tag', 'categorias'], escreve: [],
  },
  {
    id: 'dash.periodo', secao: 'Dashboards', rotulo: 'Análise por Período',
    le: ['custos', 'folha', 'tag', 'categorias'], escreve: [],
  },
  {
    id: 'dash.avancado', secao: 'Dashboards', rotulo: 'Visões avançadas',
    le: ['custos', 'categorias'], escreve: [],
  },

  // --- Lançamentos ---------------------------------------------------------
  {
    id: 'lanc.custos', secao: 'Lançamentos', rotulo: 'Custos',
    // A tela de Custos é a que carrega mais coisa: selects de fornecedor, item e
    // tag, o catálogo de subcategorias/categorias e os itens a classificar.
    le: ['custos', 'fornecedor', 'itens', 'tag', 'subcategorias', 'categorias'],
    escreve: ['custos'],
  },
  {
    id: 'lanc.folha', secao: 'Lançamentos', rotulo: 'Folha',
    le: ['folha', 'tag'], escreve: ['folha'],
  },
  {
    id: 'lanc.fornecedor', secao: 'Lançamentos', rotulo: 'Fornecedor',
    le: ['fornecedor'], escreve: ['fornecedor'],
  },
  {
    id: 'lanc.tag', secao: 'Lançamentos', rotulo: 'Tag',
    le: ['tag'], escreve: ['tag'],
  },
  {
    id: 'lanc.itens', secao: 'Lançamentos', rotulo: 'Itens',
    // Lê custos por causa de "itens a classificar"; grava subcategorias porque o
    // modal "Subcategorias" vive nesta tela.
    le: ['itens', 'tag', 'custos', 'subcategorias', 'categorias'],
    escreve: ['itens', 'subcategorias'],
  },
  {
    id: 'lanc.categorias', secao: 'Lançamentos', rotulo: 'Categorias',
    // Módulo NOVO, que a tabela do documento de definição não tinha: a tela de
    // Categorias nasceu na Fase 1, depois que o documento foi escrito. Sem ele a
    // tela ficaria sem permissão nenhuma.
    // Grava `subcategorias` por causa do "+ Subcategoria" (que chama
    // POST /api/itens/subcategorias) — ver a nota sobre granularidade no fim.
    le: ['categorias', 'subcategorias'],
    escreve: ['categorias', 'subcategorias'],
  },

  // --- Recorrentes ---------------------------------------------------------
  {
    id: 'recorrentes', secao: 'Recorrentes', rotulo: 'Recorrentes',
    // "Processar" GRAVA CUSTOS — daí `custos` na escrita. É a única tela fora de
    // Lançamentos que escreve em custos, e vale ter isso explícito.
    le: ['recorrentes', 'custos', 'itens', 'fornecedor', 'tag', 'categorias'],
    escreve: ['recorrentes', 'custos'],
  },

  // --- Caixa (módulo desacoplado) ------------------------------------------
  {
    id: 'caixa', secao: 'Caixa', rotulo: 'Caixa',
    le: ['caixa'], escreve: ['caixa'],
  },

  // --- Notas ---------------------------------------------------------------
  {
    id: 'notas.validacao', secao: 'Notas', rotulo: 'Validação de notas',
    // O id foi RESERVADO na Fase 3, antes de a tela existir — e foi isso que
    // permitiu entregar as permissões primeiro sem retrabalho: a Fase 2 apenas
    // tirou a marca de `reservado`, e nenhum usuário já cadastrado precisou ser
    // reeditado para ganhar o módulo.
    le: ['custos', 'fornecedor', 'tag', 'categorias', 'notas'],
    escreve: ['notas'],
  },

  // --- Backup --------------------------------------------------------------
  {
    id: 'backup', secao: 'Backup', rotulo: 'Saída (Backup mensal)',
    le: ['custos', 'folha', 'categorias'], escreve: [],
  },

  // --- Sistema -------------------------------------------------------------
  {
    id: 'sistema.config', secao: 'Sistema', rotulo: 'Configurações',
    // Só lê /api/config e /api/version, que não são recursos protegidos.
    le: [], escreve: [],
  },
  {
    id: 'sistema.usuarios', secao: 'Sistema', rotulo: 'Usuários e permissões',
    // Quem NÃO tem este módulo não vê usuário nenhum — nem o próprio cadastro,
    // nem a lista. Senão qualquer um se promoveria.
    le: ['usuarios'], escreve: ['usuarios'],
  },
];

export const IDS_MODULOS = MODULOS.map((m) => m.id);

const porId = new Map(MODULOS.map((m) => [m.id, m]));

/** O módulo existe no catálogo? */
export function moduloExiste(id) {
  return porId.has(String(id || '').trim());
}

/** Descarta ids desconhecidos (um `.env` ou uma linha da planilha pode ter
 *  módulo de uma versão futura, ou escrito errado). Preserva a ordem do catálogo. */
export function normalizarModulos(lista) {
  if (!Array.isArray(lista)) return null;
  const pedidos = new Set(lista.map((m) => String(m || '').trim()).filter(Boolean));
  return IDS_MODULOS.filter((id) => pedidos.has(id));
}

/**
 * Módulos efetivos de um usuário.
 *
 * `null`/`undefined` significa "não declarado" e vale TODOS os módulos — este é o
 * ponto de COMPATIBILIDADE mais importante da Fase 3: é o comportamento da 1.8.3
 * e de todo `.env` já instalado (o admin do cliente e o da VM). Uma versão que
 * trocasse esse padrão por "nenhum módulo" trancaria o cliente fora do sistema.
 *
 * Lista VAZIA é diferente de não declarada: é uma escolha explícita de não dar
 * módulo nenhum.
 */
export function modulosEfetivos(modulos) {
  if (modulos === null || modulos === undefined) return [...IDS_MODULOS];
  const norm = normalizarModulos(modulos);
  return norm === null ? [...IDS_MODULOS] : norm;
}

/** Tem o módulo? (depois de aplicar a regra de compatibilidade) */
export function temModulo(modulos, id) {
  return modulosEfetivos(modulos).includes(String(id || '').trim());
}

function recursosDe(modulos, campo) {
  const out = new Set();
  for (const id of modulosEfetivos(modulos)) {
    const m = porId.get(id);
    if (m) for (const r of m[campo]) out.add(r);
  }
  return out;
}

/** Recursos que o usuário pode LER, somando o que cada tela dele carrega. */
export function recursosLegiveis(modulos) {
  return recursosDe(modulos, 'le');
}

/** Recursos em que o usuário pode GRAVAR (ainda sujeito ao perfil admin). */
export function recursosEscreviveis(modulos) {
  return recursosDe(modulos, 'escreve');
}

export function podeLerRecurso(modulos, recurso) {
  return recursosLegiveis(modulos).has(String(recurso || '').trim());
}

/**
 * Escrever é a SOMA DE DUAS COISAS: ter um módulo que grava naquele recurso E ter
 * perfil admin. Um admin que só tem `dash.custos` não escreve nada — não porque o
 * perfil o impeça, mas porque nenhum módulo dele grava. É o que torna
 * "dashboard só leitura" verdade por construção, e não por esconder botão.
 */
export function podeEscreverRecurso(modulos, recurso, ehAdmin) {
  if (!ehAdmin) return false;
  return recursosEscreviveis(modulos).has(String(recurso || '').trim());
}

/** Catálogo para a tela de usuários montar a árvore, agrupado por seção. */
export function catalogoPorSecao() {
  return SECOES
    .map((secao) => ({
      secao,
      modulos: MODULOS
        .filter((m) => m.secao === secao)
        .map((m) => ({
          id: m.id,
          rotulo: m.rotulo,
          escreve: m.escreve.length > 0,
          reservado: Boolean(m.reservado),
        })),
    }))
    .filter((s) => s.modulos.length > 0);
}

// --- Nota de granularidade, registrada de propósito -------------------------
// `lanc.categorias` grava em `subcategorias`, que é o mesmo recurso que
// `lanc.itens` grava — então dar a tela de Categorias a alguém também o deixa
// criar/editar/excluir SUBCATEGORIA pela API, ainda que a tela dele não ofereça.
// Não deixa ele mexer em ITENS nem em CUSTOS (recursos distintos).
//
// Isso é consequência direta da decisão "basta esconder as telas": a trava é por
// recurso, e as rotas de subcategoria moram sob /api/itens/subcategorias. Separar
// de verdade pediria mover essas rotas para um router próprio e mexer no
// frontend — fora do escopo desta versão, e registrado aqui para não parecer
// descuido.
