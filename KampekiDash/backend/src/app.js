import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';

import { authRequired, exigePermissao } from './middleware/auth.js';
import { initSheets, getCellUsage, limparJanela } from './services/sheets.js';
import { carregar as carregarSubcategorias } from './services/subcategoria.js';
import { carregar as carregarCategorias } from './services/categoria.js';

import authRoutes from './routes/auth.js';
import fornecedorRoutes from './routes/fornecedor.js';
import tagRoutes from './routes/tag.js';
import itensRoutes from './routes/itens.js';
import custosRoutes from './routes/custos.js';
import folhaRoutes from './routes/folha.js';
import caixaRoutes from './routes/caixa.js';
import recorrentesRoutes from './routes/recorrentes.js';
import categoriaRoutes from './routes/categoria.js';
import usuariosRoutes from './routes/usuarios.js';
import notasRoutes from './routes/notas.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Versão exibida no app. Ordem de resolução:
//   1. APP_VERSION — injetada pelo Electron (desktop/main.js) e também
//      aceita como override manual em qualquer ambiente;
//   2. desktop/package.json — a fonte única da versão do app, para que o
//      deploy web (standalone, sem Electron) mostre a MESMA versão do desktop;
//   3. backend/package.json — fallback se o backend for servido sem o resto
//      do repositório ao lado.
function lerVersaoDe(...partes) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, ...partes), 'utf8'));
    return pkg.version || null;
  } catch {
    return null;
  }
}
function resolveVersion() {
  return process.env.APP_VERSION
    || lerVersaoDe('..', '..', 'desktop', 'package.json')
    || lerVersaoDe('..', 'package.json')
    || 'dev';
}
const APP_VERSION = resolveVersion();

const app = express();

// Atrás de um proxy reverso (Caddy, no deploy web), o IP do cliente chega em
// X-Forwarded-For — sem isto, `req.ip` seria sempre 127.0.0.1 e o limite de
// tentativas de login contaria todos os visitantes num único balde.
// Ligado por configuração (TRUST_PROXY=1 na VM) e desligado por padrão: no app
// desktop não há proxy, e confiar no cabeçalho sem proxy permitiria falsear o IP.
if (process.env.TRUST_PROXY) {
  const saltos = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', Number.isFinite(saltos) && saltos > 0 ? saltos : 1);
}

// --- CORS: negado por padrão (fecha a pendência aberta desde a 1.5.2) -------
// Até a 1.8.3 isto era `app.use(cors())` — wildcard, qualquer origem. Com o app
// na internet, significava que uma página qualquer podia disparar requisições
// autenticadas para a API usando o navegador de quem estivesse logado.
//
// A troca é segura porque NENHUM dos três caminhos do app é cross-origin:
//   • desktop  — o Electron carrega http://127.0.0.1:<porta> do próprio Express,
//                que serve o frontend e o /api na MESMA origem;
//   • web      — o Caddy serve o frontend e faz proxy do /api na mesma origem;
//   • dev      — o Vite (5173) faz proxy de /api para o 3001 no SERVIDOR, então
//                o navegador também só vê a sua própria origem.
// O frontend sempre chama `/api` em URL RELATIVA (api/client.js), o que torna
// isso verdade por construção. Requisição same-origin não precisa de cabeçalho
// CORS nenhum, logo não há o que liberar no uso normal.
//
// CORS_ORIGINS existe como válvula de escape para um consumidor externo futuro:
// lista de origens separadas por vírgula ('*' volta ao comportamento antigo, o
// que só deveria acontecer em depuração). Vazio/ausente = nenhuma origem
// externa, que é o padrão desejado em produção.
const corsOrigins = String(process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (corsOrigins.includes('*')) {
  console.warn('[cors] CORS_ORIGINS=* — qualquer origem liberada. Não use em produção.');
  app.use(cors());
} else if (corsOrigins.length) {
  console.log(`[cors] origens liberadas: ${corsOrigins.join(', ')}`);
  app.use(cors({
    origin(origin, cb) {
      // Sem Origin = same-origin, curl, ou o próprio Electron: segue o fluxo.
      if (!origin || corsOrigins.includes(origin)) return cb(null, true);
      return cb(null, false); // nega os cabeçalhos; o navegador barra a leitura
    },
    credentials: true,
  }));
}
// Sem CORS_ORIGINS não há middleware de CORS: o navegador não recebe
// Access-Control-Allow-Origin e barra qualquer leitura cross-origin, enquanto o
// app (same-origin) segue funcionando igual.

// Limite alto para suportar importações em lote (planilhas grandes).
app.use(express.json({ limit: '50mb' }));

// "↻ Atualizar" pede dado do momento, não o da janela de segundos do sheets.js.
// O frontend marca só ESSAS requisições com o cabeçalho; o resto da navegação
// continua aproveitando a janela, que é o que segura a cota do Google.
app.use((req, res, next) => {
  if (req.get('X-Kampeki-Fresh')) limparJanela();
  next();
});

// Health check (público).
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Versão do app (público — exibida no rodapé, inclusive antes do login).
app.get('/api/version', (req, res) => res.json({ version: APP_VERSION }));

// Autenticação (público).
app.use('/api/auth', authRoutes);

// Configurações expostas ao frontend (threshold de alerta etc.).
app.get('/api/config', authRequired, (req, res) => {
  res.json({
    growthAlertThreshold: Number(process.env.GROWTH_ALERT_THRESHOLD || 20),
  });
});

// Uso de células da planilha (informativo — proximidade do limite de 10M do
// Google Sheets). Protegido por JWT.
app.get('/api/meta/cell-usage', authRequired, async (req, res, next) => {
  try {
    res.json(await getCellUsage());
  } catch (e) {
    next(e);
  }
});

// Rotas protegidas por JWT, cada grupo declarando o RECURSO que atende (v1.9
// Fase 3). `exigePermissao` resolve as duas regras de uma vez:
//   leitura — exige algum módulo que carregue aquele recurso;
//   escrita — exige um módulo que GRAVE nele **e** perfil admin.
// Token sem `modulos` (versão anterior, ou .env antigo) recebe todos os módulos,
// o que mantém toda instalação existente funcionando sem editar arquivo nenhum.
//
// Declarar por GRUPO e não por rota é de propósito: módulo novo nasce protegido
// sem depender de alguém lembrar de proteger cada rota nova — a mesma razão pela
// qual o `escritaRequerAdmin` da 1.7.0 barrava por método HTTP.
const protegidas = (recurso) => [authRequired, exigePermissao(recurso)];

app.use('/api/fornecedor', protegidas('fornecedor'), fornecedorRoutes);
app.use('/api/tag', protegidas('tag'), tagRoutes);
// O router de itens atende DOIS recursos: as rotas de subcategoria vivem sob
// /api/itens/subcategorias desde a 1.4.1. Separá-las aqui é o que permite dar a
// tela de Categorias a alguém sem lhe dar os itens — ver a nota de granularidade
// em utils/modulos.js.
app.use(
  '/api/itens',
  protegidas((req) => (req.path.startsWith('/subcategorias') ? 'subcategorias' : 'itens')),
  itensRoutes,
);
app.use('/api/custos', protegidas('custos'), custosRoutes);
app.use('/api/folha', protegidas('folha'), folhaRoutes);
app.use('/api/caixa', protegidas('caixa'), caixaRoutes);
app.use('/api/recorrentes', protegidas('recorrentes'), recorrentesRoutes);
app.use('/api/categorias', protegidas('categorias'), categoriaRoutes);
// Conferência de notas — alcançada pelo módulo `notas.validacao`.
app.use('/api/notas', protegidas('notas'), notasRoutes);
// Só o módulo `sistema.usuarios` alcança este recurso.
app.use('/api/usuarios', protegidas('usuarios'), usuariosRoutes);

// --- Frontend estático (produção / app empacotado) ------------------------
// Quando há um build do frontend disponível, o próprio Express o serve na mesma
// origem das rotas /api (o front chama /api em URL relativa). Em dev isso não é
// usado — o Vite (5173) faz proxy de /api para cá.
const distDir = process.env.FRONTEND_DIST
  || path.resolve(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  // Fallback SPA: qualquer GET fora de /api devolve o index.html (rotas do
  // React Router resolvidas no cliente).
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(distDir, 'index.html'));
    }
    return next();
  });
}

// Handler de erros centralizado.
//
// Falha da API do Google não é erro de requisição: quando a cota estoura (429)
// ou o serviço oscila (5xx), devolver 400 com a mensagem crua do Google faz a
// tela parecer quebrada — e uma tabela vazia com um erro em cima passa a
// impressão de que os dados sumiram. Esses dois casos ganham status e texto
// próprios, deixando explícito que nada foi perdido.
//
// Os demais códigos do Google (401/403 por credencial inválida, por exemplo)
// continuam virando 400 DE PROPÓSITO: um 401 aqui faria o frontend achar que o
// token do usuário expirou e jogá-lo na tela de login, escondendo o problema real.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const codigoGoogle = typeof err.code === 'number' ? err.code : err?.response?.status;
  let status = err.status || 400;
  let mensagem = err.message || 'Erro interno';

  if (!err.status && Number.isInteger(codigoGoogle)) {
    if (codigoGoogle === 429) {
      status = 429;
      mensagem = 'O Google limitou temporariamente as consultas à planilha (muitas leituras ao mesmo tempo). '
        + 'Nenhum dado foi perdido — espere alguns segundos e tente de novo.';
    } else if (codigoGoogle >= 500 && codigoGoogle <= 599) {
      status = 503;
      mensagem = 'A planilha do Google não respondeu agora. Nenhum dado foi perdido — tente de novo em instantes.';
    }
  }

  console.error('[erro]', status, err.message);
  res.status(status).json({ error: mensagem });
});

/**
 * Sobe o servidor HTTP. Usado tanto standalone (`node src/app.js`) quanto pelo
 * Electron, que passa a porta (fixa, para o localStorage sobreviver — ver
 * desktop/main.js) e o diretório do build do frontend. Resolve com
 * { server, port } (a porta efetiva) e rejeita se o bind falhar.
 */
export async function startServer({ port, staticDir } = {}) {
  if (staticDir) process.env.FRONTEND_DIST = staticDir;
  try {
    await initSheets();
    // Ordem importa: as categorias primeiro, porque a semeadura das
    // subcategorias chama exigeTag() ao decidir se limpa a TAG — e exigeTag lê o
    // catálogo de categorias.
    await carregarCategorias();
    await carregarSubcategorias();
  } catch (e) {
    console.error('[initSheets] Falha ao inicializar a planilha:', e.message);
    console.error('Verifique GOOGLE_SHEET_ID e GOOGLE_CREDENTIALS_JSON no .env.');
  }
  const listenPort = port !== undefined ? port : (process.env.PORT || 3001);
  return new Promise((resolve, reject) => {
    const server = app.listen(listenPort, '127.0.0.1', () => {
      server.removeListener('error', reject);
      const actual = server.address().port;
      console.log(`Kampeki Finance API (v${APP_VERSION}) em http://127.0.0.1:${actual}`);
      resolve({ server, port: actual });
    });
    // Sem este listener, uma falha de bind (ex.: EADDRINUSE) seria um 'error' sem
    // ouvinte = exceção não tratada. Com ele, quem chamou decide o que fazer.
    server.once('error', reject);
  });
}

// Execução direta (`node src/app.js` / `npm start`) mantém o comportamento
// standalone; quando importado (Electron), apenas exporta startServer.
const invokedDirectly = process.argv[1]
  && pathToFileURL(process.argv[1]).href === import.meta.url;
if (invokedDirectly) {
  startServer();
}

export { app };
