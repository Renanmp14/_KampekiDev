// Mapa ROTA ↔ MÓDULO e as seções do menu (v1.9 Fase 3).
//
// Fica num arquivo só porque três lugares precisam da mesma informação e
// divergir entre eles é o tipo de bug que não aparece em teste nenhum:
//   • Layout.jsx  — monta o menu, escondendo seção e item sem módulo;
//   • App.jsx     — declara o módulo de cada rota e resolve a rota inicial;
//   • ProtectedRoute.jsx — barra a URL digitada à mão.
//
// Os ids têm de casar com `backend/src/utils/modulos.js`, que é a fonte da
// verdade da permissão — este arquivo é só a amarração com as telas. O backend
// serve o catálogo em GET /api/usuarios/modulos, e é de lá que a TELA DE
// USUÁRIOS monta a árvore; assim o cadastro nunca oferece um módulo que o
// servidor não conhece, mesmo que este mapa fique para trás.
import { temModulo } from '../api/client.js';

export const SECOES = [
  {
    titulo: 'Dashboards',
    icone: '📊',
    itens: [
      { to: '/dash/custos', label: 'Dash Custos', modulo: 'dash.custos' },
      { to: '/dash/folha', label: 'Dash Folha', modulo: 'dash.folha' },
      { to: '/dash/periodo', label: 'Análise por Período', modulo: 'dash.periodo' },
      { to: '/dash/avancado', label: 'Visões avançadas', modulo: 'dash.avancado' },
    ],
  },
  {
    titulo: 'Lançamentos',
    icone: '✏️',
    itens: [
      { to: '/custos', label: 'Custos', modulo: 'lanc.custos' },
      { to: '/folha', label: 'Folha', modulo: 'lanc.folha' },
      { to: '/fornecedor', label: 'Fornecedor', modulo: 'lanc.fornecedor' },
      { to: '/tag', label: 'Tag', modulo: 'lanc.tag' },
      { to: '/itens', label: 'Itens', modulo: 'lanc.itens' },
      { to: '/categorias', label: 'Categorias', modulo: 'lanc.categorias' },
    ],
  },
  // Recorrentes e Caixa têm tela e regra próprias, por isso seção própria em vez
  // de mais um item em "Lançamentos" (precedente da 1.7.0/1.8.0).
  {
    titulo: 'Recorrentes',
    icone: '🗓',
    itens: [{ to: '/recorrentes', label: 'Recorrentes', modulo: 'recorrentes' }],
  },
  {
    titulo: 'Caixa',
    icone: '💵',
    itens: [{ to: '/caixa', label: 'Caixa', modulo: 'caixa' }],
  },
  {
    titulo: 'Notas',
    icone: '✅',
    itens: [{ to: '/notas', label: 'Validação de notas', modulo: 'notas.validacao' }],
  },
  {
    titulo: 'Backup',
    icone: '💾',
    itens: [{ to: '/saida', label: 'Saída (Backup mensal)', modulo: 'backup' }],
  },
  {
    titulo: 'Sistema',
    icone: '⚙️',
    itens: [
      { to: '/configuracoes', label: 'Configurações', modulo: 'sistema.config' },
      { to: '/usuarios', label: 'Usuários', modulo: 'sistema.usuarios' },
    ],
  },
];

/** Todos os itens, achatados — para resolver rota inicial e permissão por rota. */
export const ITENS = SECOES.flatMap((s) => s.itens);

const moduloPorRota = new Map(ITENS.map((i) => [i.to, i.modulo]));

/** Módulo exigido por uma rota, ou null quando a rota é livre. */
export function moduloDaRota(rota) {
  return moduloPorRota.get(rota) || null;
}

/** Seções visíveis para a sessão atual. Seção que fica sem item NÃO aparece. */
export function secoesVisiveis() {
  return SECOES
    .map((s) => ({ ...s, itens: s.itens.filter((i) => temModulo(i.modulo)) }))
    .filter((s) => s.itens.length > 0);
}

/**
 * Primeira rota que a sessão pode abrir.
 *
 * A rota "/" era fixa em `/dash/custos` até a 1.8.3. Com permissão por módulo
 * isso jogaria um usuário SEM dashboard direto numa tela proibida — ele cairia no
 * redirecionamento e, no pior caso, num vai-e-volta. Agora a entrada é a primeira
 * tela que ele realmente tem, na ordem do menu.
 *
 * Sem módulo nenhum devolve null, e o App mostra uma explicação em vez de
 * redirecionar para sempre.
 */
export function rotaInicial() {
  const primeiro = ITENS.find((i) => temModulo(i.modulo));
  return primeiro ? primeiro.to : null;
}
