import jwt from 'jsonwebtoken';
import { podeEscrever } from '../services/usuarios.js';
import { podeLerRecurso, podeEscreverRecurso } from '../utils/modulos.js';

// Valida o JWT presente no header Authorization: Bearer <token>.
export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token ausente' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    return next();
  } catch (e) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

/**
 * Barra escrita para quem não é admin. Qualquer método que não seja de leitura
 * (ou seja: POST, PUT, PATCH, DELETE) exige perfil 'admin'.
 *
 * Mantido na v1.9 como a camada de PERFIL, agora aplicada DENTRO de
 * `exigePermissao`. Segue exportada porque é a regra base — "só admin escreve" —
 * e porque rotas sem recurso declarado continuam podendo usá-la isolada.
 */
export function escritaRequerAdmin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // Tokens emitidos por versões anteriores só têm `role` — daí o fallback.
  const perfil = req.user?.perfil || req.user?.role;
  if (podeEscrever(perfil)) return next();
  return res.status(403).json({
    error: 'Seu usuário tem acesso apenas de consulta e não pode fazer lançamentos.',
  });
}

/**
 * Trava por RECURSO (v1.9 Fase 3) — a camada que ninguém contorna.
 *
 * `recurso` é o nome do recurso ou uma função `(req) => nome`, para um router que
 * atende mais de um (é o caso de `/api/itens`, que também serve as rotas de
 * subcategoria).
 *
 * As duas regras:
 *   LEITURA  — o usuário precisa de ALGUM módulo que carregue aquele recurso.
 *   ESCRITA  — precisa de um módulo que GRAVE naquele recurso **e** de perfil
 *              admin. É a soma das duas coisas: um admin que só tem
 *              `dash.custos` não escreve nada, porque nenhum módulo dele grava.
 *
 * COMPATIBILIDADE: token sem `modulos` (emitido por versão anterior, ou de um
 * `.env` antigo) recebe TODOS os módulos — `modulosEfetivos` trata `undefined`
 * assim. É o que faz a 1.9 subir sem trancar ninguém fora; a alternativa
 * (nenhum módulo) deixaria o cliente sem acesso ao próprio sistema.
 */
export function exigePermissao(recurso) {
  return function verificar(req, res, next) {
    const nome = typeof recurso === 'function' ? recurso(req) : recurso;
    // `modulos` ausente = não declarado = todos (ver modulosEfetivos).
    const modulos = req.user?.modulos;
    const leitura = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);

    if (leitura) {
      if (podeLerRecurso(modulos, nome)) return next();
      return res.status(403).json({
        error: 'Seu usuário não tem acesso a esta parte do sistema.',
        code: 'SEM_MODULO',
      });
    }

    const perfil = req.user?.perfil || req.user?.role;
    const ehAdmin = podeEscrever(perfil);
    if (podeEscreverRecurso(modulos, nome, ehAdmin)) return next();

    // Duas razões distintas para a mesma recusa, e a mensagem diz qual — senão
    // um usuário de consulta e um admin sem o módulo recebem o mesmo texto e
    // ninguém sabe o que pedir ao administrador.
    if (!ehAdmin) {
      return res.status(403).json({
        error: 'Seu usuário tem acesso apenas de consulta e não pode fazer lançamentos.',
        code: 'SEM_PERFIL',
      });
    }
    return res.status(403).json({
      error: 'Seu usuário não tem permissão para alterar esta parte do sistema.',
      code: 'SEM_MODULO',
    });
  };
}
