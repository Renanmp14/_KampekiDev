import { getSheets, getSpreadsheetId } from '../config/google.js';

// Linha 1 = cabeçalho, linha 2 = notas/instrução, dados a partir da linha 3.
export const HEADER_ROW = 1;
export const DATA_START_ROW = 3;

// Definição das abas e seus cabeçalhos (ordem das colunas importa).
export const TABS = {
  FORNECEDOR: ['UUID', 'NOME_FORNECEDOR'],
  TAG: ['UUID', 'TAG'],
  ITENS: ['UUID', 'DESCRICAO_ITEM', 'SUB_CATEGORIA', 'CATEGORIA', 'TAG'],
  SUBCATEGORIA: ['UUID', 'SUB_CATEGORIA', 'CATEGORIA'],
  // Categorias cadastráveis (v1.9). COMPORTAMENTO decide se a categoria exige
  // TAG e entra no módulo Folha ('folha' | 'custo'); GRUPO é onde ela soma nos
  // dashboards de Custos; ATIVO tira do select sem apagar o histórico.
  // Semeada uma única vez a partir do mapa do código — ver services/categoria.js.
  CATEGORIA: ['UUID', 'CATEGORIA', 'COMPORTAMENTO', 'GRUPO', 'ATIVO'],
  // Usuários e permissões (v1.9 Fase 3). HASH_SENHA guarda bcrypt — a senha em
  // claro NUNCA é gravada, porque a planilha é aberta no dia a dia e qualquer
  // pessoa com acesso a ela leria as senhas de todos. MODULOS é lista separada
  // por vírgula ("dash.custos,dash.folha"); VAZIO significa "não declarado" e
  // vale TODOS os módulos, que é o comportamento compatível com o .env antigo.
  USUARIOS: [
    'UUID', 'EMAIL', 'NOME', 'HASH_SENHA', 'PERFIL', 'MODULOS', 'ATIVO', 'CRIADO_EM',
  ],
  // Conferência de notas (v1.9 Fase 2). UMA LINHA POR NOTA VALIDADA — não por
  // lançamento: marcar numa coluna de CUSTOS custaria N células por nota e
  // alargaria a aba mais pesada do sistema, além de escrever na mesma faixa dos
  // dados fiscais.
  //
  // TOTAL_NA_VALIDACAO e LINHAS_NA_VALIDACAO são o que permite dizer "alterada
  // após a validação": uma nota conferida hoje pode ser editada amanhã (valor
  // corrigido, item excluído, linha nova no mesmo número). Guardando o total e a
  // contagem DO MOMENTO do visto, a tela compara com o estado atual e sinaliza a
  // divergência em vez de exibir um ✓ que já não corresponde. Sem esses dois
  // campos o controle envelhece em silêncio — e um controle que mente é pior que
  // nenhum.
  NOTAS_VALIDACAO: [
    'UUID', 'CHAVE_NOTA', 'FORNECEDOR', 'NUM_NOTA', 'DATA_NOTA',
    'VALIDADO_POR', 'VALIDADO_EM', 'TOTAL_NA_VALIDACAO', 'LINHAS_NA_VALIDACAO',
  ],
  CUSTOS: [
    'UUID', 'DATA_NOTA', 'NUM_NOTA', 'MES_ANO', 'MES_NUM', 'ANO',
    'DIA_MES_ANO', 'FORNECEDOR', 'ITEM', 'SUB_CATEGORIA', 'CATEGORIA',
    'QTD', 'VALOR_UNIT', 'VALOR_TOTAL', 'TAG', 'CHAVE_NFE', 'UUID_RECORRENTE',
  ],
  FOLHA: [
    'UUID', 'MES_ANO', 'MES_NUM', 'ANO', 'TAG', 'ITEM_FOLHA', 'VALOR', 'OBSERVACAO',
  ],
  // Caixa (dinheiro físico) — módulo desacoplado: não se relaciona com CUSTOS,
  // ITENS ou FOLHA. MES_ANO/ANO não são gravados: derivam de DATA na leitura.
  CAIXA: ['UUID', 'DATA', 'TIPO', 'DESCRICAO', 'VALOR', 'PESSOA'],
  // Templates de custo recorrente. ITEM guarda o UUID do item (estável contra
  // renomeação); SUB_CATEGORIA/CATEGORIA/TAG são cópia só para exibir no
  // calendário — na gravação do custo valem os do item, que é a fonte da verdade.
  // DATA_CORTE é o piso imutável (segura o retroativo) e ULTIMO_LANCAMENTO é só
  // atalho de leitura; a trava de duplicidade é o UUID_RECORRENTE em CUSTOS.
  CUSTOS_RECORRENTES: [
    'UUID', 'DESCRICAO', 'FORNECEDOR', 'ITEM', 'SUB_CATEGORIA', 'CATEGORIA', 'TAG',
    'QTD', 'VALOR_UNIT', 'NUM_NOTA', 'FREQUENCIA', 'DIA_BASE', 'DATA_INICIO',
    'DATA_FIM', 'DATA_CORTE', 'ULTIMO_LANCAMENTO', 'ATIVO',
  ],
  // Exceções pontuais de um template numa data específica. ACAO: 'alterar'
  // (sobrepõe os campos) ou 'pular' (aquela ocorrência não acontece).
  // A 1ª coluna se chama UUID (e não UUID_EXCECAO, como rascunhado na spec)
  // porque TODAS as primitivas daqui — findRowByUuid, updateRowByUuid,
  // deleteRowsByUuid, updateCellsByUuid — localizam a linha pelo campo `UUID`.
  CUSTOS_RECORRENTES_EXCECOES: [
    'UUID', 'UUID_TEMPLATE', 'DATA_EXCECAO', 'ACAO', 'DESCRICAO', 'FORNECEDOR',
    'ITEM', 'SUB_CATEGORIA', 'CATEGORIA', 'TAG', 'QTD', 'VALOR_UNIT', 'NUM_NOTA',
  ],
};

// Converte índice de coluna (0-based) em letra(s) A1 (0->A, 26->AA).
function colLetter(idx) {
  let s = '';
  let n = idx;
  do {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

function lastColLetter(tab) {
  return colLetter(TABS[tab].length - 1);
}

// Cache de metadados (sheetId por título) — recarregado em initSheets.
let sheetIdByTitle = {};

async function loadMetadata() {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  sheetIdByTitle = {};
  for (const s of meta.data.sheets || []) {
    sheetIdByTitle[s.properties.title] = s.properties.sheetId;
  }
  return meta;
}

export function getSheetId(tab) {
  return sheetIdByTitle[tab];
}

// Uso de células da planilha inteira (todas as abas) contra o limite do Google
// Sheets (10 milhões de células por planilha). O Google conta a GRADE de cada
// aba (rowCount × columnCount), incluindo células vazias dentro da grade — é
// exatamente esse número que se aproxima do limite. Retorna também o detalhe por
// aba, para depuração. Uma única chamada de metadados (barata).
export async function getCellUsage() {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(title,gridProperties(rowCount,columnCount)))',
  });
  const detalhe = (meta.data.sheets || []).map((s) => {
    const gp = s.properties.gridProperties || {};
    const rows = gp.rowCount || 0;
    const cols = gp.columnCount || 0;
    return { title: s.properties.title, rows, cols, cells: rows * cols };
  });
  const used = detalhe.reduce((sum, d) => sum + d.cells, 0);
  const limit = Number(process.env.SHEETS_CELL_LIMIT || 10_000_000);
  return { used, limit, sheets: detalhe };
}

// Expande, numa só chamada, a grade de todas as abas cuja largura é menor que o
// número de colunas definido em TABS. Não encolhe nada nem toca em dados.
async function alargarColunas() {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(sheetId,title,gridProperties(columnCount)))',
  });
  const requests = [];
  for (const s of meta.data.sheets || []) {
    const { title, sheetId } = s.properties;
    const necessarias = TABS[title]?.length;
    if (!necessarias) continue; // aba fora do TABS: não é nossa, não mexe
    const atual = s.properties.gridProperties?.columnCount || 0;
    if (atual >= necessarias) continue;
    requests.push({
      updateSheetProperties: {
        properties: { sheetId, gridProperties: { columnCount: necessarias } },
        fields: 'gridProperties.columnCount',
      },
    });
    console.log(`[initSheets] Aba ${title}: grade alargada de ${atual} para ${necessarias} colunas.`);
  }
  if (requests.length) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
  }
}

// Cria as abas faltantes com seus cabeçalhos. Não modifica dados existentes.
export async function initSheets() {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const meta = await loadMetadata();
  const existentes = new Set((meta.data.sheets || []).map((s) => s.properties.title));

  const aCriar = Object.keys(TABS).filter((t) => !existentes.has(t));
  if (aCriar.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: aCriar.map((title) => ({ addSheet: { properties: { title } } })),
      },
    });
    await loadMetadata();
    console.log(`[initSheets] Abas criadas: ${aCriar.join(', ')}`);
  } else {
    console.log('[initSheets] Todas as abas já existem.');
  }

  // Alarga a GRADE das abas que não têm colunas suficientes para o cabeçalho
  // canônico. O values.update não cria colunas além da grade existente (mesma
  // limitação que motivou o ensureRowCapacity): sem esta passagem, acrescentar
  // uma coluna em TABS — como o UUID_RECORRENTE em CUSTOS — faria a sincronia do
  // cabeçalho estourar a grade e derrubar o boot, na web e em toda instalação
  // desktop de uma vez. Uma leitura de metadados + no máximo um batchUpdate.
  await alargarColunas();

  // Sincroniza o cabeçalho (linha 1) de TODAS as abas com a definição canônica
  // em TABS. Garante que colunas adicionadas posteriormente (ex.: CHAVE_NFE em
  // CUSTOS) ganhem o rótulo correto numa aba que já existia, sem tocar nos dados
  // (linha 2 = notas; dados a partir da linha 3).
  for (const tab of Object.keys(TABS)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${tab}!A${HEADER_ROW}`,
      valueInputOption: 'RAW',
      requestBody: { values: [TABS[tab]] },
    });
  }
}

// Lê o valor de uma célula única (range A1, ex.: 'SUBCATEGORIA!A2'). '' se vazia.
// Usado para marcadores de controle fora da área de dados (linha 2 = notas).
export async function getCellValue(a1Range) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: a1Range });
  const v = res.data.values;
  return v && v[0] && v[0][0] !== undefined ? v[0][0] : '';
}

// Grava o valor de uma célula única (range A1). RAW (texto literal).
export async function setCellValue(a1Range, value) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  await sheets.spreadsheets.values.update({
    spreadsheetId, range: a1Range, valueInputOption: 'RAW', requestBody: { values: [[value]] },
  });
  limparJanela(String(a1Range).split('!')[0]);
}

// Lê as linhas de dados (a partir da linha 3) como matriz de valores.
//
// valueRenderOption=UNFORMATTED_VALUE: números (QTD, VALOR_UNIT, VALOR_TOTAL...)
// voltam como número real, não como o texto formatado da célula. Sem isso, o
// default FORMATTED_VALUE devolve "1.234,56" (locale pt-BR) e o front não
// consegue parsear → exibe zero, mesmo com o dado correto na planilha.
// dateTimeRenderOption=FORMATTED_STRING mantém colunas de data (DATA_NOTA,
// MES_ANO...) como string de exibição, preservando o formato DD/MM/YYYY.
async function buscarRows(tab) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const range = `${tab}!A${DATA_START_ROW}:${lastColLetter(tab)}`;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING',
  });
  return res.data.values || [];
}

// --- Janela de leitura ------------------------------------------------------
// A cota do Google é de 60 leituras por minuto POR SERVICE ACCOUNT — e a VM da
// web mais cada instalação desktop dividem a mesma. Abrir o app em duas telas
// seguidas estourava o limite (429), porque uma única tela custa de 5 a 10
// leituras e várias abas são lidas repetidas vezes na MESMA carga (a tela de
// Custos lê CUSTOS duas vezes: a listagem e o "itens a classificar").
//
// Duas defesas, nesta ordem:
//
//  1. `emVoo` — leituras IDÊNTICAS e SIMULTÂNEAS compartilham a mesma promessa.
//     Não tem prazo de validade nem envelhece nada: é a mesma resposta que já
//     estava a caminho. Sozinha, já corta as leituras de uma tela quase pela
//     metade.
//
//  2. `janela` — releitura da mesma aba dentro de poucos SEGUNDOS reaproveita o
//     resultado. Nada a ver com o cache removido em 08/08: aquele valia até o
//     processo reiniciar (dias), este vale segundos e é DESCARTADO na hora em
//     qualquer escrita local. O botão "↻ Atualizar" ignora a janela (ver
//     `limparJanela` e o cabeçalho X-Kampeki-Fresh em app.js).
//
// `SHEETS_READ_TTL_MS=0` desliga a janela e volta ao "sempre relê".
const JANELA_MS = Number(process.env.SHEETS_READ_TTL_MS ?? 10_000);
const janela = new Map(); // tab -> { em, valor }
const emVoo = new Map(); // tab -> Promise

export function limparJanela(tab) {
  if (tab) { janela.delete(tab); return; }
  janela.clear();
}

// Lê as linhas de dados (a partir da linha 3) como matriz de valores.
//
// `fresh: true` pula as duas defesas e vai à planilha. É OBRIGATÓRIO em tudo que
// calcula POSIÇÃO DE LINHA (a primeira linha livre de um append, o `_row` de um
// update/delete): uma contagem de linhas com segundos de atraso escreveria por
// cima de dado bom ou apagaria a linha errada. Consulta pode envelhecer; índice
// de linha, não.
export async function getRows(tab, { fresh = false } = {}) {
  if (fresh) {
    const valor = await buscarRows(tab);
    janela.set(tab, { em: Date.now(), valor });
    return valor;
  }

  const guardado = janela.get(tab);
  if (JANELA_MS > 0 && guardado && Date.now() - guardado.em < JANELA_MS) return guardado.valor;

  const voando = emVoo.get(tab);
  if (voando) return voando;

  const p = buscarRows(tab)
    .then((valor) => {
      janela.set(tab, { em: Date.now(), valor });
      emVoo.delete(tab);
      return valor;
    })
    .catch((e) => {
      emVoo.delete(tab);
      throw e;
    });
  emVoo.set(tab, p);
  return p;
}

// Lê as linhas como objetos { COLUNA: valor }, incluindo o número real da linha.
// Sobre `fresh`, ver getRows: quem vai usar `_row` para gravar precisa passar true.
export async function getObjects(tab, opcoes) {
  const rows = await getRows(tab, opcoes);
  const headers = TABS[tab];
  return rows.map((row, i) => {
    const obj = { _row: DATA_START_ROW + i };
    headers.forEach((h, c) => {
      obj[h] = row[c] !== undefined ? row[c] : '';
    });
    return obj;
  });
}

// Acrescenta uma linha de dados na primeira linha livre (>= 3).
export async function appendRow(tab, rowArray) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  // fresh: a primeira linha livre não pode vir de leitura envelhecida.
  const existing = await getRows(tab, { fresh: true });
  const targetRow = DATA_START_ROW + existing.length;
  await ensureRowCapacity(tab, targetRow);
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tab}!A${targetRow}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [rowArray] },
  });
  limparJanela(tab); // a aba mudou: quem ler logo em seguida tem de ver a linha nova
  return targetRow;
}

// Garante que a aba tenha pelo menos `lastRowNeeded` linhas na grade, expandindo
// se necessário (o values.update não cria linhas além da grade existente).
export async function ensureRowCapacity(tab, lastRowNeeded) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets(properties(sheetId,title,gridProperties(rowCount)))',
  });
  const sh = (meta.data.sheets || []).find((s) => s.properties.title === tab);
  if (!sh) throw new Error(`Aba não encontrada: ${tab}`);
  const atual = sh.properties.gridProperties.rowCount || 0;
  if (atual >= lastRowNeeded) return;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{
        updateSheetProperties: {
          properties: { sheetId: sh.properties.sheetId, gridProperties: { rowCount: lastRowNeeded + 200 } },
          fields: 'gridProperties.rowCount',
        },
      }],
    },
  });
}

// Acrescenta várias linhas de uma vez, em lotes, a partir da primeira linha
// livre (>= 3). Faz poucas chamadas à API (1 leitura + N/chunk escritas),
// suportando importações grandes sem estourar limites de requisição.
export async function appendRows(tab, rowsArray, chunkSize = 2000) {
  if (!rowsArray.length) return { inseridas: 0, startRow: null };
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  // fresh: idem appendRow — escrever a partir de uma contagem velha sobrescreveria dados.
  const existing = await getRows(tab, { fresh: true });
  const startRow = DATA_START_ROW + existing.length;
  // Expande a grade para caber todas as novas linhas antes de escrever.
  await ensureRowCapacity(tab, startRow + rowsArray.length - 1);

  let written = 0;
  for (let i = 0; i < rowsArray.length; i += chunkSize) {
    const chunk = rowsArray.slice(i, i + chunkSize);
    const at = startRow + i;
    // eslint-disable-next-line no-await-in-loop
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${tab}!A${at}`,
      valueInputOption: 'RAW', // texto literal — evita interpretação de fórmulas
      requestBody: { values: chunk },
    });
    written += chunk.length;
  }
  limparJanela(tab);
  return { inseridas: written, startRow };
}

// Atualiza UMA coluna (mesmo valor) em vários registros identificados por UUID,
// em uma única chamada à API (values.batchUpdate). Retorna quantos foram tocados.
export async function updateColumnForUuids(tab, field, uuids, value) {
  const colIdx = TABS[tab].indexOf(field);
  if (colIdx < 0) throw new Error(`Campo desconhecido em ${tab}: ${field}`);
  const letter = colLetter(colIdx);
  const alvo = new Set(uuids);
  const objs = await getObjects(tab, { fresh: true }); // usa _row para gravar
  const data = objs
    .filter((o) => alvo.has(o.UUID))
    .map((o) => ({ range: `${tab}!${letter}${o._row}`, values: [[value]] }));
  if (!data.length) return 0;
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: { valueInputOption: 'USER_ENTERED', data },
  });
  limparJanela(tab);
  return data.length;
}

// Atualiza VÁRIAS células (campo/valor por UUID, podendo variar o campo e o
// valor a cada registro) em UMA única chamada à API (values.batchUpdate).
// Lê a aba uma vez para mapear UUID → linha, monta os ranges e grava tudo de
// uma vez — barato mesmo com muitos registros e valores diferentes.
// `updates`: [{ uuid, field, value }]. Retorna quantas células foram escritas.
export async function updateCellsByUuid(tab, updates) {
  const lista = Array.isArray(updates) ? updates : [];
  if (!lista.length) return 0;
  const headers = TABS[tab];
  const objs = await getObjects(tab, { fresh: true }); // usa _row para gravar
  const rowByUuid = new Map(objs.map((o) => [o.UUID, o._row]));
  const colByField = new Map();
  const data = [];
  for (const { uuid, field, value } of lista) {
    const row = rowByUuid.get(uuid);
    if (row === undefined) continue; // registro não encontrado: ignora
    let colIdx = colByField.get(field);
    if (colIdx === undefined) {
      colIdx = headers.indexOf(field);
      if (colIdx < 0) throw new Error(`Campo desconhecido em ${tab}: ${field}`);
      colByField.set(field, colIdx);
    }
    data.push({ range: `${tab}!${colLetter(colIdx)}${row}`, values: [[value]] });
  }
  if (!data.length) return 0;
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: { valueInputOption: 'USER_ENTERED', data },
  });
  limparJanela(tab);
  return data.length;
}

// Localiza o número da linha (real) de um registro pelo UUID, ou null.
export async function findRowByUuid(tab, uuid) {
  const objs = await getObjects(tab, { fresh: true }); // devolve _row para gravar/apagar
  const found = objs.find((o) => o.UUID === uuid);
  return found ? found._row : null;
}

// Atualiza a linha inteira de um registro identificado pelo UUID.
export async function updateRowByUuid(tab, uuid, rowArray) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const row = await findRowByUuid(tab, uuid);
  if (!row) throw new Error('Registro não encontrado');
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tab}!A${row}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [rowArray] },
  });
  limparJanela(tab);
  return row;
}

// Remove VÁRIAS linhas identificadas por UUID em uma única chamada à API.
// Lê os registros uma vez, agrupa as linhas em intervalos contíguos e aplica as
// exclusões de baixo para cima (índices maiores primeiro) — assim cada remoção
// não invalida os índices das próximas. Retorna quantas linhas foram removidas.
export async function deleteRowsByUuid(tab, uuids) {
  const alvo = new Set(uuids || []);
  if (!alvo.size) return 0;
  const objs = await getObjects(tab, { fresh: true }); // usa _row para apagar
  const linhas = objs.filter((o) => alvo.has(o.UUID)).map((o) => o._row).sort((a, b) => a - b);
  if (!linhas.length) return 0;

  // Agrupa linhas consecutivas em intervalos [startIndex, endIndex) 0-based.
  const ranges = [];
  let inicio = linhas[0];
  let anterior = linhas[0];
  for (let k = 1; k < linhas.length; k += 1) {
    if (linhas[k] === anterior + 1) { anterior = linhas[k]; continue; }
    ranges.push([inicio - 1, anterior]); // start 0-based, end exclusivo
    inicio = linhas[k];
    anterior = linhas[k];
  }
  ranges.push([inicio - 1, anterior]);
  // De baixo para cima, para não deslocar os índices ainda não processados.
  ranges.sort((a, b) => b[0] - a[0]);

  const sheetId = getSheetId(tab);
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: ranges.map(([startIndex, endIndex]) => ({
        deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex, endIndex } },
      })),
    },
  });
  limparJanela(tab);
  return linhas.length;
}

// Remove a linha de um registro identificado pelo UUID (shift para cima).
export async function deleteRowByUuid(tab, uuid) {
  const sheets = await getSheets();
  const spreadsheetId = getSpreadsheetId();
  const row = await findRowByUuid(tab, uuid);
  if (!row) throw new Error('Registro não encontrado');
  const sheetId = getSheetId(tab);
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: row - 1, // 0-based
              endIndex: row, // exclusivo
            },
          },
        },
      ],
    },
  });
  limparJanela(tab);
  return row;
}
