// Categorias na aba CATEGORIA (v1.9). Mesmo movimento que a 1.4.1 fez com as
// subcategorias, um nível acima: a aba é a FONTE DA VERDADE e o mapa do código
// (`categoriasSemente`) é apenas a semente da primeira execução e o fallback.
//
// Cada categoria carrega um COMPORTAMENTO ('folha' | 'custo'), que é o que liga
// a exigência de TAG e a entrada no módulo Folha, e um GRUPO, que é onde ela soma
// nos dashboards de Custos. Mantém o catálogo em memória sincronizado para que
// `exigeTag()` continue síncrono em todo o fluxo de custos.
import {
  getObjects, appendRow, appendRows, updateRowByUuid, deleteRowByUuid,
  updateCellsByUuid, getCellValue, setCellValue,
} from './sheets.js';
import { newUuid } from '../utils/uuid.js';
import {
  categoriasSemente, CATEGORIAS_FOLHA, GRUPOS_CATEGORIA,
  setCategoriasDinamicas, listarCategorias, nomesCategorias, categoriaInfo,
  normalizarComportamento, normalizarGrupo,
} from '../utils/switch-categoria.js';

const TAB = 'CATEGORIA';

// Marcador de SEMEADURA única (linha 2 = notas, fora da área de dados). Mesma
// mecânica do MIGRADO_V141 das subcategorias, e pelo mesmo motivo: sem ele, uma
// categoria excluída pelo usuário ressuscitaria no próximo boot, porque ela
// continua existindo na semente do código.
const MARCADOR_CELL = `${TAB}!A2`;
const MARCADOR_VALOR = 'SEMEADO_V190';

function norm(s) {
  return String(s || '').trim().toUpperCase();
}

// Mesma leitura de número do resto do sistema (custos.js `num`, format.js
// `toNum`): com a leitura UNFORMATTED_VALUE os valores chegam como number, mas
// uma célula digitada à mão na planilha pode vir como texto pt-BR. Aqui só
// alimenta números informativos da prévia, então valor ilegível conta como 0.
function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v ?? '').trim();
  if (!s) return 0;
  s = s.replace(/r\$/i, '').replace(/\s/g, '');
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Comportamento e grupo plausíveis para uma categoria que existe nos dados mas
 * não na semente do código — alguém a digitou direto na planilha, que é aberta
 * no dia a dia. Só roda na semeadura inicial; depois a aba manda.
 */
function palpite(cat) {
  const folha = CATEGORIAS_FOLHA.includes(cat) || cat.startsWith('FOLHA');
  return {
    COMPORTAMENTO: folha ? 'folha' : 'custo',
    // 'Outros' de propósito: adivinhar CMV ou Despesas erraria calado e mudaria
    // um gráfico. 'Outros' é visível na tela de gestão e pede correção.
    GRUPO: folha ? 'Folha' : 'Outros',
  };
}

/**
 * Carrega a aba CATEGORIA e alimenta o catálogo em memória. Na PRIMEIRA carga
 * (sem marcador) semeia as categorias que faltam e grava o marcador.
 *
 * A semente é a UNIÃO de duas fontes, e a segunda importa: além das categorias
 * do código, varre SUBCATEGORIA, ITENS e CUSTOS em busca de categorias que já
 * estejam em uso nos dados. Até a 1.8.3 a aplicação não deixava criar categoria
 * nova (`criar`/`editar` de subcategoria validavam contra a lista fixa), mas
 * nada impedia alguém de digitar uma na planilha — e semear só o código deixaria
 * essa categoria fora do catálogo, portanto fora dos selects e dos filtros.
 *
 * Tolerante a falha (a aba pode não existir até o initSheets criá-la).
 */
export async function carregar() {
  try {
    let objs = await getObjects(TAB);
    let semeado = false;
    try { semeado = norm(await getCellValue(MARCADOR_CELL)) === MARCADOR_VALOR; } catch { semeado = false; }

    if (!semeado) {
      const existentes = new Set(objs.map((o) => norm(o.CATEGORIA)));
      const usadas = new Set();
      const [subs, itens, custos] = await Promise.all([
        getObjects('SUBCATEGORIA').catch(() => []),
        getObjects('ITENS').catch(() => []),
        getObjects('CUSTOS').catch(() => []),
      ]);
      for (const lista of [subs, itens, custos]) {
        for (const o of lista) {
          const c = norm(o.CATEGORIA);
          if (c) usadas.add(c);
        }
      }

      const faltantes = [];
      for (const s of categoriasSemente) {
        if (!existentes.has(s.CATEGORIA)) {
          faltantes.push([newUuid(), s.CATEGORIA, s.COMPORTAMENTO, s.GRUPO, 'SIM']);
          existentes.add(s.CATEGORIA);
        }
      }
      for (const cat of [...usadas].sort()) {
        if (existentes.has(cat)) continue;
        const p = palpite(cat);
        faltantes.push([newUuid(), cat, p.COMPORTAMENTO, p.GRUPO, 'SIM']);
        existentes.add(cat);
        console.log(`[categoria] semeada do dado: ${cat} (${p.COMPORTAMENTO}/${p.GRUPO}) — confira o grupo na tela de Categorias.`);
      }

      if (faltantes.length) {
        await appendRows(TAB, faltantes);
        objs = await getObjects(TAB);
      }
      await setCellValue(MARCADOR_CELL, MARCADOR_VALOR);
    }

    setCategoriasDinamicas(objs);
    return objs;
  } catch {
    // Catálogo vazio = fallback da semente do código, que é o comportamento da
    // 1.8.3. Uma falha de leitura nunca deve tirar as categorias do ar.
    setCategoriasDinamicas([]);
    return [];
  }
}

/**
 * Relê a aba e realimenta o catálogo, sem a semeadura — a versão barata, para
 * rodar a cada requisição que dependa do comportamento das categorias.
 *
 * Mesmo motivo do `subcategoria.sincronizar()`: cada processo tem seu catálogo em
 * memória (a VM e o backend embutido de cada desktop), então uma categoria criada
 * em outra máquina só chegaria aqui no próximo reinício. Falha de leitura
 * PRESERVA o catálogo atual: melhor um catálogo um pouco velho que nenhum.
 */
export async function sincronizar() {
  try {
    const objs = await getObjects(TAB);
    if (objs.length) setCategoriasDinamicas(objs);
    return objs;
  } catch {
    return null;
  }
}

/** Catálogo para os selects do frontend (só ativas, salvo pedido explícito). */
export async function listar({ incluirInativas = false } = {}) {
  await sincronizar();
  return listarCategorias({ incluirInativas });
}

/** Nomes das categorias ativas — valida subcategoria nova (ver subcategoria.js). */
export function nomes(opcoes) {
  return nomesCategorias(opcoes);
}

/**
 * Lista para a tela de GESTÃO: cada categoria com comportamento, grupo, se veio
 * da semente do código e quantas subcategorias/itens/custos a usam. A contagem é
 * o que permite à tela avisar antes de uma mudança destrutiva.
 */
export async function listarGestao() {
  await sincronizar();
  const cats = listarCategorias({ incluirInativas: true });
  const [subs, itens, custos] = await Promise.all([
    getObjects('SUBCATEGORIA').catch(() => []),
    getObjects('ITENS').catch(() => []),
    getObjects('CUSTOS').catch(() => []),
  ]);
  const conta = (lista) => {
    const m = new Map();
    for (const o of lista) {
      const c = norm(o.CATEGORIA);
      if (c) m.set(c, (m.get(c) || 0) + 1);
    }
    return m;
  };
  const usoSubs = conta(subs);
  const usoItens = conta(itens);
  const usoCustos = conta(custos);
  const naSemente = new Set(categoriasSemente.map((c) => c.CATEGORIA));

  return cats.map((c) => ({
    ...c,
    doSistema: naSemente.has(c.CATEGORIA),
    subcategorias: usoSubs.get(c.CATEGORIA) || 0,
    itens: usoItens.get(c.CATEGORIA) || 0,
    custos: usoCustos.get(c.CATEGORIA) || 0,
  }));
}

/**
 * PRÉVIA de uma mudança, sem gravar nada. É o que a tela mostra antes de salvar,
 * conforme prometido ao cliente: trocar o comportamento de uma categoria em uso
 * mexe no passado, e a pessoa precisa ver o tamanho do estrago antes de aceitar.
 *
 * - `custoParaFolha`: quantos custos passam a ser folha SEM TAG (antes a
 *   categoria não pedia tag) — a tela oferece a edição em massa de TAG, que já
 *   existe desde a 1.3.3.
 * - `folhaParaCusto`: quanto valor SAI dos totais da Folha, e quantos registros
 *   perdem a tag (a tag deixa de fazer sentido fora da folha).
 */
export async function impacto({ CATEGORIA, NOVO_COMPORTAMENTO } = {}) {
  const cat = norm(CATEGORIA);
  if (!cat) throw new Error('Categoria é obrigatória');
  await sincronizar();
  const atual = categoriaInfo(cat);
  if (!atual) throw new Error('Categoria não encontrada');

  const destino = NOVO_COMPORTAMENTO
    ? normalizarComportamento(NOVO_COMPORTAMENTO)
    : atual.COMPORTAMENTO;

  const [subs, itens, custos] = await Promise.all([
    getObjects('SUBCATEGORIA').catch(() => []),
    getObjects('ITENS').catch(() => []),
    getObjects('CUSTOS').catch(() => []),
  ]);
  const daCategoria = (lista) => lista.filter((o) => norm(o.CATEGORIA) === cat);
  const itensCat = daCategoria(itens);
  const custosCat = daCategoria(custos);
  const comTag = (lista) => lista.filter((o) => String(o.TAG || '').trim()).length;

  // Valor dos custos da categoria — o número que sai (ou entra) na Folha.
  const valor = custosCat.reduce((s, c) => s + num(c.VALOR_TOTAL), 0);

  const mudaComportamento = destino !== atual.COMPORTAMENTO;
  return {
    CATEGORIA: cat,
    comportamentoAtual: atual.COMPORTAMENTO,
    comportamentoDestino: destino,
    mudaComportamento,
    subcategorias: daCategoria(subs).length,
    itens: itensCat.length,
    custos: custosCat.length,
    valorCustos: valor,
    // custo → folha: tudo que já existe vira folha, e nada tem tag.
    custosSemTag: mudaComportamento && destino === 'folha'
      ? custosCat.length - comTag(custosCat) : 0,
    itensSemTag: mudaComportamento && destino === 'folha'
      ? itensCat.length - comTag(itensCat) : 0,
    // folha → custo: a tag deixa de valer e será limpa.
    tagsLimpas: mudaComportamento && destino === 'custo'
      ? comTag(itensCat) + comTag(custosCat) : 0,
    // folha → custo: este valor desaparece dos totais do módulo Folha.
    valorSaiDaFolha: mudaComportamento && destino === 'custo' ? valor : 0,
    valorEntraNaFolha: mudaComportamento && destino === 'folha' ? valor : 0,
  };
}

/**
 * Aplica em SUBCATEGORIA, ITENS e CUSTOS a renomeação de uma categoria e/ou a
 * limpeza de TAG quando ela deixa de ser folha. Lê cada aba uma vez e grava com
 * `updateCellsByUuid` (uma escrita por aba).
 *
 * `alvoCat` vazio nunca acontece aqui: categoria não é "desclassificável" como a
 * subcategoria — excluir só é permitido quando ninguém usa (ver `remover`).
 *
 * Retorna SEMPRE o objeto de contagens. (O espelho desta função em
 * subcategoria.js tinha um `if` sem corpo antes do return, que a fazia devolver
 * `undefined` quando nenhum item casava — corrigido junto nesta versão.)
 */
async function aplicarCascata(catAtual, alvoCat, { limpaTag = false } = {}) {
  const catKey = norm(catAtual);
  const renomeia = alvoCat && norm(alvoCat) !== catKey;
  if (!renomeia && !limpaTag) return { subcategorias: 0, itens: 0, custos: 0 };

  const [subs, itens, custos] = await Promise.all([
    getObjects('SUBCATEGORIA').catch(() => []),
    getObjects('ITENS').catch(() => []),
    getObjects('CUSTOS').catch(() => []),
  ]);

  // `temTag`: a aba SUBCATEGORIA não tem coluna TAG — só ITENS e CUSTOS.
  function montarUpdates(objs, { temTag }) {
    const ups = [];
    let n = 0;
    for (const o of objs) {
      if (norm(o.CATEGORIA) !== catKey) continue;
      if (renomeia) ups.push({ uuid: o.UUID, field: 'CATEGORIA', value: norm(alvoCat) });
      if (temTag && limpaTag && String(o.TAG || '').trim()) {
        ups.push({ uuid: o.UUID, field: 'TAG', value: '' });
      }
      n += 1;
    }
    return { ups, n };
  }

  const su = montarUpdates(subs, { temTag: false });
  const it = montarUpdates(itens, { temTag: true });
  const cu = montarUpdates(custos, { temTag: true });
  if (su.ups.length) await updateCellsByUuid('SUBCATEGORIA', su.ups);
  if (it.ups.length) await updateCellsByUuid('ITENS', it.ups);
  if (cu.ups.length) await updateCellsByUuid('CUSTOS', cu.ups);
  return { subcategorias: su.n, itens: it.n, custos: cu.n };
}

/**
 * Cria uma categoria nova. Inofensivo por construção: nada aponta para ela
 * ainda, então não há passado para reinterpretar.
 */
export async function criar({ CATEGORIA, COMPORTAMENTO, GRUPO } = {}) {
  const cat = norm(CATEGORIA);
  if (!cat) throw new Error('Categoria é obrigatória');
  const comportamento = normalizarComportamento(COMPORTAMENTO);
  // Grupo é escolhido por quem cadastra (decisão registrada na 1.9): sem ele,
  // toda categoria nova de custo normal cairia em "Outros" nos gráficos.
  if (!GRUPO) throw new Error('Grupo é obrigatório');
  const grupo = normalizarGrupo(GRUPO);
  if (!GRUPOS_CATEGORIA.some((g) => g.toLowerCase() === String(GRUPO).trim().toLowerCase())) {
    throw new Error(`Grupo inválido: ${GRUPO}`);
  }

  const existentes = await getObjects(TAB).catch(() => []);
  if (existentes.some((o) => norm(o.CATEGORIA) === cat)) {
    throw new Error('Categoria já cadastrada');
  }

  await appendRow(TAB, [newUuid(), cat, comportamento, grupo, 'SIM']);
  await carregar();
  return {
    CATEGORIA: cat, COMPORTAMENTO: comportamento, GRUPO: grupo, ATIVO: true,
  };
}

/**
 * Edita uma categoria: nome, comportamento e/ou grupo.
 *
 * Renomear faz cascata em SUBCATEGORIA, ITENS e CUSTOS — sem ela, os três
 * ficariam apontando para um nome que não existe mais. Passar de folha para
 * custo limpa a TAG dos itens e custos afetados, que é a mesma regra que
 * `subcategoria.editar()` já aplica ao mover uma subcategoria para fora da folha.
 *
 * `confirmado` é a trava: uma mudança de comportamento em categoria COM uso
 * reinterpreta o passado e exige confirmação explícita de quem chamou (a tela
 * mostra `impacto()` antes). Sem uso, passa direto.
 */
export async function editar({
  CATEGORIA, NOVO_NOME, NOVO_COMPORTAMENTO, NOVO_GRUPO, confirmado = false,
} = {}) {
  const atual = norm(CATEGORIA);
  if (!atual) throw new Error('Categoria atual é obrigatória');

  const existentes = await getObjects(TAB).catch(() => []);
  const alvo = existentes.find((o) => norm(o.CATEGORIA) === atual);
  if (!alvo) throw new Error('Categoria não encontrada');

  const novo = NOVO_NOME ? norm(NOVO_NOME) : atual;
  if (!novo) throw new Error('Novo nome não pode ser vazio');
  if (novo !== atual
      && existentes.some((o) => o.UUID !== alvo.UUID && norm(o.CATEGORIA) === novo)) {
    throw new Error('Já existe uma categoria com esse nome');
  }

  const comportamentoAtual = normalizarComportamento(alvo.COMPORTAMENTO);
  const comportamento = NOVO_COMPORTAMENTO
    ? normalizarComportamento(NOVO_COMPORTAMENTO)
    : comportamentoAtual;
  const grupo = NOVO_GRUPO ? normalizarGrupo(NOVO_GRUPO) : normalizarGrupo(alvo.GRUPO);
  const ativo = String(alvo.ATIVO ?? '').trim().toUpperCase() !== 'NAO' ? 'SIM' : 'NAO';

  const mudaComportamento = comportamento !== comportamentoAtual;
  if (mudaComportamento && !confirmado) {
    const prev = await impacto({ CATEGORIA: atual, NOVO_COMPORTAMENTO: comportamento });
    if (prev.custos > 0 || prev.itens > 0) {
      const e = new Error(
        `Mudar o comportamento de ${atual} de "${comportamentoAtual}" para "${comportamento}" `
        + `reinterpreta ${prev.custos} custo(s) e ${prev.itens} item(ns) já lançados. `
        + 'Confirme a operação para prosseguir.',
      );
      e.code = 'CONFIRMACAO_NECESSARIA';
      e.impacto = prev;
      throw e;
    }
  }

  await updateRowByUuid(TAB, alvo.UUID, [alvo.UUID, novo, comportamento, grupo, ativo]);
  await carregar();

  // A cascata roda DEPOIS de a aba estar correta: se ela falhar no meio, o
  // catálogo já está certo e reexecutar a edição termina o serviço.
  const cascata = await aplicarCascata(atual, novo, {
    limpaTag: mudaComportamento && comportamento === 'custo',
  });

  return {
    CATEGORIA: novo,
    COMPORTAMENTO: comportamento,
    GRUPO: grupo,
    ATIVO: ativo === 'SIM',
    renomeada: novo !== atual,
    comportamentoAlterado: mudaComportamento,
    ...cascata,
  };
}

/**
 * Liga/desliga uma categoria. Desativar é o caminho recomendado no lugar de
 * excluir: sai dos selects e dos cadastros novos, e o histórico continua inteiro
 * nos relatórios — nada é apagado nunca.
 */
export async function definirAtivo({ CATEGORIA, ATIVO } = {}) {
  const cat = norm(CATEGORIA);
  if (!cat) throw new Error('Categoria é obrigatória');
  const existentes = await getObjects(TAB).catch(() => []);
  const alvo = existentes.find((o) => norm(o.CATEGORIA) === cat);
  if (!alvo) throw new Error('Categoria não encontrada');

  const ativo = ATIVO === true || norm(ATIVO) === 'SIM' || norm(ATIVO) === 'TRUE';
  await updateRowByUuid(TAB, alvo.UUID, [
    alvo.UUID, cat,
    normalizarComportamento(alvo.COMPORTAMENTO),
    normalizarGrupo(alvo.GRUPO),
    ativo ? 'SIM' : 'NAO',
  ]);
  await carregar();
  return { CATEGORIA: cat, ATIVO: ativo };
}

/**
 * Exclui uma categoria — só quando NINGUÉM a usa.
 *
 * Diferente da subcategoria, que ao ser excluída desclassifica itens e custos
 * (eles voltam para "a classificar", um estado que o sistema já sabe tratar),
 * aqui não existe destino: a categoria é derivada da subcategoria, então apagar
 * uma categoria em uso deixaria subcategorias apontando para o vazio. Quem tem
 * uso é desativada (ATIVO=NAO), e a mensagem diz isso.
 */
export async function remover({ CATEGORIA } = {}) {
  const cat = norm(CATEGORIA);
  if (!cat) throw new Error('Categoria é obrigatória');

  const existentes = await getObjects(TAB).catch(() => []);
  const alvo = existentes.find((o) => norm(o.CATEGORIA) === cat);
  if (!alvo) throw new Error('Categoria não encontrada');

  const prev = await impacto({ CATEGORIA: cat });
  if (prev.subcategorias > 0 || prev.itens > 0 || prev.custos > 0) {
    const e = new Error(
      `${cat} está em uso (${prev.subcategorias} subcategoria(s), ${prev.itens} item(ns), `
      + `${prev.custos} custo(s)) e não pode ser excluída. Desative-a para tirá-la dos `
      + 'cadastros sem apagar o histórico.',
    );
    e.code = 'CATEGORIA_EM_USO';
    e.impacto = prev;
    throw e;
  }

  await deleteRowByUuid(TAB, alvo.UUID);
  await carregar();
  return { ok: true, CATEGORIA: cat };
}
