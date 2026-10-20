import { Router } from 'express';
import * as service from '../services/usuarios.js';
import { catalogoPorSecao, IDS_MODULOS } from '../utils/modulos.js';

const router = Router();

// Todo este router está sob o recurso `usuarios` (ver app.js), e só o módulo
// `sistema.usuarios` o alcança. Quem não tem esse módulo não vê usuário nenhum —
// nem a lista, nem o próprio cadastro. Senão qualquer um se promoveria.

// Catálogo de módulos para a árvore de marcar/desmarcar da tela. Vem do backend
// de propósito: é a MESMA fonte que o middleware usa para decidir, então a tela
// nunca oferece um módulo que o servidor não conhece.
router.get('/modulos', (req, res) => {
  res.json({ secoes: catalogoPorSecao(), ids: IDS_MODULOS });
});

router.get('/perfis', (req, res) => {
  res.json(service.PERFIS);
});

// Lista os usuários da aba. Nunca devolve senha nem hash.
router.get('/', async (req, res, next) => {
  try { res.json(await service.listar()); } catch (e) { next(e); }
});

// { email, nome, senha, perfil, modulos: [] }
router.post('/', async (req, res, next) => {
  try { res.status(201).json(await service.criar(req.body || {})); } catch (e) { next(e); }
});

// Exportação do .env: { uuids: [...] } (vazio = todos).
// Leva o HASH, nunca a senha em claro, e NÃO leva ADMIN_EMAIL/ADMIN_PASSWORD —
// a máquina que receber o arquivo fica restrita aos perfis exportados.
router.post('/exportar', async (req, res, next) => {
  try {
    const uuids = Array.isArray(req.body?.uuids) ? req.body.uuids : [];
    res.json(await service.exportarEnv(uuids));
  } catch (e) { next(e); }
});

// { email?, nome?, senha?, perfil?, modulos?, ativo? } — senha em branco mantém.
router.put('/:uuid', async (req, res, next) => {
  try { res.json(await service.atualizar(req.params.uuid, req.body || {})); } catch (e) { next(e); }
});

router.delete('/:uuid', async (req, res, next) => {
  try { res.json(await service.remover(req.params.uuid)); } catch (e) { next(e); }
});

export default router;
