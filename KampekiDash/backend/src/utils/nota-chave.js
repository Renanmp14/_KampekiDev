// Identidade da NOTA (não da linha) — lado do servidor.
//
// ⚠ ESPELHO DE REGRA, DELIBERADO. A mesma regra existe em
// `frontend/src/utils/notas.js` (`chaveNota`), onde alimenta as dialogs de notas
// dos dashboards desde a 1.5.1. Os dois lados TÊM de produzir a chave idêntica,
// porque é ela que a aba NOTAS_VALIDACAO grava: divergir faz a mesma nota ter
// duas identidades e o visto "desaparecer" sem erro nenhum na tela.
//
// Por que duplicar em vez de compartilhar: o frontend trabalha sobre linhas já
// NORMALIZADAS (`chave`, `fornecedor`, `numNota`, `data`) e o backend sobre a
// linha crua da planilha (`CHAVE_NFE`, `FORNECEDOR`, `NUM_NOTA`, `DATA_NOTA`).
// Mesma regra, formas diferentes de entrada. E o cálculo precisa existir no
// servidor porque é ele que grava o total e a contagem de linhas do visto — ver
// o cabeçalho de services/notas.js.
//
// Se esta regra mudar, mude os DOIS arquivos. Há teste travando os formatos.

// O frontend troca campo vazio por "—" ANTES de montar a chave
// (`normalizarLinhas`). Replicado aqui para a chave sair byte a byte igual —
// uma nota sem número é `FORNECEDOR|—|DATA` nos dois lados.
export const PLACEHOLDER = '—';

const ou = (v) => {
  const s = String(v ?? '').trim();
  return s || PLACEHOLDER;
};

/**
 * A chave da NF-e quando existe; senão fornecedor + nº + data.
 *
 * Duas linhas da mesma nota (o mesmo item lançado duas vezes, ou itens vizinhos
 * de uma importação multi-item) colapsam numa nota só.
 *
 * Aceita a linha crua da planilha.
 */
export function chaveNota(linha) {
  const nfe = String(linha?.CHAVE_NFE ?? '').trim();
  if (nfe) return nfe;
  return `${ou(linha?.FORNECEDOR)}|${ou(linha?.NUM_NOTA)}|${ou(linha?.DATA_NOTA)}`;
}
