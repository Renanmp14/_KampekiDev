import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { categoriasApi, itensApi } from '../api/resources.js';
import { podeEscrever } from '../api/client.js';
import { carregarCategorias, GRUPOS_CATEGORIA, classeBadge } from '../utils/categorias.js';
import { brl } from '../utils/format.js';

// Cadastro de categorias (v1.9). Até a 1.8.3 as categorias eram uma lista
// escrita em código: criar uma exigia alterar o programa e gerar versão. Agora
// são cadastro, como as subcategorias desde a 1.4.1.
//
// A tela existe tanto para criar (inofensivo) quanto para defender quem usa da
// operação perigosa: trocar o COMPORTAMENTO de uma categoria que já tem
// lançamento reinterpreta o passado, e isso tem de ficar visível ANTES de salvar.

const emptyForm = { CATEGORIA: '', COMPORTAMENTO: 'custo', GRUPO: 'Outros' };

export default function Categorias() {
  // Perfil de consulta não vê os controles de escrita (o backend também barra).
  const escrever = podeEscrever();
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [busca, setBusca] = useState('');
  const [mostrarInativas, setMostrarInativas] = useState(false);

  const [form, setForm] = useState(emptyForm);
  const [editando, setEditando] = useState(null);
  const [salvando, setSalvando] = useState(false);

  // Confirmação da troca de comportamento (chega com o impacto do backend).
  const [confirmacao, setConfirmacao] = useState(null); // { impacto, payload }
  const [aExcluir, setAExcluir] = useState(null);
  // Criar subcategoria sem sair daqui. Sem isto a categoria nasce INERTE: o item
  // tem a categoria DERIVADA da subcategoria (itens.js -> categoriaDe), então uma
  // categoria sem nenhuma subcategoria não tem porta de entrada — não aceita item,
  // logo não aceita custo, logo não aparece em dashboard nenhum. A tela mostrava
  // "subcategorias: 0" e não oferecia a saída.
  const [novaSubDe, setNovaSubDe] = useState(null); // a categoria alvo
  const [novaSubNome, setNovaSubNome] = useState('');

  async function carregar() {
    setLoading(true);
    setErro('');
    try {
      const g = await categoriasApi.gestao();
      setLista(g);
      // O catálogo em memória do app precisa acompanhar: o campo Tag da tela de
      // Custos e os grupos dos dashboards leem dele.
      await carregarCategorias({ forcar: true });
    } catch (e) {
      setErro(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista
      .filter((c) => (mostrarInativas ? true : c.ATIVO))
      .filter((c) => (q ? c.CATEGORIA.toLowerCase().includes(q) : true));
  }, [lista, busca, mostrarInativas]);

  const emUso = (c) => c.subcategorias > 0 || c.itens > 0 || c.custos > 0;

  // Categorias ativas sem nenhuma subcategoria — as "inertes".
  const semSubcat = useMemo(
    () => lista.filter((c) => c.ATIVO && c.subcategorias === 0),
    [lista],
  );

  function abrirEdicao(c) {
    setEditando(c);
    setForm({ CATEGORIA: c.CATEGORIA, COMPORTAMENTO: c.COMPORTAMENTO, GRUPO: c.GRUPO });
    setMsg('');
    setErro('');
  }

  function fecharForm() {
    setEditando(null);
    setForm(emptyForm);
  }

  async function salvar() {
    setErro('');
    setMsg('');
    const nome = form.CATEGORIA.trim();
    if (!nome) { setErro('Informe o nome da categoria.'); return; }
    if (!form.GRUPO) { setErro('Escolha o grupo onde ela soma nos dashboards.'); return; }

    setSalvando(true);
    try {
      if (!editando) {
        await categoriasApi.criar({
          CATEGORIA: nome, COMPORTAMENTO: form.COMPORTAMENTO, GRUPO: form.GRUPO,
        });
        setMsg(`Categoria "${nome.toUpperCase()}" criada.`);
      } else {
        const payload = {
          CATEGORIA: editando.CATEGORIA,
          NOVO_NOME: nome,
          NOVO_COMPORTAMENTO: form.COMPORTAMENTO,
          NOVO_GRUPO: form.GRUPO,
        };
        try {
          setMsg(resumoEdicao(await categoriasApi.editar(payload)));
        } catch (e) {
          // 409 CONFIRMACAO_NECESSARIA: o backend recusa a troca de
          // comportamento em categoria COM uso e devolve o impacto. A tela
          // mostra os números e só então oferece confirmar — é a defesa
          // prometida ao cliente, em vez de um "tem certeza?" sem conteúdo.
          if (e.code === 'CONFIRMACAO_NECESSARIA') {
            setConfirmacao({ impacto: e.impacto, payload });
            setSalvando(false);
            return;
          }
          throw e;
        }
      }
      fecharForm();
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarMudanca() {
    const { payload } = confirmacao;
    setConfirmacao(null);
    setSalvando(true);
    setErro('');
    try {
      setMsg(resumoEdicao(await categoriasApi.editar({ ...payload, confirmado: true })));
      fecharForm();
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(c) {
    setErro('');
    setMsg('');
    try {
      await categoriasApi.definirAtivo(c.CATEGORIA, !c.ATIVO);
      setMsg(c.ATIVO
        ? `"${c.CATEGORIA}" desativada — saiu dos cadastros, o histórico continua inteiro.`
        : `"${c.CATEGORIA}" reativada.`);
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function criarSubcategoria() {
    const nome = novaSubNome.trim();
    if (!nome) { setErro('Informe o nome da subcategoria.'); return; }
    const alvo = novaSubDe;
    setErro('');
    setMsg('');
    try {
      await itensApi.criarSubcategoria({ SUB_CATEGORIA: nome, CATEGORIA: alvo.CATEGORIA });
      setNovaSubDe(null);
      setNovaSubNome('');
      setMsg(
        `Subcategoria "${nome.toUpperCase()}" criada em ${alvo.CATEGORIA}. `
        + 'Já dá para cadastrar itens nela, em Itens → + Novo item.',
      );
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function excluir() {
    const c = aExcluir;
    setAExcluir(null);
    setErro('');
    setMsg('');
    try {
      await categoriasApi.remover(c.CATEGORIA);
      setMsg(`Categoria "${c.CATEGORIA}" excluída.`);
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <div>
      <h2 className="page-title">Categorias</h2>

      <p className="rec-hint">
        A categoria decide duas coisas: se o lançamento <b>exige Tag</b> e entra no módulo
        Folha (o <b>comportamento</b>), e onde ela <b>soma nos dashboards</b> (o <b>grupo</b>).
        Criar é inofensivo; <b>mudar o comportamento</b> de uma categoria que já tem
        lançamento reinterpreta o passado — a tela avisa com números antes de salvar.
      </p>

      {msg && (
        <div className="rec-aviso-ok" style={{ marginTop: 12 }}>
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} title="Fechar">×</button>
        </div>
      )}

      {/* Categoria sem subcategoria não aceita item, e sem item não há custo —
          então ela não aparece em dashboard nenhum. O aviso é o que evita a
          conclusão de que "a categoria nova não funciona". */}
      {!loading && semSubcat.length > 0 && (
        <p className="rec-hint" style={{ marginTop: 12 }}>
          ⚠ <b>{semSubcat.length === 1 ? 'Uma categoria ainda não tem' : `${semSubcat.length} categorias ainda não têm`} subcategoria</b>
          {' '}({semSubcat.map((c) => c.CATEGORIA).join(', ')}). O item recebe a categoria{' '}
          <b>pela subcategoria</b>, então enquanto isso ela não aceita itens — e, sem
          lançamento, não aparece nos dashboards. Use <b>+ Subcategoria</b> na linha dela.
        </p>
      )}

      {escrever && (
        <div className="card">
          <div className="card-title">
            {editando ? `Editar "${editando.CATEGORIA}"` : 'Nova categoria'}
          </div>

          <div className="form-row">
            <div className="field">
              <label>Nome</label>
              <input
                value={form.CATEGORIA}
                onChange={(e) => setForm((f) => ({ ...f, CATEGORIA: e.target.value }))}
                placeholder="FOLHA POA PRESENCIAL"
                style={{ textTransform: 'uppercase' }}
              />
            </div>

            <div className="field">
              <label>Ela se comporta como…</label>
              <div className="caixa-tipo-toggle">
                {[
                  { v: 'folha', rotulo: 'Folha', dica: 'exige Tag e entra no módulo Folha' },
                  { v: 'custo', rotulo: 'Custo normal', dica: 'não pede Tag' },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    className={`caixa-tipo ${form.COMPORTAMENTO === o.v ? 'ativo' : ''}`}
                    onClick={() => setForm((f) => ({
                      ...f,
                      COMPORTAMENTO: o.v,
                      // Conveniência: folha quase sempre soma no grupo Folha.
                      // Continua editável no campo ao lado.
                      GRUPO: o.v === 'folha' ? 'Folha' : f.GRUPO,
                    }))}
                    title={o.dica}
                  >
                    {o.rotulo}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Soma junto com… (nos dashboards)</label>
              <select
                value={form.GRUPO}
                onChange={(e) => setForm((f) => ({ ...f, GRUPO: e.target.value }))}
              >
                {GRUPOS_CATEGORIA.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>

          {form.COMPORTAMENTO === 'folha' && (
            <p className="rec-hint">
              Marcada como <b>folha</b>: o lançamento passa a pedir a <b>Tag</b>, e os custos
              dela entram na <b>Folha</b>, no <b>Dash Folha</b> e na <b>Análise por Período</b> —
              igual à Folha Canoas hoje.
            </p>
          )}

          <div className="toolbar" style={{ marginTop: 14, marginBottom: 0 }}>
            <button className="btn" onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando…' : (editando ? 'Salvar alterações' : 'Criar categoria')}
            </button>
            {editando && (
              <button className="btn btn-ghost" onClick={fecharForm} disabled={salvando}>
                Cancelar
              </button>
            )}
          </div>

          {erro && <div className="error-msg">{erro}</div>}
        </div>
      )}

      <div className="toolbar">
        <div className="field">
          <label>Buscar</label>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome da categoria..."
          />
        </div>
        <div className="field" style={{ flex: '0 0 auto', minWidth: 0 }}>
          <label>&nbsp;</label>
          <label className="muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
            <input
              type="checkbox"
              checked={mostrarInativas}
              onChange={(e) => setMostrarInativas(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            Mostrar desativadas
          </label>
        </div>
        <div className="spacer" />
        <span className="muted">{filtradas.length} de {lista.length}</span>
        <button className="btn btn-ghost" onClick={carregar} disabled={loading}>
          ↻ Atualizar
        </button>
      </div>

      {!escrever && erro && <div className="error-msg">{erro}</div>}

      {loading ? <div className="empty">Carregando…</div> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Categoria</th>
                <th>Comportamento</th>
                <th>Grupo</th>
                <th>Subcats</th>
                <th>Itens</th>
                <th>Custos</th>
                <th>Situação</th>
                {escrever && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filtradas.map((c) => (
                <tr key={c.CATEGORIA} className={c.ATIVO ? '' : 'readonly'}>
                  <td>
                    <span className={classeBadge(c.CATEGORIA)}>{c.CATEGORIA}</span>
                    {c.doSistema && (
                      <span className="muted" style={{ fontSize: 11, marginLeft: 6 }}>
                        sistema
                      </span>
                    )}
                  </td>
                  <td>{c.COMPORTAMENTO === 'folha' ? 'Folha (exige Tag)' : 'Custo normal'}</td>
                  <td>{c.GRUPO}</td>
                  <td>
                    {c.subcategorias === 0 ? (
                      <span
                        className="muted"
                        title="Sem subcategoria, esta categoria não aceita itens — e por isso não aparece em nenhum dashboard."
                      >
                        0 ⚠
                      </span>
                    ) : c.subcategorias}
                  </td>
                  <td>{c.itens}</td>
                  <td>{c.custos}</td>
                  <td>{c.ATIVO ? 'ativa' : <span className="muted">desativada</span>}</td>
                  {escrever && (
                    <td className="row-actions">
                      <button className="btn btn-sm btn-ghost" onClick={() => abrirEdicao(c)}>
                        Editar
                      </button>
                      <button
                        className={`btn btn-sm ${c.subcategorias === 0 ? '' : 'btn-ghost'}`}
                        onClick={() => { setNovaSubDe(c); setNovaSubNome(''); setErro(''); }}
                        title="Criar uma subcategoria dentro desta categoria"
                      >
                        + Subcategoria
                      </button>
                      <button className="btn btn-sm btn-ghost" onClick={() => alternarAtivo(c)}>
                        {c.ATIVO ? 'Desativar' : 'Reativar'}
                      </button>
                      {/* Excluir só aparece sem uso: com uso o backend recusa e
                          orienta a desativar — não vale oferecer um botão que
                          sempre falha. */}
                      {!emUso(c) && (
                        <button className="btn btn-sm btn-danger" onClick={() => setAExcluir(c)}>
                          Excluir
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {filtradas.length === 0 && (
                <tr>
                  <td colSpan={escrever ? 8 : 7}>
                    <div className="empty">Nenhuma categoria neste recorte.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {confirmacao && (
        <ConfirmacaoComportamento
          impacto={confirmacao.impacto}
          onConfirm={confirmarMudanca}
          onCancel={() => setConfirmacao(null)}
        />
      )}

      {novaSubDe && (
        <Modal
          title={`Nova subcategoria em ${novaSubDe.CATEGORIA}`}
          onClose={() => setNovaSubDe(null)}
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setNovaSubDe(null)}>Cancelar</button>
              <button className="btn" onClick={criarSubcategoria}>Criar</button>
            </>
          )}
        >
          <div className="field">
            <label>Nome da subcategoria</label>
            <input
              value={novaSubNome}
              onChange={(e) => setNovaSubNome(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') criarSubcategoria(); }}
              placeholder="FOLHA POA PRESENCIAL"
              style={{ textTransform: 'uppercase' }}
              autoFocus
            />
          </div>
          <p className="rec-hint">
            É a subcategoria que leva o item para esta categoria — o item guarda a
            subcategoria, e a categoria vem dela.
            {novaSubDe.COMPORTAMENTO === 'folha' && (
              <> Como <b>{novaSubDe.CATEGORIA}</b> é de folha, os itens criados nela já
              aceitam <b>Tag</b> e os custos entram no <b>Dash Folha</b>.</>
            )}
          </p>
          {erro && <div className="error-msg">{erro}</div>}
        </Modal>
      )}

      {aExcluir && (
        <ConfirmDialog
          message={`Excluir a categoria "${aExcluir.CATEGORIA}"? Ninguém a usa, então nada mais é afetado.`}
          onConfirm={excluir}
          onCancel={() => setAExcluir(null)}
        />
      )}
    </div>
  );
}

function resumoEdicao(r) {
  const partes = [`Categoria salva como "${r.CATEGORIA}".`];
  if (r.renomeada) {
    partes.push(
      `Renomeação aplicada em ${r.subcategorias} subcategoria(s), `
      + `${r.itens} item(ns) e ${r.custos} custo(s).`,
    );
  }
  if (r.comportamentoAlterado) {
    partes.push(r.COMPORTAMENTO === 'folha'
      ? 'Agora é folha: os lançamentos dela exigem Tag e entram no módulo Folha.'
      : 'Agora é custo normal: as tags foram limpas e os valores saíram dos totais da Folha.');
  }
  return partes.join(' ');
}

/**
 * Confirmação da troca de comportamento, com o impacto que o backend calculou.
 * O conteúdo difere nos dois sentidos porque o estrago é diferente: ir para
 * folha deixa lançamentos antigos SEM TAG; sair da folha TIRA valor dos totais.
 */
function ConfirmacaoComportamento({ impacto, onConfirm, onCancel }) {
  const i = impacto || {};
  const paraFolha = i.comportamentoDestino === 'folha';

  return (
    <Modal
      title="Confirmar mudança de comportamento"
      onClose={onCancel}
      footer={(
        <>
          <button className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn btn-danger" onClick={onConfirm}>Entendi, aplicar</button>
        </>
      )}
    >
      <p>
        <b>{i.CATEGORIA}</b> vai deixar de ser{' '}
        <b>{i.comportamentoAtual === 'folha' ? 'folha' : 'custo normal'}</b> e passar a ser{' '}
        <b>{paraFolha ? 'folha' : 'custo normal'}</b>. Isto reinterpreta o que já está
        lançado:
      </p>

      <ul style={{ paddingLeft: 20, fontSize: 13, lineHeight: 1.6 }}>
        <li>
          <b>{i.custos}</b> custo(s) e <b>{i.itens}</b> item(ns) nesta categoria, somando{' '}
          <b>{brl(i.valorCustos)}</b>.
        </li>
        {paraFolha ? (
          <>
            <li>
              Passam a <b>entrar no módulo Folha</b> — <b>{brl(i.valorEntraNaFolha)}</b>{' '}
              aparecem nos totais da Folha, que hoje não os contam.
            </li>
            <li>
              <b>{i.custosSemTag}</b> custo(s) e <b>{i.itensSemTag}</b> item(ns) ficarão{' '}
              <b>sem Tag</b>, porque antes esta categoria não pedia Tag. Eles aparecem
              agrupados em <b>(sem tag)</b> no Dash Folha até serem preenchidos — dá para
              resolver de uma vez pela <b>edição em massa de Tag</b>, na tela de Custos.
            </li>
          </>
        ) : (
          <>
            <li>
              <b>Saem do módulo Folha</b>: <b>{brl(i.valorSaiDaFolha)}</b> desaparecem dos
              totais da Folha, e os gráficos mudam de um dia para o outro.
            </li>
            <li>
              <b>{i.tagsLimpas}</b> registro(s) perdem a Tag, que deixa de fazer sentido
              fora da folha.
            </li>
          </>
        )}
        <li>Nenhum lançamento é apagado — só passa a ser lido de outra forma.</li>
      </ul>
    </Modal>
  );
}
