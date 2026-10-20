import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { criarLoginRateLimit } from '../middleware/rateLimit.js';
import { autenticar } from '../services/usuarios.js';

const router = Router();

// Uma única instância do limitador (o estado das tentativas vive nela).
const limitarTentativas = criarLoginRateLimit();

// POST /api/auth/login — valida contra as três fontes de usuário (aba USUARIOS,
// USUARIOS_JSON do .env e o admin do .env; ver services/usuarios.js). Protegido
// por limite de tentativas por IP: esta é a única rota pública que aceita
// credenciais e, na versão web, está exposta na internet.
//
// Assíncrona desde a v1.9: `autenticar` pode precisar ler a aba USUARIOS.
router.post('/login', limitarTentativas, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const usuario = await autenticar(email, password);
    if (!usuario) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const token = jwt.sign(
      {
        email: usuario.email,
        perfil: usuario.perfil,
        // `role` é mantido junto de `perfil` por compatibilidade com
        // tokens/versões anteriores, que só conheciam esse campo.
        role: usuario.perfil,
        // v1.9: os módulos viajam no token, então o middleware decide sem ler a
        // planilha a cada requisição. `autenticar` já resolveu a compatibilidade
        // (usuário sem módulos declarados sai daqui com todos).
        modulos: usuario.modulos,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
    );
    return res.json({
      token,
      email: usuario.email,
      nome: usuario.nome || '',
      perfil: usuario.perfil,
      modulos: usuario.modulos,
    });
  } catch (e) {
    return next(e);
  }
});

export default router;
