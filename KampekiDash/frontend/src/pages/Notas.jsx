import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { notasApi } from '../api/resources.js';
import { podeEscrever } from '../api/client.js';
import SearchableSelect from '../components/SearchableSelect.jsx';
import { brl, mesAnoKey } from '../utils/format.js';
import { carregarCategorias, classeBadge } from '../utils/categorias.js';
import { useTelaEstreita } from '../utils/useMediaQuery.js';

// Validação de notas (v1.9 Fase 2).
//
// Mestre-detalhe: as notas em cima, os lançamentos da nota clicada embaixo. O
// visto é a ÚNICA escrita — a tela NÃO edita custo, para não duplicar a tela de
// Custos. Quem precisa corrigir vai para lá (há link por nota).
//
// Os filtros são os mesmos de Custos, mais "validada". Um detalhe de semântica
// que vale saber: uma nota agrupa vários lançamentos, que podem ter categorias,
// subcategorias e itens diferentes. Então um filtro de categoria significa
// "notas que têm ALGUMA linha nessa categoria" — e o detalhe segue mostrando a
// nota inteira, não só as linhas que casaram, porque conferir meia nota contra o
// papel não serve para nada.

const SEM_TAG = '(sem tag)';

// Teto da lista SEM filtro (v1.9.1). A base inteira são milhares de notas e a
// tela abria pesada para, na prática, conferir as últimas. Com QUALQUER filtro
// aplicado o teto sai: o recorte é intencional e tem de vir completo, senão
// "validar todas as do recorte" marcaria só as 100 primeiras.
const LIMITE_SEM_FILTRO = 100;
const norm = (s) => String(s || '').trim().toUpperCase();

const dataMs = (br) => {
  const m = String(br || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0;
};

export default function Notas() {
  // O visto é escrita, logo exige perfil admin (decisão registrada na 1.9).
  const escrever = podeEscrever();
  // ≤520px: a tabela de 8 colunas vira lista de cartões (padrão de Recorrentes).
  const estreita = useTelaEstreita();
  const [notas, setNotas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Filtros (os mesmos de Custos)
  const [fMeses, setFMeses] = useState([]);
  const [fDia, setFDia] = useState('');
  const [fCategoria, setFCategoria] = useState('');
  const [fSubs, setFSubs] = useState([]);
  const [fFornecedor, setFFornecedor] = useState('');
  const [fTag, setFTag] = useState('');
  const [fNumNota, setFNumNota] = useState('');
  const [fItem, setFItem] = useState('');
  const [fSituacao, setFSituacao] = useState(''); // '' | pendente | validada | alterada

  const [aberta, setAberta] = useState(''); // chave da nota com o detalhe aberto
  const [selecionadas, setSelecionadas] = useState([]);

  async function carregar(fresh = false) {
    setLoading(true);
    setErro('');
    try {
      const [lista] = await Promise.all([
        notasApi.listar(fresh ? { fresh: true } : undefined),
        carregarCategorias({ forcar: fresh }),
      ]);
      setNotas(lista);
      setSelecionadas([]);
    } catch (e) {
      setErro(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  // --- opções dos filtros, derivadas do dado -------------------------------
  const opcoes = useMemo(() => {
    const meses = new Set();
    const cats = new Set();
    const subs = new Set();
    const forns = new Set();
    const tags = new Set();
    const itens = new Set();
    for (const n of notas) {
      if (n.fornecedor) forns.add(n.fornecedor);
      for (const l of n.linhas) {
        const k = mesAnoKey(l.mesAno);
        if (k) meses.add(k);
        if (l.categoria) cats.add(l.categoria);
        if (l.subcategoria) subs.add(l.subcategoria);
        if (l.tag) tags.add(l.tag);
        if (l.item) itens.add(l.item);
      }
    }
    return {
      meses: [...meses].sort().reverse(),
      cats: [...cats].sort(),
      subs: [...subs].sort(),
      forns: [...forns].sort(),
      tags: [...tags].sort(),
      itens: [...itens].sort(),
    };
  }, [notas]);

  // Subcategoria se restringe à categoria escolhida (mesma cascata de Custos).
  const subsDisponiveis = useMemo(() => {
    if (!fCategoria) return opcoes.subs;
    const s = new Set();
    for (const n of notas) {
      for (const l of n.linhas) {
        if (norm(l.categoria) === norm(fCategoria) && l.subcategoria) s.add(l.subcategoria);
      }
    }
    return [...s].sort();
  }, [notas, opcoes.subs, fCategoria]);

  const filtradas = useMemo(() => {
    // Uma nota passa quando tem ALGUMA linha que casa com os filtros de linha.
    const casaLinha = (l) => {
      if (fCategoria && norm(l.categoria) !== norm(fCategoria)) return false;
      if (fSubs.length && !fSubs.some((x) => norm(x) === norm(l.subcategoria))) return false;
      if (fTag === SEM_TAG) { if (String(l.tag || '').trim()) return false; }
      else if (fTag && norm(l.tag) !== norm(fTag)) return false;
      if (fItem && norm(l.item) !== norm(fItem)) return false;
      if (fMeses.length && !fMeses.includes(mesAnoKey(l.mesAno))) return false;
      return true;
    };

    const temFiltroDeLinha = fCategoria || fSubs.length || fTag || fItem || fMeses.length;

    return notas.filter((n) => {
      if (fSituacao && n.situacao !== fSituacao) return false;
      if (fFornecedor && norm(n.fornecedor) !== norm(fFornecedor)) return false;
      if (fNumNota && !String(n.numNota).toLowerCase().includes(fNumNota.trim().toLowerCase())) return false;
      if (fDia) {
        const m = String(n.dataNota).match(/^(\d{2})\//);
        if (!m || String(Number(m[1])) !== String(Number(fDia))) return false;
      }
      if (temFiltroDeLinha && !n.linhas.some(casaLinha)) return false;
      return true;
    }).sort((a, b) => dataMs(b.dataNota) - dataMs(a.dataNota));
  }, [notas, fSituacao, fFornecedor, fNumNota, fDia, fCategoria, fSubs, fTag, fItem, fMeses]);

  const resumo = useMemo(() => {
    const total = filtradas.reduce((s, n) => s + n.total, 0);
    const pendentes = filtradas.filter((n) => n.situacao === 'pendente').length;
    const alteradas = filtradas.filter((n) => n.situacao === 'alterada').length;
    return { total, pendentes, alteradas };
  }, [filtradas]);

  const temFiltro = fMeses.length || fDia || fCategoria || fSubs.length || fFornecedor
    || fTag || fNumNota || fItem || fSituacao;

  function limparFiltros() {
    setFMeses([]); setFDia(''); setFCategoria(''); setFSubs([]); setFFornecedor('');
    setFTag(''); setFNumNota(''); setFItem(''); setFSituacao('');
  }

  // O que vai para a tela. Sem filtro, só as 100 mais recentes (`filtradas` já
  // vem ordenada por data desc).
  const visiveis = useMemo(
    () => (temFiltro ? filtradas : filtradas.slice(0, LIMITE_SEM_FILTRO)),
    [filtradas, temFiltro],
  );

  const marcada = (chave) => selecionadas.includes(chave);
  const alternar = (chave) => setSelecionadas(
    (s) => (s.includes(chave) ? s.filter((x) => x !== chave) : [...s, chave]),
  );
  // A seleção em massa só alcança o que está À VISTA — marcar notas que a tela
  // não mostrou e sair validando em lote seria o pior tipo de surpresa.
  const todasMarcadas = visiveis.length > 0 && visiveis.every((n) => marcada(n.chave));

  function alternarTodas() {
    setSelecionadas(todasMarcadas ? [] : visiveis.map((n) => n.chave));
  }

  async function aplicar(acao) {
    if (!selecionadas.length) return;
    setSalvando(true);
    setErro('');
    setMsg('');
    try {
      if (acao === 'validar') {
        const r = await notasApi.validar(selecionadas);
        const partes = [`${r.validadas} nota(s) validada(s).`];
        if (r.revalidadas) partes.push(`${r.revalidadas} já tinha(m) visto e foi(ram) atualizada(s).`);
        if (r.inexistentes?.length) partes.push(`${r.inexistentes.length} não existe(m) mais nos lançamentos.`);
        setMsg(partes.join(' '));
      } else {
        const r = await notasApi.invalidar(selecionadas);
        setMsg(`${r.invalidadas} visto(s) removido(s).`);
      }
      await carregar(true);
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  const notaAberta = visiveis.find((n) => n.chave === aberta);

  return (
    <div>
      <h2 className="page-title">Validação de notas</h2>

      <p className="rec-hint">
        Confira a nota contra o documento e marque o visto. Esta tela <b>não edita
        custo</b> — para corrigir, use o link <b>ver em Custos</b> da nota. O visto
        registra <b>quem</b> validou e <b>quando</b>, e se a nota mudar depois disso ela
        passa a aparecer como <b>alterada</b> em vez de seguir exibindo um ✓ que já não
        corresponde.
      </p>

      {msg && (
        <div className="rec-aviso-ok" style={{ marginTop: 12 }}>
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} title="Fechar">×</button>
        </div>
      )}
      {erro && <div className="error-msg">{erro}</div>}

      <div className="toolbar">
        <div className="field">
          <label>Mês/Ano {fMeses.length ? `(${fMeses.length})` : ''}</label>
          <SearchableSelect
            value=""
            onChange={() => {}}
            onPick={(k) => setFMeses((m) => (m.includes(k) ? m : [...m, k]))}
            options={opcoes.meses.filter((m) => !fMeses.includes(m))}
            placeholder={fMeses.length ? 'Adicionar outro...' : 'Todos...'}
          />
          {fMeses.length > 0 && (
            <div className="filtro-chips">
              {fMeses.map((m) => (
                <span key={m} className="filtro-chip">
                  {m.split('-').reverse().join('/')}
                  <button type="button" onClick={() => setFMeses((x) => x.filter((y) => y !== m))}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        {fMeses.length > 0 && (
          <div className="field" style={{ maxWidth: 110 }}>
            <label>Dia</label>
            <select value={fDia} onChange={(e) => setFDia(e.target.value)}>
              <option value="">Todos</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label>Categoria</label>
          <select
            value={fCategoria}
            onChange={(e) => { setFCategoria(e.target.value); setFSubs([]); }}
          >
            <option value="">Todas</option>
            {opcoes.cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="field">
          <label>Subcategoria {fSubs.length ? `(${fSubs.length})` : ''}</label>
          <SearchableSelect
            value=""
            onChange={() => {}}
            onPick={(v) => setFSubs((s) => (s.includes(v) ? s : [...s, v]))}
            options={subsDisponiveis.filter((s) => !fSubs.includes(s))}
            placeholder={fSubs.length ? 'Adicionar outra...' : 'Todas...'}
          />
          {fSubs.length > 0 && (
            <div className="filtro-chips">
              {fSubs.map((s) => (
                <span key={s} className="filtro-chip">
                  {s}
                  <button type="button" onClick={() => setFSubs((x) => x.filter((y) => y !== s))}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label>Fornecedor</label>
          <SearchableSelect
            value={fFornecedor}
            onChange={setFFornecedor}
            options={opcoes.forns}
            placeholder="Todos..."
          />
        </div>

        <div className="field">
          <label>Tag</label>
          <select value={fTag} onChange={(e) => setFTag(e.target.value)}>
            <option value="">Todas</option>
            <option value={SEM_TAG}>{SEM_TAG}</option>
            {opcoes.tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div className="field" style={{ maxWidth: 140 }}>
          <label>Nº Nota</label>
          <input value={fNumNota} onChange={(e) => setFNumNota(e.target.value)} placeholder="Número..." />
        </div>

        <div className="field">
          <label>Item</label>
          <SearchableSelect
            value={fItem}
            onChange={setFItem}
            options={opcoes.itens}
            placeholder="Todos..."
          />
        </div>

        <div className="field" style={{ maxWidth: 170 }}>
          <label>Validada</label>
          <select value={fSituacao} onChange={(e) => setFSituacao(e.target.value)}>
            <option value="">Todas</option>
            <option value="pendente">Não (pendentes)</option>
            <option value="validada">Sim (validadas)</option>
            <option value="alterada">Alteradas após o visto</option>
          </select>
        </div>

        {temFiltro ? (
          <button className="btn btn-ghost" onClick={limparFiltros}>Limpar filtros</button>
        ) : null}
        <div className="spacer" />
        <button className="btn btn-ghost" onClick={() => carregar(true)} disabled={loading}>
          ↻ Atualizar
        </button>
      </div>

      <p className="rec-hint" style={{ marginTop: 0 }}>
        <b>{filtradas.length}</b> nota(s) no recorte · <b>{resumo.pendentes}</b> pendente(s)
        {resumo.alteradas > 0 && <> · <b>{resumo.alteradas}</b> alterada(s) após o visto</>}
        {' '}· <b>{brl(resumo.total)}</b>
        {visiveis.length < filtradas.length && (
          <> · exibindo as <b>{visiveis.length}</b> mais recentes</>
        )}
      </p>

      {visiveis.length < filtradas.length && (
        <p className="rec-hint" style={{ marginTop: 0 }}>
          Sem filtro, a tela mostra as <b>{LIMITE_SEM_FILTRO}</b> notas mais recentes.
          Aplique qualquer filtro para ver <b>todas</b> as notas do recorte, sem limite.
        </p>
      )}

      {escrever && selecionadas.length > 0 && (
        <div className="rec-aviso-ok" style={{ marginBottom: 12 }}>
          <span><b>{selecionadas.length}</b> nota(s) selecionada(s)</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-sm" onClick={() => aplicar('validar')} disabled={salvando}>
              {salvando ? 'Salvando…' : '✓ Validar'}
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => aplicar('invalidar')} disabled={salvando}>
              Remover visto
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setSelecionadas([])}>
              Limpar
            </button>
          </span>
        </div>
      )}

      {loading ? <div className="empty">Carregando…</div> : estreita ? (
        /* Telefone: 8 colunas não cabem em 390px — a lista vira cartões, com o
           detalhe da nota expandindo dentro do próprio cartão. Mesmo padrão das
           recorrências (ver .rec-cards). */
        <div className="nota-cards">
          {escrever && visiveis.length > 0 && (
            <button className="btn btn-sm btn-ghost" onClick={alternarTodas}>
              {todasMarcadas ? 'Limpar seleção' : `Selecionar as ${visiveis.length} exibidas`}
            </button>
          )}
          {visiveis.map((n) => (
            <div
              key={n.chave}
              className={`nota-card${n.situacao === 'alterada' ? ' nota-card-alerta' : ''}`}
            >
              <div className="nota-card-topo">
                <div style={{ minWidth: 0 }}>
                  <strong className="nota-card-num">Nota {n.numNota}</strong>
                  <div className="nota-card-forn">{n.fornecedor}</div>
                </div>
                <Situacao nota={n} />
              </div>
              <div className="nota-card-destaque">
                <span className="nota-card-valor">{brl(n.total)}</span>
                <span className="muted">{n.dataNota} · {n.linhas.length} item(ns)</span>
              </div>
              <div className="nota-card-acoes">
                {escrever && (
                  <label className="nota-card-check">
                    <input
                      type="checkbox"
                      checked={marcada(n.chave)}
                      onChange={() => alternar(n.chave)}
                    />
                    Selecionar
                  </label>
                )}
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => setAberta(aberta === n.chave ? '' : n.chave)}
                >
                  {aberta === n.chave ? '▾ Ocultar itens' : '▸ Ver itens'}
                </button>
              </div>
              {aberta === n.chave && <Detalhe nota={n} estreita />}
            </div>
          ))}
          {visiveis.length === 0 && (
            <div className="empty">
              {notas.length === 0
                ? 'Nenhum lançamento de custo para conferir.'
                : 'Nenhuma nota neste recorte.'}
            </div>
          )}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {escrever && (
                  <th style={{ width: 32 }}>
                    <input
                      type="checkbox"
                      checked={todasMarcadas}
                      onChange={alternarTodas}
                      title="Selecionar todas as notas exibidas"
                    />
                  </th>
                )}
                <th>Data</th>
                <th>Nº Nota</th>
                <th>Fornecedor</th>
                <th>Itens</th>
                <th>Total</th>
                <th>Situação</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((n) => (
                <React.Fragment key={n.chave}>
                  <tr
                    className={aberta === n.chave ? 'selected-row' : (n.situacao === 'alterada' ? 'alert-row' : '')}
                    onClick={() => setAberta(aberta === n.chave ? '' : n.chave)}
                    style={{ cursor: 'pointer' }}
                  >
                    {escrever && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={marcada(n.chave)} onChange={() => alternar(n.chave)} />
                      </td>
                    )}
                    <td>{n.dataNota}</td>
                    <td>{n.numNota}</td>
                    <td>{n.fornecedor}</td>
                    <td>{n.linhas.length}</td>
                    <td>{brl(n.total)}</td>
                    <td><Situacao nota={n} /></td>
                    <td>{aberta === n.chave ? '▾' : '▸'}</td>
                  </tr>

                  {aberta === n.chave && (
                    <tr>
                      <td colSpan={escrever ? 8 : 7} style={{ padding: 0 }}>
                        <Detalhe nota={n} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {visiveis.length === 0 && (
                <tr>
                  <td colSpan={escrever ? 8 : 7}>
                    <div className="empty">
                      {notas.length === 0
                        ? 'Nenhum lançamento de custo para conferir.'
                        : 'Nenhuma nota neste recorte.'}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && notaAberta === undefined && aberta && (
        <p className="rec-hint">A nota aberta saiu do recorte dos filtros.</p>
      )}
    </div>
  );
}

function Situacao({ nota }) {
  if (nota.situacao === 'validada') {
    return (
      <span className="badge badge-folha" title={`Validada por ${nota.validadoPor || '—'} em ${nota.validadoEm || '—'}`}>
        ✓ validada{nota.validadoPor ? ` · ${nota.validadoPor.split('@')[0]}` : ''}
      </span>
    );
  }
  if (nota.situacao === 'alterada') {
    const o = [];
    if (nota.mudouTotal) o.push(`total era ${brl(nota.totalNaValidacao)}`);
    if (nota.mudouLinhas) o.push(`tinha ${nota.linhasNaValidacao} linha(s)`);
    return (
      <span className="badge badge-default" title={`No visto: ${o.join('; ')}`}>
        ⚠ mudou após o visto
      </span>
    );
  }
  return <span className="badge badge-cmv">pendente</span>;
}

function Detalhe({ nota, estreita = false }) {
  // Link para a tela de Custos já filtrada pela nota — o mesmo recurso que o
  // calendário de Recorrentes usa. Conferir é aqui; corrigir é lá.
  const linkCustos = nota.numNota && nota.numNota !== '—'
    ? `/custos?nota=${encodeURIComponent(nota.numNota)}`
    : null;

  return (
    <div style={{ padding: '12px 14px', background: 'var(--surface-2)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <strong style={{ fontSize: 12 }}>
          ITENS DA NOTA {nota.numNota} · {nota.fornecedor} · {nota.dataNota}
        </strong>
        {/* `Link`, não `<a href>`: um href recarregaria o app inteiro e refaria
            todas as chamadas da sessão. */}
        {linkCustos && (
          <Link className="btn btn-sm btn-ghost" to={linkCustos}>ver em Custos</Link>
        )}
      </div>
      {estreita ? (
        /* No telefone os itens viram blocos: 6 colunas numa tela de 390px
           obrigariam a rolar na horizontal dentro de um card que já é estreito. */
        <div className="nota-itens">
          {nota.linhas.map((l) => (
            <div className="nota-item" key={l.uuid}>
              <div className="nota-item-nome">{l.item || '—'}</div>
              <div className="nota-item-class">
                {l.categoria
                  ? <span className={classeBadge(l.categoria)}>{l.categoria}</span>
                  : <span className="muted">sem categoria</span>}
                <span className="muted">
                  {l.subcategoria || '(a classificar)'}
                </span>
              </div>
              <div className="nota-item-num">
                <span className="muted">
                  {l.qtd.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} × {brl(l.valorUnit)}
                </span>
                <strong>{brl(l.valorTotal)}</strong>
              </div>
            </div>
          ))}
          <div className="nota-item nota-item-total">
            <span>Total da nota</span>
            <strong>{brl(nota.total)}</strong>
          </div>
        </div>
      ) : (
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Subcategoria</th>
            <th>Categoria</th>
            <th>Qtd</th>
            <th>V. unit</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {nota.linhas.map((l) => (
            <tr key={l.uuid}>
              <td>{l.item || '—'}</td>
              <td>{l.subcategoria || <span className="muted">(a classificar)</span>}</td>
              <td>
                {l.categoria
                  ? <span className={classeBadge(l.categoria)}>{l.categoria}</span>
                  : <span className="muted">—</span>}
              </td>
              <td>{l.qtd.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}</td>
              <td>{brl(l.valorUnit)}</td>
              <td>{brl(l.valorTotal)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={5} style={{ textAlign: 'right' }}><strong>Total da nota</strong></td>
            <td><strong>{brl(nota.total)}</strong></td>
          </tr>
        </tbody>
      </table>
      )}
    </div>
  );
}
