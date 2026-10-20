// Conferência de notas (v1.9 Fase 2).
//
// A tela é mestre-detalhe: as notas em cima, os lançamentos da nota embaixo, e um
// visto dizendo que ela foi conferida. O checkbox é a ÚNICA escrita desta frente
// — não se edita custo aqui, para não duplicar a tela de Custos.
//
// --- Por que o agrupamento é feito AQUI, e não no navegador ----------------
//
// Existe um espelho de regra entre este arquivo e `frontend/src/utils/notas.js`
// (a função `chaveNota`), e espelho de regra é dívida — este projeto já paga uma
// em `recorrencia.js`. Foi aceito de propósito, por um motivo que não tem volta:
// ao gravar o visto, o total e a contagem de linhas da nota precisam ser
// calculados por QUEM GRAVA. Se o navegador os enviasse, um cliente com dado
// velho registraria números errados e a detecção de "alterada após a validação"
// passaria a mentir — exatamente o que esses dois campos existem para impedir.
//
// Consequência: a REGRA DA CHAVE tem de ser idêntica nos dois lados, inclusive o
// placeholder "—" para campo vazio. Mexer em um sem mexer no outro quebra a
// identidade das notas em silêncio. Há teste travando os dois formatos.
import {
  getObjects, appendRows, deleteRowsByUuid,
} from './sheets.js';
import { newUuid } from '../utils/uuid.js';
import { chaveNota, PLACEHOLDER } from '../utils/nota-chave.js';

const TAB = 'NOTAS_VALIDACAO';

function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v ?? '').trim();
  if (!s) return 0;
  s = s.replace(/r\$/i, '').replace(/\s/g, '');
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

// Tolerância de um décimo de centavo ao comparar totais. Comparar float por
// igualdade exata marcaria notas como "alteradas" por ruído de arredondamento,
// e um alerta que dispara sozinho é tão ruim quanto um que não dispara.
const TOLERANCIA = 0.005;

const dataOrdenavel = (d) => {
  const m = String(d || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};

/**
 * Agrupa os lançamentos de CUSTOS em NOTAS.
 *
 * Decisão 5 registrada (19/10/2026): lançamento SEM número de nota **entra** na
 * conferência, agrupado por fornecedor + data (a chave usa o placeholder no
 * lugar do número). A alternativa — deixar de fora — faria uma parte dos custos
 * nunca passar pela conferência, que é o oposto do objetivo da tela.
 */
export function agrupar(custos) {
  const mapa = new Map();
  for (const c of custos) {
    const chave = chaveNota(c);
    if (!mapa.has(chave)) {
      mapa.set(chave, {
        chave,
        fornecedor: String(c.FORNECEDOR || '').trim() || PLACEHOLDER,
        numNota: String(c.NUM_NOTA || '').trim() || PLACEHOLDER,
        dataNota: String(c.DATA_NOTA || '').trim() || PLACEHOLDER,
        chaveNfe: String(c.CHAVE_NFE || '').trim(),
        linhas: [],
        total: 0,
      });
    }
    const nota = mapa.get(chave);
    nota.linhas.push({
      uuid: c.UUID,
      item: c.ITEM || '',
      subcategoria: c.SUB_CATEGORIA || '',
      categoria: c.CATEGORIA || '',
      tag: c.TAG || '',
      mesAno: c.MES_ANO || '',
      qtd: num(c.QTD),
      valorUnit: num(c.VALOR_UNIT),
      valorTotal: num(c.VALOR_TOTAL),
    });
    nota.total += num(c.VALOR_TOTAL);
  }
  // Arredonda só na saída: somar centavos acumula ruído de float.
  for (const n of mapa.values()) n.total = Math.round(n.total * 100) / 100;
  return [...mapa.values()];
}

/** Linhas da aba de validação, indexadas por chave. */
async function validacoesPorChave() {
  const objs = await getObjects(TAB).catch(() => []);
  const m = new Map();
  for (const o of objs) {
    const chave = String(o.CHAVE_NOTA || '').trim();
    if (!chave) continue;
    // Chave repetida não deveria existir (a gravação remove a anterior), mas se
    // alguém editar a planilha à mão a última vence — e as duplicatas são
    // devolvidas para a limpeza de `validar`.
    m.set(chave, {
      UUID: o.UUID,
      validadoPor: String(o.VALIDADO_POR || ''),
      validadoEm: String(o.VALIDADO_EM || ''),
      totalNaValidacao: num(o.TOTAL_NA_VALIDACAO),
      linhasNaValidacao: Number(o.LINHAS_NA_VALIDACAO) || 0,
    });
  }
  return m;
}

/**
 * Situação de uma nota, cruzando o estado ATUAL com o registrado no visto.
 *
 *   pendente  — sem visto
 *   validada  — com visto, e o total e a contagem de linhas batem
 *   alterada  — com visto, mas a nota mudou depois dele
 */
function situacaoDe(nota, v) {
  if (!v) return { situacao: 'pendente' };
  const difTotal = Math.abs(nota.total - v.totalNaValidacao) > TOLERANCIA;
  const difLinhas = nota.linhas.length !== v.linhasNaValidacao;
  return {
    situacao: difTotal || difLinhas ? 'alterada' : 'validada',
    validadoPor: v.validadoPor,
    validadoEm: v.validadoEm,
    totalNaValidacao: v.totalNaValidacao,
    linhasNaValidacao: v.linhasNaValidacao,
    // O que mudou, para a tela explicar em vez de só acender um alerta.
    mudouTotal: difTotal,
    mudouLinhas: difLinhas,
  };
}

/**
 * Lista as notas do período com a situação de cada uma e os lançamentos dela.
 *
 * Devolve as LINHAS junto de propósito: a tela precisa delas para o detalhe e
 * para filtrar por categoria/subcategoria/item/tag — um filtro de nota é "a nota
 * tem ALGUMA linha que casa". É o mesmo volume que `/api/custos` já entrega aos
 * dashboards, então não muda a ordem de grandeza do tráfego.
 */
export async function listar() {
  const [custos, validacoes] = await Promise.all([
    getObjects('CUSTOS'),
    validacoesPorChave(),
  ]);
  const notas = agrupar(custos).map((n) => ({ ...n, ...situacaoDe(n, validacoes.get(n.chave)) }));
  // Mais recentes primeiro — DD/MM/YYYY como texto ordena errado.
  notas.sort((a, b) => dataOrdenavel(b.dataNota).localeCompare(dataOrdenavel(a.dataNota)));
  return notas;
}

/**
 * Marca uma ou várias notas como conferidas.
 *
 * O total e a contagem de linhas são RECALCULADOS AQUI, a partir da planilha —
 * nunca aceitos do cliente. É o que mantém a detecção de "alterada" honesta.
 *
 * Revalidar uma nota já validada é permitido e ATUALIZA o registro (remove o
 * anterior e grava o novo): é assim que alguém confirma "olhei de novo, agora
 * está certo" e tira o alerta de alterada. Sem isso, uma nota corrigida ficaria
 * marcada como alterada para sempre.
 */
export async function validar({ chaves, por } = {}) {
  const pedidas = [...new Set((Array.isArray(chaves) ? chaves : []).map((c) => String(c || '').trim()).filter(Boolean))];
  if (!pedidas.length) throw new Error('Selecione ao menos uma nota para validar');

  const custos = await getObjects('CUSTOS');
  const porChave = new Map(agrupar(custos).map((n) => [n.chave, n]));

  const alvo = [];
  const inexistentes = [];
  for (const chave of pedidas) {
    const nota = porChave.get(chave);
    if (nota) alvo.push(nota);
    else inexistentes.push(chave);
  }
  if (!alvo.length) {
    throw new Error('Nenhuma das notas escolhidas existe mais nos lançamentos.');
  }

  // Remove os vistos anteriores dessas notas (revalidação) antes de gravar.
  const anteriores = await getObjects(TAB).catch(() => []);
  const chavesAlvo = new Set(alvo.map((n) => n.chave));
  const aRemover = anteriores
    .filter((o) => chavesAlvo.has(String(o.CHAVE_NOTA || '').trim()))
    .map((o) => o.UUID);
  if (aRemover.length) await deleteRowsByUuid(TAB, aRemover);

  const quando = new Date().toISOString().slice(0, 10).split('-').reverse().join('/');
  await appendRows(TAB, alvo.map((n) => ([
    newUuid(),
    n.chave,
    n.fornecedor,
    n.numNota,
    n.dataNota,
    String(por || '').trim(),
    quando,
    n.total,
    n.linhas.length,
  ])));

  return {
    validadas: alvo.length,
    revalidadas: aRemover.length,
    inexistentes,
    validadoPor: String(por || '').trim(),
    validadoEm: quando,
  };
}

/**
 * Retira o visto de uma ou várias notas.
 *
 * Decisão 4 registrada (19/10/2026): NÃO guarda histórico — a linha é apagada.
 * Fica registrado o que se perde com isso: não há como responder "quem tirou o
 * visto e quando". Se a pergunta aparecer, a mudança é acrescentar uma aba de
 * histórico, não mexer nesta.
 */
export async function invalidar({ chaves } = {}) {
  const pedidas = new Set((Array.isArray(chaves) ? chaves : []).map((c) => String(c || '').trim()).filter(Boolean));
  if (!pedidas.size) throw new Error('Selecione ao menos uma nota para desmarcar');

  const anteriores = await getObjects(TAB).catch(() => []);
  const aRemover = anteriores
    .filter((o) => pedidas.has(String(o.CHAVE_NOTA || '').trim()))
    .map((o) => o.UUID);
  if (!aRemover.length) return { invalidadas: 0 };

  await deleteRowsByUuid(TAB, aRemover);
  return { invalidadas: aRemover.length };
}
