import React from 'react';
import { Navigate } from 'react-router-dom';
import { isAuthenticated, temModulo } from '../api/client.js';
import { rotaInicial } from '../utils/navegacao.js';

/**
 * Barra a rota em duas camadas:
 *   1. sem token → login;
 *   2. sem o módulo exigido → manda para a primeira tela que a pessoa TEM.
 *
 * A camada 2 é conveniência e clareza, não segurança: ela existe para a URL
 * digitada à mão não abrir uma tela vazia cheia de erros. Quem barra de verdade é
 * o backend (`exigePermissao`, por recurso) — mesmo que alguém force a rota, as
 * requisições voltam 403.
 */
export default function ProtectedRoute({ children, modulo }) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />;

  if (modulo && !temModulo(modulo)) {
    const destino = rotaInicial();
    // Sem nenhum módulo não há para onde mandar: redirecionar seria um laço.
    // A explicação vale mais que uma tela em branco — o usuário precisa saber
    // o que pedir a quem administra.
    if (!destino) return <SemAcesso />;
    return <Navigate to={destino} replace />;
  }

  return children;
}

export function SemAcesso() {
  return (
    <div className="empty" style={{ maxWidth: 560, margin: '60px auto', textAlign: 'left' }}>
      <h2 className="page-title">Sem acesso liberado</h2>
      <p>
        Seu usuário entrou no sistema, mas nenhuma tela foi liberada para ele ainda.
      </p>
      <p className="muted">
        Peça a quem administra o Kampeki Finance para liberar os módulos do seu
        acesso em <b>Sistema → Usuários</b>.
      </p>
    </div>
  );
}
