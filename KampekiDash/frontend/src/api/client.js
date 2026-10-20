// Wrapper de fetch com token JWT e tratamento de expiração.

const TOKEN_KEY = 'kampeki_token';
const LOGIN_KEY = 'kampeki_login';
const PERFIL_KEY = 'kampeki_perfil';
const MODULOS_KEY = 'kampeki_modulos';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  // O perfil e os módulos acompanham a sessão: sai o token, saem os dois (vale
  // tanto para o logout quanto para a expiração automática tratada no request()).
  localStorage.removeItem(PERFIL_KEY);
  localStorage.removeItem(MODULOS_KEY);
}

export function isAuthenticated() {
  return !!getToken();
}

// --- Perfil de acesso ('admin' | 'leitura') ---
// Guardado no login para a interface esconder o que o usuário não pode fazer.
// É CONVENIÊNCIA, não segurança: quem barra de verdade é o backend
// (middleware escritaRequerAdmin). Sessões antigas não têm perfil gravado —
// nesse caso a interface libera e o backend decide.
export function setPerfil(perfil) {
  if (perfil) localStorage.setItem(PERFIL_KEY, perfil);
  else localStorage.removeItem(PERFIL_KEY);
}

export function getPerfil() {
  return localStorage.getItem(PERFIL_KEY) || '';
}

export function podeEscrever() {
  const p = getPerfil();
  return p ? p === 'admin' : true;
}

export function clearPerfil() {
  localStorage.removeItem(PERFIL_KEY);
}

// --- Módulos da sessão (v1.9 Fase 3) ---
// Guardados no login para o MENU e as ROTAS esconderem o que o usuário não tem.
// É CONVENIÊNCIA E CLAREZA, não segurança: quem barra de verdade é o backend
// (middleware exigePermissao, por recurso).
//
// AUSENTE = não declarado = TODOS os módulos. É a mesma regra do backend e o que
// mantém a sessão de quem fez login na 1.8.3 funcionando igual — sem isso, a
// pessoa logada no momento do deploy veria um menu vazio.
export function setModulos(modulos) {
  try {
    if (Array.isArray(modulos)) localStorage.setItem(MODULOS_KEY, JSON.stringify(modulos));
    else localStorage.removeItem(MODULOS_KEY);
  } catch { /* localStorage indisponível: ignora */ }
}

export function getModulos() {
  try {
    const raw = localStorage.getItem(MODULOS_KEY);
    if (!raw) return null; // null = não declarado = todos
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : null;
  } catch { return null; }
}

/** Tem o módulo? Sessão sem módulos declarados tem todos. */
export function temModulo(id) {
  const m = getModulos();
  if (m === null) return true;
  return m.includes(id);
}

// --- Credenciais salvas ("manter-me conectado") ---
// Guardadas neste computador para reautenticar sem redigitar quando o token
// expira. Codificadas em base64 apenas para não ficarem à vista — NÃO é
// criptografia; coerente com o modelo (app desktop de 1 usuário de confiança,
// que já carrega o .env em texto puro no disco).
export function saveCredentials(email, password) {
  try {
    localStorage.setItem(LOGIN_KEY, btoa(encodeURIComponent(JSON.stringify({ email, password }))));
  } catch { /* localStorage indisponível: ignora */ }
}

export function getCredentials() {
  try {
    const raw = localStorage.getItem(LOGIN_KEY);
    if (!raw) return null;
    return JSON.parse(decodeURIComponent(atob(raw)));
  } catch { return null; }
}

export function clearCredentials() {
  localStorage.removeItem(LOGIN_KEY);
}

async function request(method, path, body, { fresh = false } = {}) {
  // Rede de segurança: um usuário de consulta nunca dispara uma escrita, mesmo
  // que algum botão escape de ser escondido. O login é POST e fica de fora.
  if (method !== 'GET' && !path.startsWith('/auth/login') && !podeEscrever()) {
    throw new Error('Seu usuário tem acesso apenas de consulta e não pode fazer lançamentos.');
  }

  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  // Marca a requisição como "quero o dado deste instante": o backend descarta a
  // janela de leitura antes de responder. Só o botão "↻ Atualizar" usa isso — se
  // toda navegação usasse, a cota do Google voltaria a estourar.
  if (fresh) headers['X-Kampeki-Fresh'] = '1';

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // O fetch só rejeita quando a requisição não chegou ao servidor (backend
    // fora do ar, rede caída, app desktop encerrado). "Failed to fetch" não diz
    // nada a quem está usando — e, num app de finanças, uma tela vazia com erro
    // técnico dá a impressão de que os dados sumiram. Eles não saíram da planilha.
    throw new Error('Sem conexão com o servidor do Kampeki. Nenhum dado foi perdido — verifique se o aplicativo/servidor está aberto e tente de novo.');
  }

  if (res.status === 401) {
    clearToken();
    // Redireciona ao login se o token expirou/é inválido.
    if (!path.startsWith('/auth/login')) {
      window.location.href = '/login';
    }
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Não autorizado');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // O corpo do erro carrega mais que a mensagem: `code` identifica o caso e
    // alguns endpoints devolvem dados para a tela decidir o que fazer (o 409 de
    // chave de NF-e duplicada, e o da v1.9 que recusa trocar o comportamento de
    // uma categoria em uso e devolve o `impacto` para a confirmação mostrar
    // números). Antes só a mensagem sobrevivia, e esse payload se perdia aqui.
    const erro = new Error(data.error || `Erro ${res.status}`);
    erro.status = res.status;
    if (data.code) erro.code = data.code;
    if (data.impacto) erro.impacto = data.impacto;
    throw erro;
  }
  return data;
}

export const api = {
  get: (p, opcoes) => request('GET', p, undefined, opcoes),
  post: (p, b) => request('POST', p, b),
  put: (p, b) => request('PUT', p, b),
  del: (p) => request('DELETE', p),
};
