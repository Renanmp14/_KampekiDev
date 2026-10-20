import { Router } from 'express';
import * as service from '../services/notas.js';

const router = Router();

// Recurso `notas` (ver app.js). Alcançado pelo módulo `notas.validacao`; o visto
// é escrita, então exige perfil admin — decisão do gestor em 19/10/2026.

// Notas do histórico com a situação de cada uma (pendente / validada /
// alterada após a validação) e os lançamentos de cada nota.
router.get('/', async (req, res, next) => {
  try { res.json(await service.listar()); } catch (e) { next(e); }
});

// { chaves: [...] } — marca o visto. Aceita lote: conferir 30 notas uma a uma no
// fechamento do mês não se sustentaria.
//
// `por` NÃO vem do corpo: sai do token (req.user.email). O visto não é anônimo e
// também não pode ser atribuído a outra pessoa por quem chama a API.
router.post('/validar', async (req, res, next) => {
  try {
    const chaves = Array.isArray(req.body?.chaves) ? req.body.chaves : [];
    res.json(await service.validar({ chaves, por: req.user?.email || '' }));
  } catch (e) { next(e); }
});

// { chaves: [...] } — retira o visto. Apaga a linha (sem histórico, decisão 4).
router.post('/invalidar', async (req, res, next) => {
  try {
    const chaves = Array.isArray(req.body?.chaves) ? req.body.chaves : [];
    res.json(await service.invalidar({ chaves }));
  } catch (e) { next(e); }
});

export default router;
