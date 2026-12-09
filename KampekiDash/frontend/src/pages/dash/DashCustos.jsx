import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { custosApi, getConfig } from '../../api/resources.js';
import PeriodFilter from '../../components/PeriodFilter.jsx';
import FornecedorFiltro from '../../components/FornecedorFiltro.jsx';
import NotasItemModal from '../../components/NotasItemModal.jsx';
import NotasFiltroModal from '../../components/NotasFiltroModal.jsx';
import { brl, pct, brlCompact } from '../../utils/format.js';
import { exportarRelatorioCustos } from '../../utils/exportPdf.js';
import {
  groupSum, keyToLabel, monthsBetween, previousWindow, filterByPeriod, rowMonthKey, toNum,
} from '../../utils/agg.js';
import {
  opcoesFornecedor, filtrarPorFornecedor, rotuloFornecedor, fornecedorDe,
} from '../../utils/fornecedorFiltro.js';
import { grupoDe, CORES_GRUPO, carregarCategorias } from '../../utils/categorias.js';

// Paleta de gráficos derivada do brand Kampeki.
const COLORS = ['#ff8b7c', '#4f868f', '#bfcb7f', '#d7c4b6', '#e6e6e6', '#9c6b6b', '#7fb8a4'];

// Agrupamento macro das categorias em grupos de gestão (+ "Outros" para o que
// sobrar, ex.: dados antigos de categorias descontinuadas). Usado no gráfico de
// composição por grupo, abaixo do comparativo mês a mês.
//
// v1.9: este arquivo mantinha a SEGUNDA cópia da lista de grupos (a outra estava
// em utils/agg.js) — então uma categoria nova caía em "Outros" aqui mesmo que o
// resto do app a conhecesse. Agora o grupo é atributo da categoria, lido do
// catálogo, e as cores moram num lugar só.
const OUTROS_COLOR = CORES_GRUPO.Outros;

export default function DashCustos() {
  const [custos, setCustos] = useState([]);
  const [period, setPeriod] = useState({ de: '', ate: '' });
  const [topN, setTopN] = useState(10);
  const [threshold, setThreshold] = useState(20);
  const [loading, setLoading] = useState(true);

  // Drill-down por clique nos gráficos (compõe com o filtro de período).
  const [selCategoria, setSelCategoria] = useState('');
  const [selSubcategoria, setSelSubcategoria] = useState('');
  // Filtro de fornecedor (multi). Filtra a BASE do dashboard, como o multi-tag do
  // Dash Folha — todas as visões, KPIs e o PDF refletem só os escolhidos.
  const [fFornecedores, setFFornecedores] = useState([]);
  // Mês selecionado no "Comparativo mês a mês" (dropdown / clique na barra).
  const [selMes, setSelMes] = useState('');
  const [exportando, setExportando] = useState(false);
  // Item cujas notas estão sendo visualizadas (modal).
  const [notaItem, setNotaItem] = useState('');
  // Notas de TODOS os itens do recorte (modal do card "Top N itens").
  const [verNotasFiltro, setVerNotasFiltro] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // Catálogo junto: `grupoDe` alimenta a composição por grupo e é
        // síncrono — sem isto o gráfico renderizaria uma vez com os grupos da
        // semente, jogando categoria nova em "Outros".
        const [c, cfg] = await Promise.all([
          custosApi.listar(), getConfig().catch(() => ({})), carregarCategorias(),
        ]);
        setCustos(c);
        if (cfg.growthAlertThreshold) setThreshold(cfg.growthAlertThreshold);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const val = (r) => toNum(r.VALOR_TOTAL);

  function toggleCategoria(cat) {
    if (!cat) return;
    setSelCategoria((prev) => (prev === cat ? '' : cat));
    setSelSubcategoria(''); // troca de categoria zera a subcategoria
  }
  function toggleSubcategoria(sub) {
    if (!sub) return;
    setSelSubcategoria((prev) => (prev === sub ? '' : sub));
  }
  function toggleMes(key) {
    if (!key) return;
    setSelMes((prev) => (prev === key ? '' : key));
  }
  // Handler de clique nos retângulos das barras (o Recharts entrega o dado da
  // própria barra clicada). Usado nas <Bar> em vez de no <BarChart>, para que o
  // alvo venha do hit-test do navegador e não de coordenada calculada.
  const cliqueNaBarraDoMes = (d) => toggleMes(d?.key ?? d?.payload?.key);
  function addFornecedor(f) {
    if (f) setFFornecedores((prev) => (prev.includes(f) ? prev : [...prev, f]));
  }
  function removeFornecedor(f) {
    setFFornecedores((prev) => prev.filter((x) => x !== f));
  }
  function limparDrill() {
    setSelCategoria('');
    setSelSubcategoria('');
    setSelMes('');
    setFFornecedores([]);
  }

  // Limites efetivos do período (default = todo o histórico).
  const todasChaves = useMemo(
    () => [...new Set(custos.map(rowMonthKey).filter(Boolean))].sort(),
    [custos],
  );
  const deKey = period.de || todasChaves[0] || '';
  const ateKey = period.ate || todasChaves[todasChaves.length - 1] || '';

  // Recorte de período, ANTES do filtro de fornecedor — é sobre ele que a lista
  // de opções do filtro é montada (ver `opcoesForn` abaixo).
  const noPeriodoBruto = useMemo(
    () => filterByPeriod(custos, deKey, ateKey),
    [custos, deKey, ateKey],
  );
  // Fornecedor filtra a base inteira: todas as visões (pizza de categoria
  // inclusive), KPIs e PDF passam a refletir só os escolhidos.
  const noPeriodo = useMemo(
    () => filtrarPorFornecedor(noPeriodoBruto, fFornecedores),
    [noPeriodoBruto, fFornecedores],
  );

  // Se o mês selecionado sair do período (ao mudar o filtro de período), limpa.
  useEffect(() => {
    if (selMes && deKey && ateKey && (selMes < deKey || selMes > ateKey)) setSelMes('');
  }, [selMes, deKey, ateKey]);

  // Comparativo mês a mês: respeita categoria/subcategoria, mas NÃO o mês
  // selecionado — mostra todos os meses para permitir trocar de mês.
  const baseDrill = useMemo(() => {
    let r = noPeriodo;
    if (selCategoria) r = r.filter((x) => x.CATEGORIA === selCategoria);
    if (selSubcategoria) r = r.filter((x) => x.SUB_CATEGORIA === selSubcategoria);
    return r;
  }, [noPeriodo, selCategoria, selSubcategoria]);

  const porMes = useMemo(() => {
    const sums = groupSum(baseDrill, rowMonthKey, val);
    const map = Object.fromEntries(sums.map((s) => [s.key, s.total]));
    return monthsBetween(deKey, ateKey).map((k) => ({ key: k, mes: keyToLabel(k), total: map[k] || 0 }));
  }, [baseDrill, deKey, ateKey]);

  // Composição por grupo (CMV / Despesas / Folha / Outros) — empilhado por mês.
  // Mostra TODOS os meses do período (respeitando o drill de categoria/subcat),
  // funcionando como o "Comparativo mês a mês": o mês selecionado fica destacado
  // e clicar num mês filtra todo o dashboard.
  const porGrupoMes = useMemo(() => {
    const linhas = monthsBetween(deKey, ateKey).map((k) => ({
      key: k, mes: keyToLabel(k), CMV: 0, Despesas: 0, Folha: 0, Outros: 0,
    }));
    const idx = Object.fromEntries(linhas.map((l, i) => [l.key, i]));
    for (const r of baseDrill) {
      const k = rowMonthKey(r);
      if (!(k in idx)) continue;
      linhas[idx[k]][grupoDe(r.CATEGORIA)] += val(r);
    }
    return linhas;
  }, [baseDrill, deKey, ateKey]);

  // Base do resumo lateral: respeita período + drill + o mês selecionado (como os
  // KPIs) — quando um mês está ativo, o resumo mostra os números só daquele mês.
  const baseGrupo = useMemo(
    () => (selMes ? baseDrill.filter((r) => rowMonthKey(r) === selMes) : baseDrill),
    [baseDrill, selMes],
  );

  // Resumo lateral: total de cada grupo + total geral.
  const resumoGrupos = useMemo(() => {
    const acc = { CMV: 0, Despesas: 0, Folha: 0, Outros: 0 };
    for (const r of baseGrupo) acc[grupoDe(r.CATEGORIA)] += val(r);
    acc.total = acc.CMV + acc.Despesas + acc.Folha + acc.Outros;
    return acc;
  }, [baseGrupo]);

  // Quais categorias compõem o "Outros" (para o usuário validar na tela): custos
  // sem categoria (itens "a classificar") e categorias fora dos 3 grupos.
  const outrosCategorias = useMemo(() => {
    const set = new Set();
    for (const r of baseGrupo) {
      if (grupoDe(r.CATEGORIA) === 'Outros') {
        set.add(String(r.CATEGORIA || '').trim() || '(sem categoria)');
      }
    }
    return [...set].sort();
  }, [baseGrupo]);

  // "Outros" no gráfico (qualquer mês) e no resumo (recorte ativo).
  const temOutrosChart = porGrupoMes.some((m) => m.Outros > 0.005);
  const temOutros = resumoGrupos.Outros > 0.005;

  // Filtro global de mês: ao escolher um mês no comparativo, TODO o restante do
  // dashboard (pizza, subcategorias, total, top itens) passa a refletir só ele.
  const noMes = useMemo(
    () => (selMes ? noPeriodo.filter((r) => rowMonthKey(r) === selMes) : noPeriodo),
    [noPeriodo, selMes],
  );

  // Pizza por categoria: sobre o recorte de mês (ou período), permitindo trocar
  // de categoria a qualquer momento.
  const porCategoria = useMemo(() => groupSum(noMes, (r) => r.CATEGORIA, val), [noMes]);
  // Base após drill-down de categoria (alimenta subcategorias) e base final após
  // subcategoria (alimenta total e itens).
  const baseCat = useMemo(
    () => (selCategoria ? noMes.filter((r) => r.CATEGORIA === selCategoria) : noMes),
    [noMes, selCategoria],
  );
  const porSubcategoria = useMemo(() => groupSum(baseCat, (r) => r.SUB_CATEGORIA, val), [baseCat]);
  const filtrado = useMemo(
    () => (selSubcategoria ? baseCat.filter((r) => r.SUB_CATEGORIA === selSubcategoria) : baseCat),
    [baseCat, selSubcategoria],
  );

  // Cascata do filtro de fornecedor: as opções saem do MESMO recorte (mês →
  // categoria → subcategoria), mas SEM o filtro de fornecedor aplicado — senão
  // escolher um fornecedor esvaziaria a própria lista e travaria a troca.
  const baseOpcoesForn = useMemo(() => {
    let r = selMes ? noPeriodoBruto.filter((x) => rowMonthKey(x) === selMes) : noPeriodoBruto;
    if (selCategoria) r = r.filter((x) => x.CATEGORIA === selCategoria);
    if (selSubcategoria) r = r.filter((x) => x.SUB_CATEGORIA === selSubcategoria);
    return r;
  }, [noPeriodoBruto, selMes, selCategoria, selSubcategoria]);

  const opcoesForn = useMemo(
    () => opcoesFornecedor(baseOpcoesForn, fFornecedores),
    [baseOpcoesForn, fFornecedores],
  );

  // Se um fornecedor escolhido sair do recorte (troca de período/mês/categoria),
  // ele deixaria o dashboard vazio sem explicação. Auto-limpa, como o mês já fazia.
  useEffect(() => {
    if (!fFornecedores.length) return;
    const presentes = new Set(baseOpcoesForn.map(fornecedorDe));
    const validos = fFornecedores.filter((f) => presentes.has(f));
    if (validos.length !== fFornecedores.length) setFFornecedores(validos);
  }, [baseOpcoesForn, fFornecedores]);

  const totalGeral = filtrado.reduce((s, r) => s + val(r), 0);
  // Base da categoria (antes do filtro de subcategoria) — referência do % das subs.
  const totalBaseCat = baseCat.reduce((s, r) => s + val(r), 0);

  // Janela efetiva da variação "vs anterior": com mês selecionado, compara com o
  // mês anterior; senão, com o período anterior de mesmo tamanho.
  const effDe = selMes || deKey;
  const effAte = selMes || ateKey;

  // Rótulos do recorte ativo — usados no PDF do dashboard e na dialog de notas.
  const periodoLabelAtual = useMemo(() => (selMes
    ? keyToLabel(selMes)
    : (deKey ? `${keyToLabel(deKey)} – ${keyToLabel(ateKey)}` : 'Todo o período')),
  [selMes, deKey, ateKey]);
  const drillLabel = useMemo(() => {
    const parts = [];
    if (selMes) parts.push(`Mês: ${keyToLabel(selMes)}`);
    if (selCategoria) parts.push(`Categoria: ${selCategoria}`);
    if (selSubcategoria) parts.push(`Subcategoria: ${selSubcategoria}`);
    const forn = rotuloFornecedor(fFornecedores);
    if (forn) parts.push(forn);
    return parts.join(' · ') || null;
  }, [selMes, selCategoria, selSubcategoria, fFornecedores]);

  // Rótulo da janela "período anterior" (reusado na UI dos KPIs e no PDF).
  const periodoAnteriorLabel = useMemo(() => {
    const p = previousWindow(effDe, effAte);
    if (!p.de) return null;
    return p.de === p.ate ? keyToLabel(p.de) : `${keyToLabel(p.de)} – ${keyToLabel(p.ate)}`;
  }, [effDe, effAte]);

  // Subcategoria a subcategoria com variação vs janela anterior — MESMA mecânica
  // da tabela de itens (inclusive o alerta de crescimento do campo "Alerta
  // crescimento (%)"). A base é a da categoria (antes do filtro de subcategoria),
  // igual ao `porSubcategoria`, e a janela anterior repete o recorte de categoria
  // e de fornecedor — comparar "um fornecedor agora" com "todos antes" mentiria.
  const tabelaSubcategorias = useMemo(() => {
    const drill = (r) => (!selCategoria || r.CATEGORIA === selCategoria);
    const prev = previousWindow(effDe, effAte);
    const anterior = groupSum(
      filtrarPorFornecedor(filterByPeriod(custos, prev.de, prev.ate), fFornecedores).filter(drill),
      (r) => r.SUB_CATEGORIA,
      val,
    );
    const prevMap = Object.fromEntries(anterior.map((a) => [a.key, a.total]));
    return porSubcategoria.map((s) => {
      const ant = prevMap[s.key] || 0;
      const variacao = ant > 0 ? ((s.total - ant) / ant) * 100 : (s.total > 0 ? null : 0);
      return { ...s, anterior: ant, variacao };
    });
  }, [porSubcategoria, custos, effDe, effAte, selCategoria, fFornecedores]);

  // Item a item com % do total e variação vs janela anterior (respeita o mesmo
  // drill-down de categoria/subcategoria).
  const tabelaItens = useMemo(() => {
    // O mesmo recorte precisa valer na janela anterior — incluindo o fornecedor,
    // senão compararia "um fornecedor agora" com "todos antes".
    const drill = (r) => (!selCategoria || r.CATEGORIA === selCategoria)
      && (!selSubcategoria || r.SUB_CATEGORIA === selSubcategoria);
    const atual = groupSum(filtrado, (r) => r.ITEM, val);
    const prev = previousWindow(effDe, effAte);
    const anterior = groupSum(
      filtrarPorFornecedor(filterByPeriod(custos, prev.de, prev.ate), fFornecedores).filter(drill),
      (r) => r.ITEM,
      val,
    );
    const prevMap = Object.fromEntries(anterior.map((a) => [a.key, a.total]));
    return atual.map((a) => {
      const ant = prevMap[a.key] || 0;
      const variacao = ant > 0 ? ((a.total - ant) / ant) * 100 : (a.total > 0 ? null : 0);
      return {
        item: a.key,
        total: a.total,
        share: totalGeral > 0 ? (a.total / totalGeral) * 100 : 0,
        anterior: ant,
        variacao,
      };
    });
  }, [filtrado, custos, effDe, effAte, totalGeral, selCategoria, selSubcategoria, fFornecedores]);

  const topItens = tabelaItens.slice(0, Number(topN) || 10);

  function exportarPdf() {
    setExportando(true);
    try {
      const periodoLabel = periodoLabelAtual;

      // Exportação adaptável aos filtros/drill: mostra no PDF exatamente o recorte
      // ativo. Mês selecionado → só aquele mês nos gráficos mensais; categoria
      // drillada → só ela na composição por categoria. (As tabelas de subcategoria
      // e itens e os KPIs já vêm da base drillada `filtrado`/`baseCat`.)
      const porMesExport = selMes ? porMes.filter((m) => m.key === selMes) : porMes;
      const porCategoriaExport = selCategoria
        ? porCategoria.filter((c) => c.key === selCategoria)
        : porCategoria;
      const porGrupo = [
        { key: 'CMV', total: resumoGrupos.CMV, color: [255, 139, 124] },
        { key: 'Despesas', total: resumoGrupos.Despesas, color: [79, 134, 143] },
        { key: 'Folha', total: resumoGrupos.Folha, color: [191, 203, 127] },
        { key: 'Outros', total: resumoGrupos.Outros, color: [215, 196, 182] },
      ];

      // Quebra por mês (só quando o período tem 2+ meses e nenhum mês está
      // selecionado): o relatório passa a mostrar Composição por grupo e Custos
      // por categoria separados mês a mês, em vez de um único total do período.
      const monthsList = monthsBetween(deKey, ateKey);
      const multiMes = !selMes && monthsList.length > 1;

      // Composição por grupo por mês — `porGrupoMes` já é [{mes, CMV, Despesas,
      // Folha, Outros}] por mês e respeita o drill de categoria/subcategoria.
      const porGrupoMesExport = multiMes ? porGrupoMes : null;

      // Custos por categoria por mês — matriz mês × categoria (mesma base da
      // pizza; respeita o drill de categoria). Categorias limitadas às maiores
      // (as demais viram "Outros") para caber na largura do relatório.
      let porCategoriaMes = null;
      if (multiMes) {
        const baseCatExport = selCategoria
          ? noPeriodo.filter((r) => r.CATEGORIA === selCategoria)
          : noPeriodo;
        const totais = groupSum(baseCatExport, (r) => r.CATEGORIA, val); // desc, ignora vazias
        const CAP = 7;
        const keep = totais.slice(0, CAP).map((t) => t.key);
        const keepSet = new Set(keep);
        const foldRest = totais.length > CAP;
        const rows = monthsList.map((k) => {
          const cats = {};
          keep.forEach((c) => { cats[c] = 0; });
          if (foldRest) cats.Outros = 0;
          let total = 0;
          for (const r of baseCatExport) {
            if (rowMonthKey(r) !== k) continue;
            const c = r.CATEGORIA;
            if (!c) continue; // sem categoria fica fora da pizza (mantém a semântica)
            const v = val(r);
            total += v;
            if (keepSet.has(c)) cats[c] += v;
            else if (foldRest) cats.Outros += v;
          }
          return { key: k, mes: keyToLabel(k), cats, total };
        });
        porCategoriaMes = { categorias: foldRest ? [...keep, 'Outros'] : keep, rows };
      }

      exportarRelatorioCustos({
        periodoLabel,
        drillLabel,
        subLabel: selCategoria || null,
        totalGeral,
        nLanc: filtrado.length,
        porMes: porMesExport,
        porGrupo,
        porGrupoMes: porGrupoMesExport,
        porCategoria: porCategoriaExport,
        porCategoriaMes,
        porSubcategoria,
        topItens,
        topN: Number(topN) || 10,
        periodoAnteriorLabel,
      });
    } finally {
      setExportando(false);
    }
  }

  if (loading) return <div><h1 className="page-title">Dash Custos</h1><div className="empty">Carregando...</div></div>;

  return (
    <div>
      <div className="row-actions" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <h1 className="page-title" style={{ margin: 0 }}>Dash Custos</h1>
        <button className="btn btn-ghost" onClick={exportarPdf} disabled={exportando}>
          {exportando ? 'Gerando PDF...' : '⬇ Exportar PDF'}
        </button>
      </div>

      <PeriodFilter de={period.de} ate={period.ate} onChange={setPeriod}>
        <FornecedorFiltro
          valores={fFornecedores}
          onAdd={addFornecedor}
          onRemove={removeFornecedor}
          opcoes={opcoesForn}
        />
        <div className="field" style={{ maxWidth: 120 }}>
          <label>Top N itens</label>
          <input type="number" min="1" value={topN} onChange={(e) => setTopN(e.target.value)} />
        </div>
        <div className="field" style={{ maxWidth: 150 }}>
          <label>Alerta crescimento (%)</label>
          <input type="number" min="0" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
        </div>
      </PeriodFilter>

      {(selCategoria || selSubcategoria || selMes || fFornecedores.length > 0) && (
        <div className="row-actions" style={{ marginBottom: 14, gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="muted">Drill-down ativo:</span>
          {selMes && (
            <button className="btn btn-sm btn-ghost" onClick={() => setSelMes('')}>
              Mês: {keyToLabel(selMes)} ✕
            </button>
          )}
          {selCategoria && (
            <button className="btn btn-sm btn-ghost" onClick={() => toggleCategoria(selCategoria)}>
              Categoria: {selCategoria} ✕
            </button>
          )}
          {selSubcategoria && (
            <button className="btn btn-sm btn-ghost" onClick={() => toggleSubcategoria(selSubcategoria)}>
              Subcategoria: {selSubcategoria} ✕
            </button>
          )}
          {fFornecedores.map((f) => (
            <button key={f} className="btn btn-sm btn-ghost" onClick={() => removeFornecedor(f)}>
              Fornecedor: {f} ✕
            </button>
          ))}
          <button className="btn btn-sm" onClick={limparDrill}>Limpar drill-down</button>
        </div>
      )}

      <div className="grid grid-3" style={{ marginBottom: 18 }}>
        <div className="kpi">
          <div className="kpi-label">{selMes ? 'Total no mês' : 'Total no período'}</div>
          <div className="kpi-value">{brl(totalGeral)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Lançamentos</div>
          <div className="kpi-value">{filtrado.length}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">{selMes ? 'Mês' : 'Período'}</div>
          <div className="kpi-value" style={{ fontSize: 18 }}>
            {selMes
              ? keyToLabel(selMes)
              : (deKey ? `${keyToLabel(deKey)} – ${keyToLabel(ateKey)}` : '—')}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            Comparativo mês a mês
            <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}> (clique no mês — em qualquer ponto da coluna — para filtrar todo o dashboard)</span>
          </h3>
          <div className="field" style={{ maxWidth: 200, margin: 0 }}>
            <select value={selMes} onChange={(e) => setSelMes(e.target.value)}>
              <option value="">Filtrar por mês...</option>
              {porMes.map((m) => <option key={m.key} value={m.key}>{m.mes}</option>)}
            </select>
          </div>
        </div>
        <div>
        {/* O clique fica na <Bar> (cada retângulo), não no <BarChart>: o handler
            do gráfico deriva o mês da COORDENADA do mouse, o que erra o alvo
            quando a página está sob zoom. No elemento, o hit-test é do
            navegador — imune ao zoom. Mesmo padrão do DashFolha. */}
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={porMes} style={{ cursor: 'pointer' }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2c4a43" />
            <XAxis dataKey="mes" stroke="#93a39b" fontSize={12} />
            <YAxis stroke="#93a39b" fontSize={12} tickFormatter={brlCompact} />
            <Tooltip
              formatter={(v) => brl(v)}
              contentStyle={{ background: '#16302b', border: '1px solid #2c4a43', borderRadius: 6 }}
              itemStyle={{ color: '#f1f3f5' }}
              labelStyle={{ color: '#f1f3f5' }}
              cursor={{ fill: 'rgba(255,255,255,0.08)' }}
            />
            <Bar
              dataKey="total"
              radius={[4, 4, 0, 0]}
              onClick={(d) => toggleMes(d?.key ?? d?.payload?.key)}
              style={{ cursor: 'pointer', outline: 'none' }}
            >
              {porMes.map((m) => (
                <Cell
                  key={m.key}
                  fill="#ff8b7c"
                  fillOpacity={!selMes || selMes === m.key ? 1 : 0.3}
                  stroke={selMes === m.key ? '#fff' : undefined}
                  strokeWidth={selMes === m.key ? 2 : undefined}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">
          Composição por grupo
          <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}> — CMV · Despesas (Adm. + Distrib. Lucro) · Folha (POA + Canoas + Tele) · clique no mês para filtrar</span>
        </h3>
        <div className="grupo-wrap">
          <div className="grupo-chart">
            <ResponsiveContainer width="100%" height={280}>
              {/* Idem: clique por barra (ver comentário no gráfico acima). Num
                  empilhado, as barras cobrem a coluna inteira até o total, então
                  clicar em qualquer faixa do mês funciona. */}
              <BarChart data={porGrupoMes} style={{ cursor: 'pointer' }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c4a43" />
                <XAxis dataKey="mes" stroke="#93a39b" fontSize={12} />
                <YAxis stroke="#93a39b" fontSize={12} tickFormatter={brlCompact} />
                <Tooltip
                  formatter={(v, name) => [brl(v), name]}
                  contentStyle={{ background: '#16302b', border: '1px solid #2c4a43', borderRadius: 6 }}
                  itemStyle={{ color: '#f1f3f5' }}
                  labelStyle={{ color: '#f1f3f5' }}
                  cursor={{ fill: 'rgba(255,255,255,0.08)' }}
                />
                <Legend />
                <Bar dataKey="CMV" stackId="g" fill={CORES_GRUPO.CMV} onClick={cliqueNaBarraDoMes}>
                  {porGrupoMes.map((m) => <Cell key={m.key} fillOpacity={!selMes || selMes === m.key ? 1 : 0.3} />)}
                </Bar>
                <Bar dataKey="Despesas" stackId="g" fill={CORES_GRUPO.Despesas} onClick={cliqueNaBarraDoMes}>
                  {porGrupoMes.map((m) => <Cell key={m.key} fillOpacity={!selMes || selMes === m.key ? 1 : 0.3} />)}
                </Bar>
                <Bar dataKey="Folha" stackId="g" fill={CORES_GRUPO.Folha} radius={temOutrosChart ? undefined : [4, 4, 0, 0]} onClick={cliqueNaBarraDoMes}>
                  {porGrupoMes.map((m) => <Cell key={m.key} fillOpacity={!selMes || selMes === m.key ? 1 : 0.3} />)}
                </Bar>
                {temOutrosChart && (
                  <Bar dataKey="Outros" stackId="g" fill={OUTROS_COLOR} radius={[4, 4, 0, 0]} onClick={cliqueNaBarraDoMes}>
                    {porGrupoMes.map((m) => <Cell key={m.key} fillOpacity={!selMes || selMes === m.key ? 1 : 0.3} />)}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grupo-resumo">
            <div className="grupo-resumo-head">{selMes ? `No mês ${keyToLabel(selMes)}` : 'No período'}</div>
            <div className="grupo-resumo-row">
              <span><i className="grupo-dot" style={{ background: CORES_GRUPO.CMV }} />CMV</span>
              <span>{brl(resumoGrupos.CMV)}</span>
            </div>
            <div className="grupo-resumo-row">
              <span><i className="grupo-dot" style={{ background: CORES_GRUPO.Despesas }} />Despesas</span>
              <span>{brl(resumoGrupos.Despesas)}</span>
            </div>
            <div className="grupo-resumo-row">
              <span><i className="grupo-dot" style={{ background: CORES_GRUPO.Folha }} />Folha</span>
              <span>{brl(resumoGrupos.Folha)}</span>
            </div>
            {temOutros && (
              <>
                <div className="grupo-resumo-row">
                  <span><i className="grupo-dot" style={{ background: OUTROS_COLOR }} />Outros</span>
                  <span>{brl(resumoGrupos.Outros)}</span>
                </div>
                {outrosCategorias.length > 0 && (
                  <div className="grupo-resumo-nota">
                    Inclui: {outrosCategorias.join(', ')}
                  </div>
                )}
              </>
            )}
            <div className="grupo-resumo-row total">
              <span>Total</span>
              <span>{brl(resumoGrupos.total)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3 className="card-title">Total por categoria <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>(clique para filtrar)</span></h3>
          <div>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={porCategoria}
                dataKey="total"
                nameKey="key"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={false}
                onClick={(d) => toggleCategoria(d?.key ?? d?.payload?.key)}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {porCategoria.map((entry, i) => (
                  <Cell
                    key={entry.key}
                    fill={COLORS[i % COLORS.length]}
                    fillOpacity={!selCategoria || selCategoria === entry.key ? 1 : 0.28}
                    stroke={selCategoria === entry.key ? '#fff' : undefined}
                    strokeWidth={selCategoria === entry.key ? 2 : undefined}
                  />
                ))}
              </Pie>
              <Legend
                onClick={(e) => toggleCategoria(e?.value)}
                wrapperStyle={{ cursor: 'pointer' }}
              />
              <Tooltip
                formatter={(v) => brl(v)}
                contentStyle={{ background: '#16302b', border: '1px solid #2c4a43', borderRadius: 6 }}
                itemStyle={{ color: '#f1f3f5' }}
                labelStyle={{ color: '#f1f3f5' }}
              />
            </PieChart>
          </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">
            Total por subcategoria — variação vs. período anterior
            {selCategoria && <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}> — {selCategoria}</span>}
            <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}> (clique para filtrar)</span>
          </h3>
          <div className="table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Subcategoria</th>
                  <th className="num">Total</th>
                  <th className="num">%</th>
                  <th className="num">Período anterior</th>
                  <th className="num">Variação</th>
                </tr>
              </thead>
              <tbody>
                {tabelaSubcategorias.map((s) => {
                  const alerta = s.variacao !== null && s.variacao >= Number(threshold);
                  const cls = selSubcategoria === s.key ? 'selected-row' : (alerta ? 'alert-row' : '');
                  return (
                    <tr
                      key={s.key}
                      className={cls}
                      style={{ cursor: 'pointer' }}
                      onClick={() => toggleSubcategoria(s.key)}
                    >
                      <td>{s.key}{alerta && <span title="Crescimento acima do limite"> ⚠️</span>}</td>
                      <td className="num">{brl(s.total)}</td>
                      <td className="num">{pct(totalBaseCat > 0 ? (s.total / totalBaseCat) * 100 : 0)}</td>
                      <td className="num">{brl(s.anterior)}</td>
                      <td className="num">
                        {s.variacao === null
                          ? <span className="up">novo</span>
                          : <span className={s.variacao >= 0 ? 'up' : 'down'}>{s.variacao >= 0 ? '+' : ''}{pct(s.variacao)}</span>}
                      </td>
                    </tr>
                  );
                })}
                {tabelaSubcategorias.length === 0 && <tr><td colSpan={5} className="empty">Sem dados.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            Top {topN} itens por valor — variação vs. período anterior
          </h3>
          {/* Mesma análise do "📄 ver" da linha, porém de TODOS os itens do recorte. */}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setVerNotasFiltro(true)}
            disabled={!filtrado.length}
            title="Ver as notas de todos os itens do recorte atual"
          >
            📄 ver notas de todos os itens
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">Valor</th>
                <th className="num">% do total</th>
                <th className="num">Período anterior</th>
                <th className="num">Variação</th>
                <th className="num">Notas</th>
              </tr>
            </thead>
            <tbody>
              {topItens.map((r) => {
                const alerta = r.variacao !== null && r.variacao >= Number(threshold);
                return (
                  <tr key={r.item} className={alerta ? 'alert-row' : ''}>
                    <td>{r.item}{alerta && <span title="Crescimento acima do limite"> ⚠️</span>}</td>
                    <td className="num">{brl(r.total)}</td>
                    <td className="num">{pct(r.share)}</td>
                    <td className="num">{brl(r.anterior)}</td>
                    <td className="num">
                      {r.variacao === null
                        ? <span className="up">novo</span>
                        : <span className={r.variacao >= 0 ? 'up' : 'down'}>{r.variacao >= 0 ? '+' : ''}{pct(r.variacao)}</span>}
                    </td>
                    <td className="num">
                      <button className="btn btn-sm btn-ghost" onClick={() => setNotaItem(r.item)}>📄 ver</button>
                    </td>
                  </tr>
                );
              })}
              {topItens.length === 0 && <tr><td colSpan={6} className="empty">Sem dados no período.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Base já recortada (período + mês + drill) — as dialogs refletem a tela. */}
      {notaItem && (
        <NotasItemModal
          item={notaItem}
          custos={filtrado}
          periodoLabel={periodoLabelAtual}
          filtrosLabel={drillLabel}
          onClose={() => setNotaItem('')}
        />
      )}
      {verNotasFiltro && (
        <NotasFiltroModal
          custos={filtrado}
          periodoLabel={periodoLabelAtual}
          filtrosLabel={drillLabel}
          onClose={() => setVerNotasFiltro(false)}
        />
      )}
    </div>
  );
}
