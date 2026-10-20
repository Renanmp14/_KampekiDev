import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { usuariosApi } from '../api/resources.js';
import { podeEscrever } from '../api/client.js';

// Usuários e permissões (v1.9 Fase 3).
//
// Só quem tem o módulo `sistema.usuarios` chega aqui — o backend barra o recurso
// inteiro para os demais, então ninguém se promove.
//
// A árvore de módulos vem do BACKEND (`/api/usuarios/modulos`), que é a mesma
// fonte que o middleware usa para decidir. Assim o cadastro nunca oferece um
// módulo que o servidor não conhece.

const emptyForm = {
  email: '', nome: '', senha: '', perfil: 'leitura', modulos: [], ativo: true,
};

export default function Usuarios() {
  const escrever = podeEscrever();
  const [lista, setLista] = useState([]);
  const [secoes, setSecoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');

  const [form, setForm] = useState(emptyForm);
  const [editando, setEditando] = useState(null); // o usuário em edição
  const [modalAberto, setModalAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aExcluir, setAExcluir] = useState(null);

  // Exportação do .env
  const [selecionados, setSelecionados] = useState([]);
  const [exportado, setExportado] = useState(null);

  async function carregar() {
    setLoading(true);
    setErro('');
    try {
      const [us, cat] = await Promise.all([usuariosApi.listar(), usuariosApi.modulos()]);
      setLista(us);
      setSecoes(cat.secoes || []);
    } catch (e) {
      setErro(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  const todosIds = useMemo(
    () => secoes.flatMap((s) => s.modulos.map((m) => m.id)),
    [secoes],
  );

  function abrirNovo() {
    setForm(emptyForm);
    setEditando(null);
    setModalAberto(true);
    setErro('');
    setMsg('');
  }

  function abrirEdicao(u) {
    setEditando(u);
    setModalAberto(true);
    setForm({
      email: u.email,
      nome: u.nome || '',
      senha: '', // em branco MANTÉM a atual
      perfil: u.perfil,
      // `null` do backend significa "não declarado" = todos. A tela materializa
      // a lista para a pessoa poder desmarcar o que quiser.
      modulos: u.modulos === null ? [...todosIds] : [...u.modulos],
      ativo: u.ativo,
    });
    setErro('');
    setMsg('');
  }

  function fechar() {
    setModalAberto(false);
    setEditando(null);
    setForm(emptyForm);
    setErro('');
  }

  const marcado = (id) => form.modulos.includes(id);

  function alternar(id) {
    setForm((f) => ({
      ...f,
      modulos: f.modulos.includes(id)
        ? f.modulos.filter((x) => x !== id)
        : [...f.modulos, id],
    }));
  }

  // Marcar/desmarcar a SEÇÃO inteira — é o pedido literal do cliente ("pode
  // marcar uma seção inteira ou telas específicas").
  function alternarSecao(sec) {
    const ids = sec.modulos.map((m) => m.id);
    const todosMarcados = ids.every((id) => form.modulos.includes(id));
    setForm((f) => ({
      ...f,
      modulos: todosMarcados
        ? f.modulos.filter((x) => !ids.includes(x))
        : [...new Set([...f.modulos, ...ids])],
    }));
  }

  // Um usuário que só tem módulos de leitura não grava nada, mesmo sendo admin —
  // é a regra do backend ("escrever é módulo + perfil"). A tela diz isso em vez
  // de deixar a pessoa descobrir depois.
  const escreveAlgo = useMemo(() => {
    const comEscrita = new Set(
      secoes.flatMap((s) => s.modulos.filter((m) => m.escreve).map((m) => m.id)),
    );
    return form.modulos.some((id) => comEscrita.has(id));
  }, [secoes, form.modulos]);

  async function salvar() {
    setErro('');
    setMsg('');
    if (!form.email.trim()) { setErro('Informe o e-mail.'); return; }
    if (!editando && !form.senha) { setErro('Informe a senha.'); return; }
    if (form.senha && form.senha.length < 4) {
      setErro('A senha precisa ter pelo menos 4 caracteres.');
      return;
    }

    setSalvando(true);
    try {
      const payload = {
        email: form.email.trim(),
        nome: form.nome.trim(),
        perfil: form.perfil,
        modulos: form.modulos,
        ativo: form.ativo,
      };
      if (form.senha) payload.senha = form.senha;

      if (editando) {
        await usuariosApi.atualizar(editando.UUID, payload);
        setMsg(`Usuário "${payload.email}" salvo.`);
      } else {
        await usuariosApi.criar(payload);
        setMsg(`Usuário "${payload.email}" criado.`);
      }
      fechar();
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    const u = aExcluir;
    setAExcluir(null);
    setErro('');
    try {
      await usuariosApi.remover(u.UUID);
      setMsg(`Usuário "${u.email}" excluído.`);
      await carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function exportar() {
    setErro('');
    setMsg('');
    try {
      setExportado(await usuariosApi.exportar(selecionados));
    } catch (e) {
      setErro(e.message);
    }
  }

  function baixarEnv() {
    const blob = new Blob([`${exportado.linha}\n`], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'usuarios.env.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const alternarSelecao = (uuid) => setSelecionados(
    (s) => (s.includes(uuid) ? s.filter((x) => x !== uuid) : [...s, uuid]),
  );

  return (
    <div>
      <h2 className="page-title">Usuários e permissões</h2>

      <p className="rec-hint">
        Cada usuário tem um <b>perfil</b> (só consulta ou pode lançar) e uma lista de{' '}
        <b>módulos</b> — as telas que ele abre. O que não for marcado não aparece no menu
        dele. <b>Gravar exige as duas coisas:</b> o módulo e o perfil "pode lançar", então
        alguém com perfil de lançamento mas só com dashboards não grava nada.
      </p>

      <p className="rec-hint">
        ⚠ No <b>aplicativo instalado</b> isto vale como organização, não como trava: o
        sistema roda na máquina da própria pessoa, que pode editar o arquivo de
        configuração. <b>Na versão web o controle é real</b>, porque o servidor é nosso —
        para dar acesso limitado a alguém, entregue o endereço web.
      </p>

      {msg && (
        <div className="rec-aviso-ok" style={{ marginTop: 12 }}>
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} title="Fechar">×</button>
        </div>
      )}
      {erro && !editando && <div className="error-msg">{erro}</div>}

      <div className="toolbar">
        {escrever && <button className="btn" onClick={abrirNovo}>+ Novo usuário</button>}
        <div className="spacer" />
        <span className="muted">{lista.length} usuário(s) cadastrado(s)</span>
        <button className="btn btn-ghost" onClick={carregar} disabled={loading}>↻ Atualizar</button>
      </div>

      {loading ? <div className="empty">Carregando…</div> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {escrever && <th style={{ width: 32 }}></th>}
                <th>E-mail</th>
                <th>Nome</th>
                <th>Perfil</th>
                <th>Módulos</th>
                <th>Situação</th>
                {escrever && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {lista.map((u) => (
                <tr key={u.UUID} className={u.ativo ? '' : 'readonly'}>
                  {escrever && (
                    <td>
                      <input
                        type="checkbox"
                        checked={selecionados.includes(u.UUID)}
                        onChange={() => alternarSelecao(u.UUID)}
                        title="Marcar para exportar"
                      />
                    </td>
                  )}
                  <td>{u.email}</td>
                  <td>{u.nome || <span className="muted">—</span>}</td>
                  <td>{u.perfil === 'admin' ? 'Pode lançar' : 'Só consulta'}</td>
                  <td>
                    {u.modulos === null
                      ? <span className="muted">todos</span>
                      : `${u.modulos.length} de ${todosIds.length}`}
                  </td>
                  <td>{u.ativo ? 'ativo' : <span className="muted">desativado</span>}</td>
                  {escrever && (
                    <td className="row-actions">
                      <button className="btn btn-sm btn-ghost" onClick={() => abrirEdicao(u)}>
                        Editar
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => setAExcluir(u)}>
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {lista.length === 0 && (
                <tr>
                  <td colSpan={escrever ? 7 : 5}>
                    <div className="empty">
                      Nenhum usuário cadastrado. O administrador do arquivo de
                      configuração (.env) continua entrando normalmente.
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {escrever && lista.length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="card-title">Exportar configuração (.env)</div>
          <p className="rec-hint">
            Gera a linha <code>USUARIOS_JSON=</code> para colar no arquivo de configuração
            de <b>outra máquina</b>. Aquela instalação passa a aceitar <b>só</b> os
            usuários exportados — é o que limita o acesso daquele computador. A senha vai
            <b> embaralhada</b> (hash), então o arquivo pode ser enviado sem revelar a
            senha de ninguém, e o <b>administrador não vai no arquivo</b>.
          </p>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <button className="btn btn-ghost" onClick={exportar}>
              {selecionados.length
                ? `Gerar para ${selecionados.length} selecionado(s)`
                : 'Gerar para todos'}
            </button>
            {selecionados.length > 0 && (
              <button className="btn btn-ghost" onClick={() => setSelecionados([])}>
                Limpar seleção
              </button>
            )}
          </div>
        </div>
      )}

      {exportado && (
        <Modal
          title="Configuração para outra máquina"
          onClose={() => setExportado(null)}
          className="modal-lg"
          footer={(
            <>
              <button className="btn btn-ghost" onClick={() => setExportado(null)}>Fechar</button>
              <button
                className="btn btn-ghost"
                onClick={() => navigator.clipboard?.writeText(exportado.linha)}
              >
                Copiar
              </button>
              <button className="btn" onClick={baixarEnv}>Baixar arquivo</button>
            </>
          )}
        >
          <p className="rec-hint">
            Cole esta linha no arquivo <code>.env</code> da outra máquina. Ela leva{' '}
            {exportado.usuarios.length} usuário(s) e <b>não</b> leva o administrador.
          </p>
          <textarea
            readOnly
            value={exportado.linha}
            rows={6}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12 }}
            onFocus={(e) => e.target.select()}
          />
          <ul style={{ paddingLeft: 20, fontSize: 13 }}>
            {exportado.usuarios.map((u) => (
              <li key={u.email}>
                <b>{u.email}</b> — {u.perfil === 'admin' ? 'pode lançar' : 'só consulta'},{' '}
                {u.modulos.length} módulo(s)
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {modalAberto && escrever && (
        <Modal
          title={editando ? `Editar ${editando.email}` : 'Novo usuário'}
          onClose={fechar}
          className="modal-lg"
          footer={(
            <>
              <button className="btn btn-ghost" onClick={fechar} disabled={salvando}>Cancelar</button>
              <button className="btn" onClick={salvar} disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar'}
              </button>
            </>
          )}
        >
          <div className="form-row">
            <div className="field">
              <label>Nome</label>
              <input
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Maria (financeiro)"
              />
            </div>
            <div className="field">
              <label>E-mail</label>
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="maria@kampeki.com"
              />
            </div>
            <div className="field">
              <label>{editando ? 'Nova senha (em branco mantém a atual)' : 'Senha'}</label>
              <input
                type="password"
                value={form.senha}
                onChange={(e) => setForm({ ...form, senha: e.target.value })}
                placeholder={editando ? '••••••••' : 'mínimo 4 caracteres'}
                autoComplete="new-password"
              />
            </div>
          </div>

          <div className="form-row" style={{ marginTop: 14 }}>
            <div className="field">
              <label>Perfil</label>
              <div className="caixa-tipo-toggle">
                {[
                  { v: 'leitura', rotulo: 'Só consulta' },
                  { v: 'admin', rotulo: 'Pode lançar' },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    className={`caixa-tipo ${form.perfil === o.v ? 'ativo' : ''}`}
                    onClick={() => setForm((f) => ({ ...f, perfil: o.v }))}
                  >
                    {o.rotulo}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Situação</label>
              <label className="muted" style={{ fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.ativo}
                  onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
                  style={{ marginRight: 6 }}
                />
                Ativo (desmarcar impede o login sem apagar o cadastro)
              </label>
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div className="card-title" style={{ marginBottom: 6 }}>
              Módulos liberados ({form.modulos.length} de {todosIds.length})
            </div>
            <div className="toolbar" style={{ marginBottom: 10 }}>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => setForm((f) => ({ ...f, modulos: [...todosIds] }))}
              >
                Marcar todos
              </button>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => setForm((f) => ({ ...f, modulos: [] }))}
              >
                Desmarcar todos
              </button>
            </div>

            {secoes.map((sec) => {
              const ids = sec.modulos.map((m) => m.id);
              const todos = ids.every((id) => marcado(id));
              return (
                <div key={sec.secao} style={{ marginBottom: 12 }}>
                  <label style={{ fontWeight: 700, fontSize: 13, display: 'block', marginBottom: 4 }}>
                    <input
                      type="checkbox"
                      checked={todos}
                      onChange={() => alternarSecao(sec)}
                      style={{ marginRight: 8 }}
                    />
                    {sec.secao}
                  </label>
                  <div style={{ paddingLeft: 26 }}>
                    {sec.modulos.map((m) => (
                      <label
                        key={m.id}
                        style={{
                          display: 'block', fontSize: 13, marginBottom: 3,
                        }}
                        className={marcado(m.id) ? '' : 'muted'}
                      >
                        <input
                          type="checkbox"
                          checked={marcado(m.id)}
                          onChange={() => alternar(m.id)}
                          style={{ marginRight: 8 }}
                        />
                        {m.rotulo}
                        {m.escreve && <span className="muted" style={{ fontSize: 11 }}> · grava</span>}
                        {m.reservado && (
                          <span className="muted" style={{ fontSize: 11 }}> · tela ainda não existe</span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}

            {form.perfil === 'admin' && !escreveAlgo && form.modulos.length > 0 && (
              <p className="rec-hint">
                Este usuário tem o perfil <b>pode lançar</b>, mas nenhum módulo marcado
                grava — então, na prática, ele <b>não altera nada</b>. É o comportamento
                correto: gravar exige o módulo <i>e</i> o perfil.
              </p>
            )}
            {/* O espelho do aviso acima, e o erro MAIS provável dos dois: o
                formulário começa em "Só consulta", então quem marca telas de
                lançamento pensando "ele vai lançar" e não mexe no perfil cria um
                usuário que abre essas telas apenas para olhar. Coerente com a
                regra, mas quase nunca é o que se quis. */}
            {form.perfil === 'leitura' && escreveAlgo && (
              <p className="rec-hint">
                ⚠ Você marcou telas de <b>lançamento</b>, mas o perfil está em{' '}
                <b>Só consulta</b> — então ele vai <b>abrir essas telas sem poder
                gravar nada</b> (sem criar, editar, importar nem excluir). Se a ideia é
                que ele lance, troque o perfil para <b>Pode lançar</b> acima. Se a ideia
                é mesmo só conferir os cadastros, está certo assim.
              </p>
            )}
            {form.modulos.length === 0 && (
              <p className="rec-hint">
                ⚠ Sem nenhum módulo marcado, este usuário consegue entrar mas não vê tela
                nenhuma.
              </p>
            )}
          </div>

          {erro && <div className="error-msg">{erro}</div>}
        </Modal>
      )}

      {aExcluir && (
        <ConfirmDialog
          message={`Excluir o usuário "${aExcluir.email}"? Ele perde o acesso imediatamente. Para suspender sem apagar, desative-o na edição.`}
          onConfirm={excluir}
          onCancel={() => setAExcluir(null)}
        />
      )}
    </div>
  );
}
