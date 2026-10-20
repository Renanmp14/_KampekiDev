import { api, setToken, setPerfil, setModulos } from './client.js';

export async function login(email, password) {
  const data = await api.post('/auth/login', { email, password });
  setToken(data.token);
  setPerfil(data.perfil); // 'admin' | 'leitura' — a interface esconde o que não pode
  // v1.9: os módulos liberados montam o menu e liberam as rotas. Resposta sem o
  // campo (backend 1.8.3) deixa os módulos indefinidos = todos.
  setModulos(data.modulos);
  return data;
}

export const getConfig = () => api.get('/config');

// Uso de células da planilha (informativo, contra o limite de 10M do Sheets).
export const getCellUsage = () => api.get('/meta/cell-usage');

// Fábrica de CRUD simples para os recursos de cadastro.
// `opcoes` chega até o client.js: { fresh: true } marca a requisição como
// "quero o dado deste instante" (é o que o botão ↻ Atualizar usa).
function crud(base) {
  return {
    listar: (opcoes) => api.get(base, opcoes),
    criar: (body) => api.post(base, body),
    atualizar: (uuid, body) => api.put(`${base}/${uuid}`, body),
    remover: (uuid) => api.del(`${base}/${uuid}`),
  };
}

export const fornecedorApi = {
  ...crud('/fornecedor'),
  importar: (rows) => api.post('/fornecedor/import', { rows }),
};
export const tagApi = crud('/tag');
// Caixa (dinheiro físico) — CRUD simples; MES_ANO/ANO vêm derivados do backend.
export const caixaApi = crud('/caixa');
export const itensApi = {
  ...crud('/itens'),
  subcategorias: () => api.get('/itens/subcategorias'),
  subcategoriasGestao: () => api.get('/itens/subcategorias-gestao'),
  categorias: () => api.get('/itens/categorias'),
  criarSubcategoria: (body) => api.post('/itens/subcategorias', body),
  // { SUB_CATEGORIA (atual), NOVO_NOME, NOVA_CATEGORIA }
  editarSubcategoria: (body) => api.post('/itens/subcategorias/editar', body),
  removerSubcategoria: (SUB_CATEGORIA) => api.post('/itens/subcategorias/remover', { SUB_CATEGORIA }),
  reprocessarTags: () => api.post('/itens/reprocessar-tags'),
  // Edição em massa: { ITEM_UUIDS, campo: 'SUB_CATEGORIA'|'TAG', valor }
  atualizarEmMassa: (body) => api.post('/itens/bulk', body),
  importar: (rows) => api.post('/itens/import', { rows }),
};
export const custosApi = {
  ...crud('/custos'),
  // Recorte por DATA_NOTA (DD/MM/YYYY) — usado pelo calendário de Recorrentes
  // para carregar só o intervalo visível em vez da base inteira.
  listarPeriodo: (dataInicio, dataFim, opcoes) => api.get(
    `/custos?dataInicio=${encodeURIComponent(dataInicio)}&dataFim=${encodeURIComponent(dataFim)}`,
    opcoes,
  ),
  // extra pode conter { fallbackMesAno } para datar linhas sem data.
  importar: (rows, extra = {}) => api.post('/custos/import', { rows, ...extra }),
  // notas: [{ CHAVE_NFE, NUM_NOTA, DATA_NOTA, FORNECEDOR, itens: [...] }]
  importarXml: (notas) => api.post('/custos/import-xml', { notas }),
  // NFS-e (PDF): { chaveNfse, numNota, dataNota, fornecedor, item, valor }
  importarNfse: (payload) => api.post('/custos/import-nfse', payload),
  // Lote de NFS-e (vários PDFs): { notas: [ { chaveNfse, ... } ] }
  importarNfseLote: (notas) => api.post('/custos/import-nfse-lote', { notas }),
  atualizarEmMassa: (body) => api.post('/custos/bulk', body),
  removerEmMassa: (uuids) => api.post('/custos/bulk-delete', { uuids }),
  itensAClassificar: (opcoes) => api.get('/custos/itens-a-classificar', opcoes),
  classificar: (body) => api.post('/custos/classificar', body),
  classificarLote: (body) => api.post('/custos/classificar-lote', body),
  // Lote com subcategorias variadas: { classificacoes: [{ ITEM_UUID, SUB_CATEGORIA }] }
  classificarLoteVariado: (body) => api.post('/custos/classificar-lote-variado', body),
};
// Categorias cadastráveis (v1.9). A categoria carrega um COMPORTAMENTO
// ('folha' | 'custo') — que é o que liga a exigência de TAG e a entrada no
// módulo Folha — e um GRUPO, onde ela soma nos dashboards.
export const categoriasApi = {
  listar: ({ incluirInativas = false } = {}) => api.get(
    incluirInativas ? '/categorias?incluirInativas=1' : '/categorias',
  ),
  opcoes: () => api.get('/categorias/opcoes'),
  gestao: () => api.get('/categorias/gestao'),
  // Prévia antes de salvar: quantos custos/itens uma troca de comportamento
  // reinterpreta, e quanto valor entra ou sai do módulo Folha.
  impacto: (body) => api.post('/categorias/impacto', body),
  criar: (body) => api.post('/categorias', body),
  // { CATEGORIA, NOVO_NOME?, NOVO_COMPORTAMENTO?, NOVO_GRUPO?, confirmado? }
  editar: (body) => api.post('/categorias/editar', body),
  definirAtivo: (CATEGORIA, ATIVO) => api.post('/categorias/ativo', { CATEGORIA, ATIVO }),
  remover: (CATEGORIA) => api.post('/categorias/remover', { CATEGORIA }),
};

export const folhaApi = crud('/folha');

// Conferência de notas (v1.9 Fase 2). O agrupamento em notas é feito no
// BACKEND — ele precisa calcular o total e a contagem de linhas na hora de
// gravar o visto, senão a detecção de "alterada após a validação" mentiria.
// Ver o cabeçalho de backend/src/services/notas.js.
export const notasApi = {
  listar: (opcoes) => api.get('/notas', opcoes),
  validar: (chaves) => api.post('/notas/validar', { chaves }),
  invalidar: (chaves) => api.post('/notas/invalidar', { chaves }),
};

// Usuários e permissões (v1.9 Fase 3). Só alcançável por quem tem o módulo
// `sistema.usuarios` — o backend barra o recurso inteiro para os demais.
export const usuariosApi = {
  listar: () => api.get('/usuarios'),
  // Catálogo de módulos para a árvore de marcar/desmarcar. Vem do backend de
  // propósito: é a MESMA fonte que o middleware usa para decidir.
  modulos: () => api.get('/usuarios/modulos'),
  perfis: () => api.get('/usuarios/perfis'),
  criar: (body) => api.post('/usuarios', body),
  atualizar: (uuid, body) => api.put(`/usuarios/${uuid}`, body),
  remover: (uuid) => api.del(`/usuarios/${uuid}`),
  // { uuids: [] } (vazio = todos). Devolve a linha USUARIOS_JSON=... com o HASH.
  exportar: (uuids = []) => api.post('/usuarios/exportar', { uuids }),
};

// Custos recorrentes: templates, exceções pontuais e o "colocar em dia".
// Não existe gatilho automático — nada é lançado sem alguém clicar em processar.
export const recorrentesApi = {
  ...crud('/recorrentes'),
  frequencias: () => api.get('/recorrentes/frequencias'),
  // Prévia (leitura pura): o que seria lançado agora + a contagem de vencidas.
  pendentes: (opcoes) => api.get('/recorrentes/pendentes', opcoes),
  // uuids opcional restringe a um ou mais templates.
  processar: (uuids) => api.post('/recorrentes/processar', uuids ? { uuids } : {}),
  // Cancelamento a partir de uma data (default hoje): grava DATA_FIM na véspera.
  cancelar: (uuid, aPartirDe) => api.post(`/recorrentes/${uuid}/cancelar`, { aPartirDe }),
  excecoes: (template, opcoes) => api.get(
    template ? `/recorrentes/excecoes?template=${encodeURIComponent(template)}` : '/recorrentes/excecoes',
    opcoes,
  ),
  // Upsert por (template, data): salvar duas vezes na mesma data substitui.
  salvarExcecao: (body) => api.post('/recorrentes/excecoes', body),
  removerExcecao: (uuid) => api.del(`/recorrentes/excecoes/${uuid}`),
};
