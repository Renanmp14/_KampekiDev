import { Router } from 'express';
import * as service from '../services/categoria.js';
import { COMPORTAMENTOS, GRUPOS_CATEGORIA } from '../utils/switch-categoria.js';

const router = Router();

// Catálogo para os selects do frontend. ?incluirInativas=1 traz as desativadas
// (a tela de gestão precisa delas; os selects de lançamento, não).
router.get('/', async (req, res, next) => {
  try {
    const incluirInativas = Boolean(req.query.incluirInativas);
    res.json(await service.listar({ incluirInativas }));
  } catch (e) { next(e); }
});

// Valores aceitos nos dois campos — a tela monta os botões a partir daqui em vez
// de repetir as listas no frontend (foi exatamente essa duplicação que esta
// versão veio desfazer).
router.get('/opcoes', (req, res) => {
  res.json({ comportamentos: COMPORTAMENTOS, grupos: GRUPOS_CATEGORIA });
});

// Gestão: catálogo + contagem de uso (subcategorias, itens, custos).
router.get('/gestao', async (req, res, next) => {
  try { res.json(await service.listarGestao()); } catch (e) { next(e); }
});

// Prévia de impacto, sem gravar: { CATEGORIA, NOVO_COMPORTAMENTO? }
// É o que a tela mostra antes de deixar salvar uma troca de comportamento.
router.post('/impacto', async (req, res, next) => {
  try { res.json(await service.impacto(req.body || {})); } catch (e) { next(e); }
});

// { CATEGORIA, COMPORTAMENTO, GRUPO }
router.post('/', async (req, res, next) => {
  try { res.status(201).json(await service.criar(req.body || {})); } catch (e) { next(e); }
});

// { CATEGORIA (atual), NOVO_NOME?, NOVO_COMPORTAMENTO?, NOVO_GRUPO?, confirmado? }
// Mudança de comportamento em categoria COM uso devolve 409 + o impacto, para a
// tela confirmar com números na mão em vez de um "tem certeza?" vazio.
router.post('/editar', async (req, res, next) => {
  try { res.json(await service.editar(req.body || {})); } catch (e) {
    if (e.code === 'CONFIRMACAO_NECESSARIA') {
      res.status(409).json({ error: e.message, code: e.code, impacto: e.impacto });
      return;
    }
    next(e);
  }
});

// { CATEGORIA, ATIVO } — desativar é o caminho recomendado no lugar de excluir.
router.post('/ativo', async (req, res, next) => {
  try { res.json(await service.definirAtivo(req.body || {})); } catch (e) { next(e); }
});

// { CATEGORIA } — só exclui quando ninguém usa; em uso devolve 409 e orienta a
// desativar.
router.post('/remover', async (req, res, next) => {
  try { res.json(await service.remover(req.body || {})); } catch (e) {
    if (e.code === 'CATEGORIA_EM_USO') {
      res.status(409).json({ error: e.message, code: e.code, impacto: e.impacto });
      return;
    }
    next(e);
  }
});

export default router;
