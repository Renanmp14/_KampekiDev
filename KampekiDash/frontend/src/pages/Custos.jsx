import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  custosApi, fornecedorApi, itensApi, tagApi,
} from '../api/resources.js';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ImportModal from '../components/ImportModal.jsx';
import ImportModalXml from '../components/ImportModalXml.jsx';
import ImportNfsePdfModal from '../components/ImportNfsePdfModal.jsx';
import ImportResult from '../components/ImportResult.jsx';
import ClassificarItensModal from '../components/ClassificarItensModal.jsx';
import CellUsageBar from '../components/CellUsageBar.jsx';
import { podeEscrever } from '../api/client.js';
import SearchableSelect from '../components/SearchableSelect.jsx';
import { parseCustos } from '../utils/importParse.js';
import { brl, toNum } from '../utils/format.js';
// v1.9: a lista de categorias de folha era fixa AQUI — agora vem do catálogo
// (aba CATEGORIA), para uma categoria nova marcada como folha já exigir a Tag
// nesta tela sem alterar o programa.
import {
  isFolha, carregarCategorias, classeBadge as categoriaBadgeClass,
} from '../utils/categorias.js';



// Opção especial do filtro de Tag: filtra os custos SEM nenhuma tag.
const SEM_TAG = '(sem tag)';

const emptyForm = {
  DATA_NOTA: '', NUM_NOTA: '', FORNECEDOR: '', ITEM_UUID: '',
  CATEGORIA: '', SUB_CATEGORIA: '',
  QTD: '', VALOR_UNIT: '', VALOR_TOTAL: '', TAG: '',
};

const norm = (s) => String(s || '').trim().toUpperCase();

// Sem filtro, a listagem mostra só os lançamentos mais recentes: a base passa de
// 7 mil linhas e montar todas trava a tela sem servir a ninguém. Qualquer filtro
// ativo remove o limite — aí a pessoa procura algo específico e precisa ver tudo.
const LIMITE_SEM_FILTRO = 100;

// Data POR VALOR, para ordenar. DD/MM/YYYY como texto ordena errado
// ("02/01/2026" viria antes de "10/12/2025").
function dataMs(br) {
  const m = String(br || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : 0;
}

// "2026-06-13" (input date) -> "13/06/2026"
function isoToBr(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
// "13/06/2026" -> "2026-06-13"
function brToIso(br) {
  const m = String(br || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

// MM/YYYY distintos presentes nas linhas (que têm data), ordenados.
function mesesAnoDistintos(rows) {
  const set = new Set();
  for (const r of rows) {
    const m = String(r.DATA_NOTA || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) set.add(`${m[2]}/${m[3]}`); // MM/YYYY
  }
  return [...set].sort((a, b) => {
    const [ma, ya] = a.split('/');
    const [mb, yb] = b.split('/');
    return `${ya}${ma}`.localeCompare(`${yb}${mb}`);
  });
}

// "03/2026" -> "31/03/2026" (último dia do mês).
function rotuloUltimoDia(mesAno) {
  const m = String(mesAno || '').match(/^(\d{2})\/(\d{4})$/);
  if (!m) return '';
  const dia = new Date(+m[2], +m[1], 0).getDate();
  return `${String(dia).padStart(2, '0')}/${m[1]}/${m[2]}`;
}

/**
 * Etapa de importação de Custos: resolve as linhas SEM data.
 *  - 0 linhas sem data → não renderiza nada (válido).
 *  - 1 mês/ano no arquivo → usa-o automaticamente (último dia do mês).
 *  - 2+ meses/anos → usuário escolhe qual seguir.
 *  - nenhum mês no arquivo → usuário digita mês/ano manualmente.
 * Em todos os casos preenche extra.fallbackMesAno (MM/YYYY) e a validade.
 */
function CustosDateStep({ parsed, setExtra, setExtraValid }) {
  const semData = useMemo(
    () => parsed.rows.filter((r) => !String(r.DATA_NOTA || '').trim()).length,
    [parsed],
  );
  const meses = useMemo(() => mesesAnoDistintos(parsed.rows), [parsed]);
  const [sel, setSel] = useState('');
  const [mesManual, setMesManual] = useState('');
  const [anoManual, setAnoManual] = useState('');

  useEffect(() => {
    let fallback;
    let valid;
    if (semData === 0) {
      fallback = undefined; valid = true;
    } else if (meses.length === 1) {
      [fallback] = meses; valid = true;
    } else if (meses.length > 1) {
      fallback = sel || undefined; valid = Boolean(sel);
    } else {
      const mm = String(mesManual).padStart(2, '0');
      const ok = /^(0[1-9]|1[0-2])$/.test(mm) && /^\d{4}$/.test(String(anoManual));
      fallback = ok ? `${mm}/${anoManual}` : undefined; valid = ok;
    }
    setExtra((e) => ({ ...e, fallbackMesAno: fallback }));
    setExtraValid(valid);
  }, [semData, meses, sel, mesManual, anoManual, setExtra, setExtraValid]);

  if (semData === 0) return null;

  return (
    <div className="card" style={{ marginTop: 12, padding: 12, background: 'var(--bg-2, #1b1f29)' }}>
      <strong>⚠ {semData} linha(s) sem data</strong>
      {meses.length === 1 && (
        <p className="muted" style={{ marginBottom: 0 }}>
          O arquivo é todo de <b>{meses[0]}</b> — será atribuído <b>{rotuloUltimoDia(meses[0])}</b> a essas linhas.
        </p>
      )}
      {meses.length > 1 && (
        <div className="field" style={{ marginTop: 8 }}>
          <label>O arquivo tem vários meses. Qual mês/ano usar nas linhas sem data?</label>
          <select value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="">Selecione...</option>
            {meses.map((m) => (
              <option key={m} value={m}>{m} → {rotuloUltimoDia(m)}</option>
            ))}
          </select>
        </div>
      )}
      {meses.length === 0 && (
        <>
          <p className="muted" style={{ marginTop: 4 }}>
            Nenhuma data válida no arquivo. Informe o mês/ano a usar (será o último dia do mês):
          </p>
          <div className="grid grid-2">
            <div className="field">
              <label>Mês (MM)</label>
              <input value={mesManual} onChange={(e) => setMesManual(e.target.value)} placeholder="03" maxLength={2} />
            </div>
            <div className="field">
              <label>Ano (YYYY)</label>
              <input value={anoManual} onChange={(e) => setAnoManual(e.target.value)} placeholder="2026" maxLength={4} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Custos() {
  // Perfil de consulta não vê os controles de escrita (o backend também barra).
  const escrever = podeEscrever();
  const [custos, setCustos] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [itens, setItens] = useState([]);
  const [subcats, setSubcats] = useState([]);
  const [categoriasCad, setCategoriasCad] = useState([]);
  const [tags, setTags] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [itemText, setItemText] = useState(''); // texto digitado no combo de item
  const [criandoItem, setCriandoItem] = useState(false);
  const [totalManual, setTotalManual] = useState(false); // total editado à mão
  const [editing, setEditing] = useState(null); // 'novo' | objeto | null
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showImportXml, setShowImportXml] = useState(false);
  const [showImportNfse, setShowImportNfse] = useState(false);
  const [showClassificar, setShowClassificar] = useState(false);
  const [qtdAClassificar, setQtdAClassificar] = useState(0);
  const [showConfirmSave, setShowConfirmSave] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [error, setError] = useState('');
  // Erro de LEITURA da planilha — separado do `error` dos formulários.
  const [erroCarregar, setErroCarregar] = useState('');
  const [loading, setLoading] = useState(false);

  // Filtros da listagem. Podem chegar pela URL (?mes=MM/YYYY&dia=DD&item=...) —
  // é assim que o "Ver em Custos" do calendário de Recorrentes cai já filtrado
  // na linha certa, em vez de despejar a base inteira.
  const [params] = useSearchParams();
  const [fMesAnos, setFMesAnos] = useState(() => (params.get('mes') ? [params.get('mes')] : [])); // multi-seleção de Mês/Ano (chips)
  const [fDia, setFDia] = useState(() => params.get('dia') || ''); // dia (DD) — só disponível com 1 Mês/Ano escolhido
  const [fCategoria, setFCategoria] = useState('');
  const [fSubcats, setFSubcats] = useState([]); // multi-seleção de subcategorias
  const [fFornecedor, setFFornecedor] = useState('');
  const [fTag, setFTag] = useState('');
  // `nota` vem do "ver em Custos" da tela de Validação de notas (v1.9 Fase 2),
  // no mesmo padrão de `mes`/`dia`/`item` usado pelo calendário de Recorrentes:
  // o link cai já filtrado na nota, em vez de despejar a base inteira.
  const [fNota, setFNota] = useState(() => params.get('nota') || '');
  const [fItem, setFItem] = useState(() => params.get('item') || '');

  // Seleção / edição em massa.
  const [selected, setSelected] = useState(() => new Set());
  const [showBulk, setShowBulk] = useState(false);
  const [bulkCampo, setBulkCampo] = useState('TAG');
  const [bulkValor, setBulkValor] = useState('');
  const [bulkCategoria, setBulkCategoria] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [confirmBulkDel, setConfirmBulkDel] = useState(false);
  const [bulkDelSaving, setBulkDelSaving] = useState(false);

  // `fresh` vem do "↻ Tentar de novo": depois de uma falha, insistir com o
  // mesmo dado guardado não ajudaria em nada.
  async function carregar(fresh = false) {
    setLoading(true);
    setErroCarregar('');
    const o = fresh ? { fresh: true } : undefined;
    try {
      // `carregarCategorias` entra aqui, e não num efeito próprio, porque
      // `isFolha` é síncrono (módulo, não estado): o catálogo tem de estar em
      // memória ANTES do setState que renderiza o formulário, senão o primeiro
      // render decide sobre o campo Tag com a semente do código.
      const [c, f, i, t, subs, cats, pend] = await Promise.all([
        custosApi.listar(o), fornecedorApi.listar(o), itensApi.listar(o), tagApi.listar(o),
        itensApi.subcategorias(), itensApi.categorias(),
        custosApi.itensAClassificar(o).catch(() => []),
        carregarCategorias({ forcar: fresh }),
      ]);
      setCustos(c);
      setFornecedores(f);
      setItens(i);
      setTags(t);
      setSubcats(subs);
      setCategoriasCad(cats);
      setQtdAClassificar(pend.length);
    } catch (e) {
      // Falha de LEITURA vai para um estado próprio, exibido acima da tabela.
      // Mandá-la para `error` (que só aparece dentro dos modais) deixava a tela
      // com uma tabela vazia e nenhuma explicação — o que se lê como "sumiram os
      // meus lançamentos". Nada é apagado aqui: o que já estava carregado
      // permanece na tela, porque só sobrescrevemos o estado em caso de sucesso.
      setErroCarregar(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  const itemSelecionado = useMemo(
    () => itens.find((i) => i.UUID === form.ITEM_UUID) || null,
    [itens, form.ITEM_UUID],
  );

  // Nomes de fornecedor para o combo de busca (evita recriar o array a cada render).
  const fornecedorNomes = useMemo(
    () => fornecedores.map((f) => f.NOME_FORNECEDOR),
    [fornecedores],
  );

  // --- Cascata Categoria → Subcategoria → Item (todos pesquisáveis) ----------
  // Categoria canônica (casa o texto digitado com a lista, case-insensitive).
  const categoriaResolvida = useMemo(
    () => categoriasCad.find((c) => norm(c) === norm(form.CATEGORIA)) || '',
    [categoriasCad, form.CATEGORIA],
  );
  // Subcategoria canônica (objeto { SUB_CATEGORIA, CATEGORIA }).
  const subResolvida = useMemo(
    () => subcats.find((s) => norm(s.SUB_CATEGORIA) === norm(form.SUB_CATEGORIA)) || null,
    [subcats, form.SUB_CATEGORIA],
  );
  // Opções de subcategoria: limitadas à categoria escolhida, se houver.
  const subcatsDaCategoria = useMemo(
    () => (categoriaResolvida ? subcats.filter((s) => s.CATEGORIA === categoriaResolvida) : subcats),
    [subcats, categoriaResolvida],
  );
  // Nomes de subcategoria para o combo de busca.
  const subcatNomes = useMemo(
    () => subcatsDaCategoria.map((s) => s.SUB_CATEGORIA),
    [subcatsDaCategoria],
  );
  // Itens disponíveis no combo, do filtro mais específico para o mais amplo:
  // subcategoria → categoria → todos. Permite buscar o item diretamente,
  // respeitando o que já foi escolhido na cascata.
  const itensDisponiveis = useMemo(() => {
    if (subResolvida) return itens.filter((i) => norm(i.SUB_CATEGORIA) === norm(subResolvida.SUB_CATEGORIA));
    if (categoriaResolvida) return itens.filter((i) => norm(i.CATEGORIA) === norm(categoriaResolvida));
    return itens;
  }, [itens, subResolvida, categoriaResolvida]);
  // Nomes de item para o combo (identidade ESTÁVEL entre teclas — evita que o
  // SearchableSelect re-normalize milhares de itens a cada dígito).
  const itemNomes = useMemo(
    () => itensDisponiveis.map((i) => i.DESCRICAO_ITEM),
    [itensDisponiveis],
  );
  // Resolve o texto do item para um item existente da lista disponível.
  const resolveItem = (txt) => itensDisponiveis.find((i) => norm(i.DESCRICAO_ITEM) === norm(txt)) || null;
  // Há texto de item novo (não casa com nenhum existente) → habilita criar inline.
  const itemNovo = Boolean(subResolvida && itemText.trim() && !form.ITEM_UUID);

  // Tag canônica (casa o texto digitado com a lista cadastrada, case-insensitive).
  const tagResolvida = useMemo(
    () => tags.find((t) => norm(t.TAG) === norm(form.TAG)) || null,
    [tags, form.TAG],
  );

  const exigeTag = isFolha(categoriaResolvida);
  const valorCalculado = toNum(form.QTD) * toNum(form.VALOR_UNIT);
  // Por padrão o total é QTD × V.Unit; se o usuário destravar "editar total",
  // passa a valer o que ele digitou.
  const valorTotal = totalManual ? toNum(form.VALOR_TOTAL) : valorCalculado;

  // Reclassificação (item 4): ao editar um custo e escolher uma subcategoria
  // diferente da classificação atual do item, a mudança afeta o ITEM e TODOS os
  // lançamentos dele (item = fonte da verdade). `reclassificando` liga o aviso e
  // o passo extra ao salvar.
  const reclassificando = Boolean(
    editing && editing !== 'novo' && itemSelecionado && subResolvida
    && norm(subResolvida.SUB_CATEGORIA) !== norm(itemSelecionado.SUB_CATEGORIA),
  );
  const lancamentosDoItem = useMemo(() => {
    if (!itemSelecionado) return 0;
    return custos.filter((c) => norm(c.ITEM) === norm(itemSelecionado.DESCRICAO_ITEM)).length;
  }, [custos, itemSelecionado]);

  function abrirNovo() {
    setForm(emptyForm);
    setItemText('');
    setTotalManual(false);
    setEditing('novo');
    setError('');
    setShowForm(true);
  }

  // Novo lançamento: trocar a categoria zera subcategoria/item; trocar a
  // subcategoria zera o item (cascata de escolha).
  // Edição de um custo existente: a categoria/subcategoria passam a RECLASSIFICAR
  // o item (o item permanece; a mudança vira reclassificação ao salvar).
  const emEdicao = editing && editing !== 'novo' && Boolean(form.ITEM_UUID);
  function setCategoria(v) {
    if (emEdicao) {
      setForm((f) => ({ ...f, CATEGORIA: v, SUB_CATEGORIA: '', TAG: isFolha(v) ? f.TAG : '' }));
      return;
    }
    setForm((f) => ({ ...f, CATEGORIA: v, SUB_CATEGORIA: '', ITEM_UUID: '', TAG: '' }));
    setItemText('');
  }
  function setSubcategoria(v) {
    const s = subcats.find((x) => norm(x.SUB_CATEGORIA) === norm(v));
    const cat = s ? s.CATEGORIA : form.CATEGORIA;
    if (emEdicao) {
      // Mantém o item; a subcategoria escolhida define a categoria e será aplicada
      // ao item (e a todos os custos dele) ao salvar.
      setForm((f) => ({ ...f, SUB_CATEGORIA: v, CATEGORIA: cat, TAG: isFolha(cat) ? f.TAG : '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      SUB_CATEGORIA: v,
      // Subcategoria que resolve preenche a categoria canônica (mantém consistência).
      CATEGORIA: cat,
      ITEM_UUID: '',
      TAG: isFolha(cat) ? f.TAG : '',
    }));
    setItemText('');
  }
  function onItemText(v) {
    setItemText(v);
    const it = resolveItem(v);
    setForm((f) => ({
      ...f,
      ITEM_UUID: it ? it.UUID : '',
      // Ao escolher um item direto, herda categoria/subcategoria dele — mantém a
      // cascata coerente mesmo quando o usuário busca pelo item primeiro.
      ...(it ? {
        CATEGORIA: it.CATEGORIA,
        SUB_CATEGORIA: it.SUB_CATEGORIA,
        // Herda a tag cadastrada no item (folha); senão mantém a que já estava.
        TAG: isFolha(it.CATEGORIA) ? (it.TAG || f.TAG) : '',
      } : {}),
    }));
  }
  // Cria o item novo (na subcategoria escolhida) sem sair do formulário e já o seleciona.
  async function criarItemInline() {
    const desc = itemText.trim();
    if (!desc || !subResolvida) return;
    setCriandoItem(true);
    setError('');
    try {
      const novo = await itensApi.criar({ DESCRICAO_ITEM: desc, SUB_CATEGORIA: subResolvida.SUB_CATEGORIA });
      const itemObj = {
        UUID: novo.UUID,
        DESCRICAO_ITEM: novo.DESCRICAO_ITEM,
        SUB_CATEGORIA: novo.SUB_CATEGORIA,
        CATEGORIA: novo.CATEGORIA,
      };
      setItens((prev) => [...prev, itemObj]);
      setForm((f) => ({ ...f, ITEM_UUID: novo.UUID }));
      setItemText(novo.DESCRICAO_ITEM);
    } catch (e) {
      setError(e.message);
    } finally {
      setCriandoItem(false);
    }
  }

  function abrirEdicao(c) {
    const item = itens.find((i) => i.DESCRICAO_ITEM === c.ITEM);
    const qtd = toNum(c.QTD);
    const vUnit = toNum(c.VALOR_UNIT);
    const vTotal = toNum(c.VALOR_TOTAL);
    // Detecta total ajustado à mão: se o gravado difere de QTD × V.Unit, abre já
    // em modo manual para não sobrescrever o ajuste ao salvar.
    const calculado = +(qtd * vUnit).toFixed(2);
    const manual = vTotal > 0 && Math.abs(vTotal - calculado) > 0.005;
    setForm({
      DATA_NOTA: c.DATA_NOTA,
      NUM_NOTA: c.NUM_NOTA,
      FORNECEDOR: c.FORNECEDOR,
      ITEM_UUID: item ? item.UUID : '',
      CATEGORIA: c.CATEGORIA || '',
      SUB_CATEGORIA: c.SUB_CATEGORIA || '',
      QTD: c.QTD,
      VALOR_UNIT: c.VALOR_UNIT,
      VALOR_TOTAL: manual ? c.VALOR_TOTAL : '',
      TAG: c.TAG || '',
    });
    setItemText(c.ITEM || '');
    setTotalManual(manual);
    setEditing(c);
    setError('');
    setShowForm(true);
  }

  function validarLocal() {
    if (!form.DATA_NOTA) return 'Informe a data da nota';
    if (!form.NUM_NOTA) return 'Informe o número da nota';
    if (!form.FORNECEDOR) return 'Selecione o fornecedor';
    if (!categoriaResolvida) return 'Selecione a categoria';
    if (!subResolvida) return 'Selecione a subcategoria';
    if (!form.ITEM_UUID) return itemText.trim() ? 'Crie o item novo (botão) ou selecione um existente' : 'Selecione o item';
    if (toNum(form.QTD) <= 0) return 'Quantidade inválida';
    if (toNum(form.VALOR_UNIT) < 0) return 'Valor unitário inválido';
    // Tag OPCIONAL na folha: só bloqueia se digitou algo que não é tag válida.
    if (exigeTag && form.TAG.trim() && !tagResolvida) {
      return 'Tag não cadastrada — selecione uma tag válida ou deixe em branco';
    }
    return '';
  }

  function tentarSalvar() {
    const msg = validarLocal();
    if (msg) { setError(msg); return; }
    setError('');
    setShowConfirmSave(true);
  }

  async function confirmarSalvar() {
    setError('');
    try {
      // Item 4: reclassificação. O item é a fonte da verdade — antes de salvar este
      // custo, aplica a nova subcategoria ao ITEM e a TODOS os custos dele (cascata
      // reaproveitando itens.atualizarEmMassa). Depois o custo é salvo já coerente.
      if (reclassificando) {
        await itensApi.atualizarEmMassa({
          ITEM_UUIDS: [itemSelecionado.UUID],
          campo: 'SUB_CATEGORIA',
          valor: subResolvida.SUB_CATEGORIA,
        });
      }
      const payload = {
        ...form,
        // Tag opcional na folha: grafia canônica quando resolve; vazio se em branco.
        TAG: exigeTag && tagResolvida ? tagResolvida.TAG : '',
        // Só envia total quando editado à mão; vazio = backend calcula QTD × V.Unit.
        VALOR_TOTAL: totalManual ? form.VALOR_TOTAL : '',
      };
      if (editing === 'novo') {
        await custosApi.criar(payload);
      } else {
        await custosApi.atualizar(editing.UUID, payload);
      }
      setShowConfirmSave(false);
      setShowForm(false);
      setEditing(null);
      await carregar();
    } catch (err) {
      setError(err.message);
      setShowConfirmSave(false);
    }
  }

  async function excluir(uuid) {
    try {
      await custosApi.remover(uuid);
      setConfirmDel(null);
      await carregar();
    } catch (err) {
      setError(err.message);
      setConfirmDel(null);
    }
  }

  // Opções de filtro derivadas dos dados.
  // Conjunto (normalizado) dos meses já escolhidos no filtro multi.
  const fMesAnosSet = useMemo(() => new Set(fMesAnos.map((m) => norm(m))), [fMesAnos]);
  // Meses/Ano presentes nos custos, sem os já selecionados (que viram chips).
  const mesesAno = useMemo(
    () => [...new Set(custos.map((c) => c.MES_ANO).filter(Boolean))]
      .filter((m) => !fMesAnosSet.has(norm(m)))
      .sort(),
    [custos, fMesAnosSet],
  );
  const categorias = useMemo(
    () => [...new Set(custos.map((c) => c.CATEGORIA).filter(Boolean))].sort(),
    [custos],
  );
  // Conjunto (normalizado) das subcategorias já escolhidas no filtro multi.
  const fSubcatsSet = useMemo(() => new Set(fSubcats.map((s) => norm(s))), [fSubcats]);
  // Subcategorias presentes nos custos, restritas à categoria escolhida (se houver)
  // e sem as já selecionadas (que viram chips).
  const subcategorias = useMemo(() => {
    const cat = fCategoria.trim().toLowerCase();
    return [...new Set(
      custos
        .filter((c) => !cat || String(c.CATEGORIA || '').toLowerCase().includes(cat))
        .map((c) => c.SUB_CATEGORIA)
        .filter(Boolean),
    )].filter((s) => !fSubcatsSet.has(norm(s))).sort();
  }, [custos, fCategoria, fSubcatsSet]);
  // Tags presentes nos custos (com a opção especial "(sem tag)" no topo).
  const tagsPresentes = useMemo(
    () => [...new Set(custos.map((c) => String(c.TAG || '').trim()).filter(Boolean))].sort(),
    [custos],
  );
  const tagOptions = useMemo(() => [SEM_TAG, ...tagsPresentes], [tagsPresentes]);
  // Dias (DD) com custo lançado — só faz sentido com EXATAMENTE 1 Mês/Ano escolhido
  // (dia entre meses diferentes seria ambíguo).
  const mesUnico = fMesAnos.length === 1 ? norm(fMesAnos[0]) : '';
  const diasDisponiveis = useMemo(() => {
    if (!mesUnico) return [];
    const set = new Set();
    for (const c of custos) {
      if (norm(c.MES_ANO) !== mesUnico) continue;
      const d = String(c.DATA_NOTA || '').split('/')[0];
      if (/^\d{2}$/.test(d)) set.add(d);
    }
    return [...set].sort((a, b) => +a - +b);
  }, [custos, mesUnico]);

  const filtrados = custos.filter((c) => {
    const nota = fNota.trim().toLowerCase();
    const item = fItem.trim().toLowerCase();
    const forn = fFornecedor.trim().toLowerCase();
    const cat = fCategoria.trim().toLowerCase();
    const tag = fTag.trim();
    // Multi-mês: o custo entra se o MES_ANO estiver entre os meses escolhidos.
    if (fMesAnosSet.size && !fMesAnosSet.has(norm(c.MES_ANO))) return false;
    if (fDia && String(c.DATA_NOTA || '').split('/')[0] !== fDia) return false;
    if (cat && !String(c.CATEGORIA || '').toLowerCase().includes(cat)) return false;
    // Multi-subcategoria: a subcategoria do custo precisa estar entre as escolhidas.
    if (fSubcatsSet.size && !fSubcatsSet.has(norm(c.SUB_CATEGORIA))) return false;
    if (forn && !String(c.FORNECEDOR || '').toLowerCase().includes(forn)) return false;
    if (tag) {
      if (tag === SEM_TAG) { if (String(c.TAG || '').trim()) return false; }
      else if (!String(c.TAG || '').toLowerCase().includes(tag.toLowerCase())) return false;
    }
    if (nota && !String(c.NUM_NOTA || '').toLowerCase().includes(nota)) return false;
    if (item && !String(c.ITEM || '').toLowerCase().includes(item)) return false;
    return true;
  });

  // Adiciona/remove subcategoria do filtro multi.
  function addSubFiltro(v) {
    const s = String(v || '').trim();
    if (s && !fSubcatsSet.has(norm(s))) setFSubcats((prev) => [...prev, s]);
  }
  function removeSubFiltro(v) {
    setFSubcats((prev) => prev.filter((s) => norm(s) !== norm(v)));
  }

  // Adiciona/remove Mês/Ano do filtro multi. Trocar a quantidade de meses zera o
  // filtro de Dia (que só vale com 1 mês).
  function addMesFiltro(v) {
    const m = String(v || '').trim();
    if (m && !fMesAnosSet.has(norm(m))) { setFMesAnos((prev) => [...prev, m]); setFDia(''); }
  }
  function removeMesFiltro(v) {
    setFMesAnos((prev) => prev.filter((m) => norm(m) !== norm(v)));
    setFDia('');
  }

  // Total e contagem continuam sobre o conjunto filtrado INTEIRO: o limite é de
  // exibição, e um total que mudasse com o corte de tela seria mentira.
  const totalFiltrado = filtrados.reduce((s, c) => s + toNum(c.VALOR_TOTAL), 0);

  // --- Limite de exibição ---------------------------------------------------
  const semFiltroAtivo = !fMesAnos.length && !fDia && !fCategoria.trim() && !fSubcats.length
    && !fFornecedor.trim() && !fTag.trim() && !fNota.trim() && !fItem.trim();
  const registrosExibidos = semFiltroAtivo
    ? [...filtrados].sort((a, b) => dataMs(b.DATA_NOTA) - dataMs(a.DATA_NOTA)).slice(0, LIMITE_SEM_FILTRO)
    : filtrados; // com filtro, mantém a ordem da planilha (como sempre foi)

  // --- Seleção em massa -----------------------------------------------------
  // O checkbox do cabeçalho marca apenas as linhas RENDERIZADAS: marcar 7 mil
  // registros invisíveis e sair aplicando edição em massa neles seria perigoso.
  const uuidsRenderizados = registrosExibidos.map((c) => c.UUID);
  const selecionadosVisiveis = uuidsRenderizados.filter((u) => selected.has(u));
  const todosVisiveisSelecionados = uuidsRenderizados.length > 0
    && selecionadosVisiveis.length === uuidsRenderizados.length;

  function toggleUm(uuid) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid); else next.add(uuid);
      return next;
    });
  }

  function toggleTodosVisiveis() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (todosVisiveisSelecionados) {
        uuidsRenderizados.forEach((u) => next.delete(u));
      } else {
        uuidsRenderizados.forEach((u) => next.add(u));
      }
      return next;
    });
  }

  function limparSelecao() {
    setSelected(new Set());
  }

  // Cascata categoria→subcategoria para o modal de edição em massa (CLASSIFICACAO).
  const bulkCategoriaResolvida = useMemo(
    () => categoriasCad.find((c) => norm(c) === norm(bulkCategoria)) || '',
    [categoriasCad, bulkCategoria],
  );
  const bulkSubcatsDaCategoria = useMemo(
    () => (bulkCategoriaResolvida ? subcats.filter((s) => s.CATEGORIA === bulkCategoriaResolvida) : subcats),
    [subcats, bulkCategoriaResolvida],
  );
  const bulkSubcatNomes = useMemo(
    () => bulkSubcatsDaCategoria.map((s) => s.SUB_CATEGORIA),
    [bulkSubcatsDaCategoria],
  );

  // Edição em massa do ITEM (v1.9.1): busca entre TODOS os itens cadastrados —
  // o objetivo é justamente juntar um lançamento que caiu no item errado com o
  // item certo, que em geral está em outra categoria/subcategoria. Só vale item
  // que JÁ EXISTE: criar item aqui, em massa, seria o caminho mais rápido para
  // multiplicar duplicata, que é o problema que esta edição vem resolver.
  const todosItemNomes = useMemo(() => itens.map((i) => i.DESCRICAO_ITEM), [itens]);
  const bulkItemResolvido = useMemo(
    () => itens.find((i) => norm(i.DESCRICAO_ITEM) === norm(bulkValor)) || null,
    [itens, bulkValor],
  );

  function abrirBulk() {
    setBulkCampo('TAG');
    setBulkValor('');
    setBulkCategoria('');
    setBulkError('');
    setShowBulk(true);
  }

  async function aplicarBulk() {
    setBulkError('');
    if (bulkCampo === 'FORNECEDOR' && !bulkValor) {
      setBulkError('Selecione o fornecedor'); return;
    }
    if (bulkCampo === 'CLASSIFICACAO' && !bulkValor) {
      setBulkError('Selecione a subcategoria'); return;
    }
    if (bulkCampo === 'ITEM' && !bulkItemResolvido) {
      setBulkError('Escolha um item já cadastrado (esta edição não cria item novo)'); return;
    }
    if (bulkCampo === 'VALOR_UNIT') {
      const v = toNum(bulkValor);
      if (!bulkValor.trim() || !Number.isFinite(v) || v < 0) {
        setBulkError('Informe um valor unitário válido (maior ou igual a zero)'); return;
      }
    }
    if (bulkCampo === 'QTD') {
      const v = toNum(bulkValor);
      // Quantidade zero não é permitida (mesma regra do lançamento individual).
      if (!bulkValor.trim() || !Number.isFinite(v) || v <= 0) {
        setBulkError('Informe uma quantidade válida (maior que zero)'); return;
      }
    }
    setBulkSaving(true);
    try {
      const uuids = [...selected];
      // No ITEM vai a descrição do CADASTRO, não o texto digitado (o combo aceita
      // digitação livre e o back casa por nome).
      const valor = bulkCampo === 'ITEM' ? bulkItemResolvido.DESCRICAO_ITEM : bulkValor;
      const r = await custosApi.atualizarEmMassa({ uuids, campo: bulkCampo, valor });
      // Linhas sem quantidade válida não têm total possível e são puladas pelo
      // backend — avisar é melhor do que fechar como se tudo tivesse ido.
      if (r?.ignorados?.length) {
        setBulkError(`${r.atualizados} atualizado(s). ${r.ignorados.length} lançamento(s) foram pulados por quantidade inválida.`);
        limparSelecao();
        await carregar();
        return;
      }
      setShowBulk(false);
      limparSelecao();
      await carregar();
    } catch (err) {
      setBulkError(err.message);
    } finally {
      setBulkSaving(false);
    }
  }

  async function excluirEmMassa() {
    setError('');
    setBulkDelSaving(true);
    try {
      const uuids = [...selected];
      await custosApi.removerEmMassa(uuids);
      setConfirmBulkDel(false);
      limparSelecao();
      await carregar();
    } catch (err) {
      setError(err.message);
      setConfirmBulkDel(false);
    } finally {
      setBulkDelSaving(false);
    }
  }

  return (
    <div>
      <h1 className="page-title">Custos</h1>

      <CellUsageBar />

      <div className="toolbar">
        {escrever && (
          <>
            <button className="btn" onClick={abrirNovo}>+ Novo lançamento</button>
            <button className="btn btn-ghost" onClick={() => setShowImport(true)}>Importar planilha</button>
            <button className="btn btn-ghost" onClick={() => setShowImportXml(true)}>Importar NF-e (.zip)</button>
            <button className="btn btn-ghost" onClick={() => setShowImportNfse(true)}>Importar NFS-e (PDF)</button>
          </>
        )}
        {escrever && qtdAClassificar > 0 && (
          <button
            className="btn btn-sm"
            style={{ background: 'var(--down, #e0a800)', color: '#1b1f29' }}
            title="Itens importados sem categoria/subcategoria"
            onClick={() => setShowClassificar(true)}
          >
            ⚠ {qtdAClassificar} item(ns) a classificar
          </button>
        )}
        <div className="spacer" />
        <div className="field" style={{ maxWidth: 180 }}>
          <label>Mês/Ano {fMesAnos.length > 0 ? `(${fMesAnos.length})` : ''}</label>
          <SearchableSelect
            value=""
            onPick={addMesFiltro}
            onChange={() => {}}
            options={mesesAno}
            placeholder={fMesAnos.length ? 'Adicionar outro...' : 'Todos...'}
          />
          {fMesAnos.length > 0 && (
            <div className="filtro-chips">
              {fMesAnos.map((m) => (
                <span key={m} className="filtro-chip">
                  {m}
                  <button type="button" onClick={() => removeMesFiltro(m)} title="Remover">×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        {mesUnico && (
          <div className="field" style={{ maxWidth: 110 }}>
            <label>Dia</label>
            <SearchableSelect
              value={fDia}
              onChange={setFDia}
              options={diasDisponiveis}
              placeholder="Todos..."
              emptyText="Sem dias"
            />
          </div>
        )}
        <div className="field" style={{ maxWidth: 180 }}>
          <label>Categoria</label>
          <SearchableSelect
            value={fCategoria}
            onChange={(v) => { setFCategoria(v); setFSubcats([]); }}
            options={categorias}
            placeholder="Todas..."
          />
        </div>
        <div className="field" style={{ maxWidth: 210 }}>
          <label>Subcategoria {fSubcats.length > 0 ? `(${fSubcats.length})` : ''}</label>
          <SearchableSelect
            value=""
            onPick={addSubFiltro}
            onChange={() => {}}
            options={subcategorias}
            placeholder={fSubcats.length ? 'Adicionar outra...' : 'Todas...'}
          />
          {fSubcats.length > 0 && (
            <div className="filtro-chips">
              {fSubcats.map((s) => (
                <span key={s} className="filtro-chip">
                  {s}
                  <button type="button" onClick={() => removeSubFiltro(s)} title="Remover">×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="field" style={{ maxWidth: 180 }}>
          <label>Fornecedor</label>
          <SearchableSelect
            value={fFornecedor}
            onChange={setFFornecedor}
            options={fornecedorNomes}
            placeholder="Todos..."
          />
        </div>
        <div className="field" style={{ maxWidth: 150 }}>
          <label>Tag</label>
          <SearchableSelect
            value={fTag}
            onChange={setFTag}
            options={tagOptions}
            placeholder="Todas..."
          />
        </div>
        <div className="field" style={{ maxWidth: 150 }}>
          <label>Nº Nota</label>
          <input value={fNota} onChange={(e) => setFNota(e.target.value)} placeholder="Pesquisar nota..." />
        </div>
        <div className="field" style={{ maxWidth: 180 }}>
          <label>Item</label>
          <input value={fItem} onChange={(e) => setFItem(e.target.value)} placeholder="Pesquisar item..." />
        </div>
      </div>

      <div className="card">
        <div className="row-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            {filtrados.length} lançamentos · Total {brl(totalFiltrado)}
            {semFiltroAtivo && filtrados.length > LIMITE_SEM_FILTRO && (
              <span className="custos-limite-nota">
                Exibindo os {LIMITE_SEM_FILTRO} lançamentos mais recentes. Aplique um filtro para ver todos.
              </span>
            )}
          </h3>
          {escrever && selected.size > 0 && (
            <div className="row-actions" style={{ alignItems: 'center', gap: 8 }}>
              <span className="muted">{selected.size} selecionado(s)</span>
              <button className="btn btn-sm" onClick={abrirBulk}>Editar em massa</button>
              <button className="btn btn-sm btn-danger" onClick={() => setConfirmBulkDel(true)}>Excluir selecionados</button>
              <button className="btn btn-sm btn-ghost" onClick={limparSelecao}>Limpar seleção</button>
            </div>
          )}
        </div>
        {erroCarregar && (
          <div className="load-error">
            <div>
              <strong>Não foi possível ler os lançamentos da planilha.</strong>
              <div className="load-error-motivo">{erroCarregar}</div>
              <div className="load-error-calma">
                Nenhum dado foi perdido — isto é uma falha de leitura, não de gravação.
                Os lançamentos continuam na planilha.
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => carregar(true)} disabled={loading}>
              {loading ? 'Tentando...' : '↻ Tentar de novo'}
            </button>
          </div>
        )}
        {loading ? <div className="empty">Carregando...</div> : (
          <div className="table-wrap">
            <table className="sticky-actions">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      checked={todosVisiveisSelecionados}
                      onChange={toggleTodosVisiveis}
                      title="Selecionar os lançamentos exibidos"
                    />
                  </th>
                  <th>Data</th>
                  <th>Nº Nota</th>
                  <th>Fornecedor</th>
                  <th>Item</th>
                  <th>Categoria</th>
                  <th>Subcategoria</th>
                  <th>Tag</th>
                  <th className="num">Qtd</th>
                  <th className="num">V. Unit</th>
                  <th className="num">Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {registrosExibidos.map((c) => (
                  <tr key={c.UUID} className={selected.has(c.UUID) ? 'selected-row' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(c.UUID)}
                        onChange={() => toggleUm(c.UUID)}
                      />
                    </td>
                    <td>{c.DATA_NOTA}</td>
                    <td>{c.NUM_NOTA}</td>
                    <td>{c.FORNECEDOR}</td>
                    <td>{c.ITEM}</td>
                    <td><span className={categoriaBadgeClass(c.CATEGORIA)}>{c.CATEGORIA}</span></td>
                    <td>{c.SUB_CATEGORIA || '—'}</td>
                    <td>{c.TAG || '—'}</td>
                    <td className="num">{toNum(c.QTD)}</td>
                    <td className="num">{brl(c.VALOR_UNIT)}</td>
                    <td className="num">{brl(c.VALOR_TOTAL)}</td>
                    <td>
                      <div className="row-actions">
                        {escrever ? (
                          <>
                            <button className="btn btn-sm btn-ghost" onClick={() => abrirEdicao(c)}>Editar</button>
                            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDel(c)}>Excluir</button>
                          </>
                        ) : <span className="muted">—</span>}
                      </div>
                    </td>
                  </tr>
                ))}
                {/* A mensagem de vazio precisa dizer POR QUE está vazio: "nenhum
                    lançamento" numa tela que falhou ao carregar, ou que está
                    filtrada, é o que passa a impressão de dado perdido. */}
                {registrosExibidos.length === 0 && (
                  <tr>
                    <td colSpan={12} className="empty">
                      {erroCarregar
                        ? 'A lista não pôde ser carregada — veja o aviso acima.'
                        : (semFiltroAtivo
                          ? 'Nenhum lançamento.'
                          : 'Nenhum lançamento para os filtros atuais. Limpe os filtros para ver os demais.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <Modal
          title={editing === 'novo' ? 'Novo custo' : 'Editar custo'}
          onClose={() => setShowForm(false)}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancelar</button>
              <button className="btn" onClick={tentarSalvar}>Revisar e salvar</button>
            </>
          )}
        >
          <div className="grid grid-2" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Data da nota</label>
              <input
                type="date"
                value={brToIso(form.DATA_NOTA)}
                onChange={(e) => setForm({ ...form, DATA_NOTA: isoToBr(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Nº Nota</label>
              <input value={form.NUM_NOTA} onChange={(e) => setForm({ ...form, NUM_NOTA: e.target.value })} />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label>Fornecedor</label>
            <SearchableSelect
              value={form.FORNECEDOR}
              onChange={(v) => setForm({ ...form, FORNECEDOR: v })}
              options={fornecedorNomes}
              placeholder="Selecionar ou digitar..."
            />
          </div>

          {/* Cascata Categoria → Subcategoria → Item (todos pesquisáveis por digitação) */}
          <div className="grid grid-2" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Categoria</label>
              <SearchableSelect
                value={form.CATEGORIA}
                onChange={setCategoria}
                options={categoriasCad}
                placeholder="Selecionar ou digitar..."
                fixedMenu
              />
            </div>
            <div className="field">
              <label>Subcategoria</label>
              <SearchableSelect
                value={form.SUB_CATEGORIA}
                onChange={setSubcategoria}
                options={subcatNomes}
                placeholder={categoriaResolvida ? 'Selecionar ou digitar...' : 'Escolha a categoria (ou digite)'}
              />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label>Item</label>
            <SearchableSelect
              value={itemText}
              onChange={onItemText}
              options={itemNomes}
              placeholder="Digite para buscar o item..."
              fixedMenu
            />
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {subResolvida
                ? `Buscando entre os itens da subcategoria ${subResolvida.SUB_CATEGORIA} (${itensDisponiveis.length}).`
                : categoriaResolvida
                  ? `Buscando entre os itens da categoria ${categoriaResolvida} (${itensDisponiveis.length}). Escolha a subcategoria para refinar.`
                  : `Buscando entre todos os itens (${itensDisponiveis.length}). Escolha categoria/subcategoria para refinar.`}
            </p>
            {form.ITEM_UUID && (
              <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>✓ Item existente selecionado</p>
            )}
            {itemNovo && (
              <div className="row-actions" style={{ marginTop: 6, justifyContent: 'flex-start', alignItems: 'center', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={criarItemInline} disabled={criandoItem}>
                  {criandoItem ? 'Criando...' : `➕ Criar item "${itemText.trim()}" em ${subResolvida.SUB_CATEGORIA}`}
                </button>
                <span className="muted" style={{ fontSize: 12 }}>item não encontrado nesta subcategoria</span>
              </div>
            )}
            {!form.ITEM_UUID && itemText.trim() && !subResolvida && (
              <span className="muted" style={{ fontSize: 12 }}>
                Para criar um item novo, selecione antes a subcategoria.
              </span>
            )}
          </div>

          {reclassificando && (
            <div
              className="card"
              style={{
                marginBottom: 12, padding: '10px 12px',
                borderLeft: '3px solid var(--down, #e0a800)',
              }}
            >
              ⚠ <strong>Reclassificação:</strong> mudar para{' '}
              <strong>{subResolvida.SUB_CATEGORIA}</strong> ({subResolvida.CATEGORIA}) vai
              alterar o item <strong>“{itemSelecionado.DESCRICAO_ITEM}”</strong> (hoje em{' '}
              {itemSelecionado.SUB_CATEGORIA || '—'}/{itemSelecionado.CATEGORIA || '—'}) e{' '}
              <strong>todos os {lancamentosDoItem} lançamento(s)</strong> desse item — não só este.
            </div>
          )}

          {exigeTag && (
            <div className="field" style={{ marginBottom: 12 }}>
              <label>Tag (opcional — folha)</label>
              <input
                list="custo-tag-dl"
                value={form.TAG}
                onChange={(e) => setForm({ ...form, TAG: e.target.value })}
                placeholder="Selecionar ou digitar..."
              />
              <datalist id="custo-tag-dl">
                {tags.map((t) => <option key={t.UUID} value={t.TAG} />)}
              </datalist>
              {form.TAG.trim() && !tagResolvida && (
                <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Tag não encontrada — escolha uma tag cadastrada.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-2" style={{ marginBottom: 12 }}>
            <div className="field">
              <label>Quantidade</label>
              <input type="number" step="any" value={form.QTD} onChange={(e) => setForm({ ...form, QTD: e.target.value })} />
            </div>
            <div className="field">
              <label>Valor unitário</label>
              <input type="number" step="any" value={form.VALOR_UNIT} onChange={(e) => setForm({ ...form, VALOR_UNIT: e.target.value })} />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ margin: 0 }}>Valor total</label>
              {totalManual ? (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => { setTotalManual(false); setForm({ ...form, VALOR_TOTAL: '' }); }}
                >
                  ↺ recalcular (Qtd × V.Unit)
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => { setTotalManual(true); setForm({ ...form, VALOR_TOTAL: valorCalculado }); }}
                >
                  ✏ editar total
                </button>
              )}
            </div>
            {totalManual ? (
              <input
                type="number"
                step="any"
                value={form.VALOR_TOTAL}
                onChange={(e) => setForm({ ...form, VALOR_TOTAL: e.target.value })}
              />
            ) : (
              <div className="kpi-value" style={{ marginTop: 4 }}>{brl(valorTotal)}</div>
            )}
            {totalManual && (
              <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Total ajustado manualmente — calculado seria {brl(valorCalculado)}.
              </p>
            )}
          </div>

          {error && <div className="error-msg">{error}</div>}
        </Modal>
      )}

      {showConfirmSave && (
        <Modal
          title="Confirmar lançamento"
          onClose={() => setShowConfirmSave(false)}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setShowConfirmSave(false)}>Voltar</button>
              <button className="btn" onClick={confirmarSalvar}>Confirmar e salvar</button>
            </>
          )}
        >
          <div className="modal-summary">
            <div><span className="muted">Data</span><span>{form.DATA_NOTA}</span></div>
            <div><span className="muted">Nº Nota</span><span>{form.NUM_NOTA}</span></div>
            <div><span className="muted">Fornecedor</span><span>{form.FORNECEDOR}</span></div>
            <div><span className="muted">Item</span><span>{itemSelecionado?.DESCRICAO_ITEM}</span></div>
            <div><span className="muted">Categoria</span><span>{itemSelecionado?.CATEGORIA}</span></div>
            {exigeTag && <div><span className="muted">Tag</span><span>{form.TAG}</span></div>}
            <div><span className="muted">Qtd × V.Unit</span><span>{toNum(form.QTD)} × {brl(form.VALOR_UNIT)}</span></div>
            <div className="total"><span>Total</span><span>{brl(valorTotal)}</span></div>
          </div>
          {error && <div className="error-msg">{error}</div>}
        </Modal>
      )}

      {confirmDel && (
        <ConfirmDialog
          message={`Excluir o lançamento de ${confirmDel.ITEM} (${confirmDel.DATA_NOTA})?`}
          onConfirm={() => excluir(confirmDel.UUID)}
          onCancel={() => setConfirmDel(null)}
        />
      )}

      {confirmBulkDel && (
        <ConfirmDialog
          message={`Excluir os ${selected.size} lançamentos selecionados? Esta ação não pode ser desfeita.`}
          confirmLabel={bulkDelSaving ? 'Excluindo...' : `Excluir ${selected.size}`}
          onConfirm={excluirEmMassa}
          onCancel={() => setConfirmBulkDel(false)}
        />
      )}

      {showBulk && (
        <Modal
          title={`Editar em massa (${selected.size} lançamentos)`}
          onClose={() => setShowBulk(false)}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setShowBulk(false)} disabled={bulkSaving}>Cancelar</button>
              <button className="btn" onClick={aplicarBulk} disabled={bulkSaving}>
                {bulkSaving ? 'Aplicando...' : 'Aplicar a todos'}
              </button>
            </>
          )}
        >
          <p className="muted" style={{ marginTop: 0 }}>
            O valor escolhido será replicado para os {selected.size} lançamentos selecionados.
          </p>
          <div className="field" style={{ marginBottom: 12 }}>
            <label>Campo</label>
            <select
              value={bulkCampo}
              onChange={(e) => { setBulkCampo(e.target.value); setBulkValor(''); setBulkCategoria(''); setBulkError(''); }}
            >
              <option value="TAG">Tag</option>
              <option value="FORNECEDOR">Fornecedor</option>
              <option value="CLASSIFICACAO">Categoria / Subcategoria</option>
              <option value="ITEM">Item</option>
              <option value="VALOR_UNIT">Valor unitário</option>
              <option value="QTD">Quantidade</option>
            </select>
          </div>
          {bulkCampo === 'ITEM' ? (
            <>
              <div className="field">
                <label>Novo item</label>
                <SearchableSelect
                  value={bulkValor}
                  onChange={setBulkValor}
                  options={todosItemNomes}
                  placeholder="Buscar item cadastrado..."
                  fixedMenu
                />
              </div>
              {bulkItemResolvido ? (
                <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                  ✓ Item existente. Os {selected.size} lançamentos passam a ter
                  subcategoria <strong>{bulkItemResolvido.SUB_CATEGORIA || '(a classificar)'}</strong> e
                  categoria <strong>{bulkItemResolvido.CATEGORIA || '(sem categoria)'}</strong>,
                  como no cadastro do item.
                </p>
              ) : (
                <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                  Escolha um item <strong>já cadastrado</strong> — esta edição não cria item novo.
                  Use quando a importação gravou o mesmo produto com outro nome e os
                  custos ficaram divididos em dois itens.
                </p>
              )}
              <p className="muted" style={{ fontSize: 12 }}>
                A <strong>tag</strong> de cada lançamento é preservada (ela é do lançamento,
                não do item). O item antigo, se ficar sem nenhum lançamento e ainda estiver
                “a classificar”, sai do cadastro automaticamente.
              </p>
            </>
          ) : bulkCampo === 'CLASSIFICACAO' ? (
            <>
              <div className="field" style={{ marginBottom: 12 }}>
                <label>Categoria</label>
                <SearchableSelect
                  value={bulkCategoria}
                  onChange={(v) => { setBulkCategoria(v); setBulkValor(''); }}
                  options={categoriasCad}
                  placeholder="Selecionar ou digitar..."
                  fixedMenu
                />
              </div>
              <div className="field">
                <label>Subcategoria</label>
                <SearchableSelect
                  value={bulkValor}
                  onChange={(v) => {
                    setBulkValor(v);
                    const s = subcats.find((x) => norm(x.SUB_CATEGORIA) === norm(v));
                    if (s) setBulkCategoria(s.CATEGORIA);
                  }}
                  options={bulkSubcatNomes}
                  placeholder={bulkCategoriaResolvida ? 'Selecionar ou digitar...' : 'Escolha a categoria (ou digite)'}
                  fixedMenu
                />
              </div>
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                A <strong>categoria</strong> filtra as subcategorias disponíveis. Ao escolher uma
                subcategoria diretamente, a categoria é preenchida automaticamente.
                A classificação será aplicada apenas aos custos selecionados — o cadastro
                do item <strong>não</strong> é alterado.
              </p>
            </>
          ) : (
            <div className="field">
              <label>
                {bulkCampo === 'TAG' ? 'Nova tag'
                  : bulkCampo === 'FORNECEDOR' ? 'Novo fornecedor'
                    : bulkCampo === 'QTD' ? 'Nova quantidade'
                      : 'Novo valor unitário (R$)'}
              </label>
              {bulkCampo === 'TAG' ? (
                <select value={bulkValor} onChange={(e) => setBulkValor(e.target.value)}>
                  <option value="">(limpar tag)</option>
                  {tags.map((t) => <option key={t.UUID} value={t.TAG}>{t.TAG}</option>)}
                </select>
              ) : bulkCampo === 'FORNECEDOR' ? (
                <select value={bulkValor} onChange={(e) => setBulkValor(e.target.value)}>
                  <option value="">Selecione...</option>
                  {fornecedores.map((f) => <option key={f.UUID} value={f.NOME_FORNECEDOR}>{f.NOME_FORNECEDOR}</option>)}
                </select>
              ) : (
                <input
                  type="text"
                  inputMode="decimal"
                  value={bulkValor}
                  onChange={(e) => setBulkValor(e.target.value)}
                  placeholder={bulkCampo === 'QTD' ? 'Ex.: 3 ou 0,5' : 'Ex.: 12,50'}
                />
              )}
            </div>
          )}
          {bulkCampo === 'TAG' && (
            <p className="muted" style={{ fontSize: 12 }}>
              Útil para tagear de uma vez os custos de folha (filtre pela categoria, selecione todos e aplique).
            </p>
          )}
          {(bulkCampo === 'VALOR_UNIT' || bulkCampo === 'QTD') && (
            <div className="muted" style={{ fontSize: 12 }}>
              <p style={{ margin: '0 0 6px' }}>
                O <strong>Valor total</strong> de cada lançamento é recalculado como
                {bulkCampo === 'QTD'
                  ? <> <strong>nova quantidade × V. unit</strong> — o valor unitário de cada linha é</>
                  : <> <strong>Qtd × novo valor unitário</strong> — a quantidade de cada linha é</>}
                {' '}preservado, então o total fica diferente de linha para linha.
              </p>
              <p style={{ margin: '0 0 6px' }}>
                ⚠ Onde o total tiver sido <strong>ajustado manualmente</strong>, o ajuste será
                substituído pelo recálculo. Lançamentos
                {bulkCampo === 'QTD' ? ' sem valor unitário válido' : ' sem quantidade válida'}
                {' '}são pulados e reportados.
              </p>
              <p style={{ margin: 0 }}>
                Use <strong>vírgula</strong> para decimal (<code>2,5</code>). Um ponto sozinho é
                lido como decimal — <code>1.200</code> vale <strong>1,2</strong>; para mil e
                duzentos escreva <code>1200</code>.
              </p>
            </div>
          )}
          {bulkError && <div className="error-msg">{bulkError}</div>}
        </Modal>
      )}

      {showImport && (
        <ImportModal
          title="Importar Custos"
          hint='Colunas esperadas: DATA, N° NOTA, LISTA FORNECEDOR, ITENS, SUB CATEGORIA, CATEGORIA, UN, VALOR, TOTAL (opcional). O sistema deriva mês/ano da data, usa o TOTAL do arquivo quando vier preenchido (senão calcula UN × VALOR), cria fornecedores e itens que ainda não existem e deixa a tag em branco nos itens de folha. Linhas sem nota viram "Sem Nota", sem fornecedor viram "Sem Fornecedor", e linhas sem data recebem o último dia do mês (do arquivo ou informado abaixo).'
          parse={parseCustos}
          onImport={(rows, extra) => custosApi.importar(rows, extra)}
          renderExtra={(ctx) => <CustosDateStep {...ctx} />}
          chunkSize={2000}
          templateColumns={['DATA', 'N° NOTA', 'LISTA FORNECEDOR', 'ITENS', 'SUB CATEGORIA', 'CATEGORIA', 'UN', 'VALOR', 'TOTAL']}
          templateName="modelo-custos.xlsx"
          renderResult={(r) => <ImportResult result={r} />}
          onClose={() => setShowImport(false)}
          onDone={carregar}
        />
      )}

      {showImportXml && (
        <ImportModalXml
          onImport={(notas) => custosApi.importarXml(notas)}
          renderResult={(r) => <ImportResult result={r} />}
          onClose={() => setShowImportXml(false)}
          onDone={carregar}
        />
      )}

      {showImportNfse && (
        <ImportNfsePdfModal
          fornecedores={fornecedores}
          itens={itens}
          custos={custos}
          onClose={() => setShowImportNfse(false)}
          onDone={carregar}
        />
      )}

      {showClassificar && (
        <ClassificarItensModal
          onClose={() => { setShowClassificar(false); carregar(); }}
          onChanged={(restantes) => {
            setQtdAClassificar(restantes);
            if (restantes === 0) setShowClassificar(false);
          }}
          onSubcategoriasChanged={carregar}
        />
      )}
    </div>
  );
}
