import React, { useState } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import { clearToken, clearCredentials } from '../api/client.js';
import Logo from './Logo.jsx';
import ZoomControl from './ZoomControl.jsx';
import { secoesVisiveis } from '../utils/navegacao.js';

// v1.9: as seções da navegação saíram deste arquivo para utils/navegacao.js, de
// onde o App.jsx também as lê — o mesmo mapa rota↔módulo serve o menu e as
// rotas, então um item escondido no menu nunca fica com a rota liberada (nem o
// contrário). `secoesVisiveis()` já devolve só o que a sessão pode abrir, e
// seção que fica sem nenhum item NÃO aparece.

export default function Layout() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const secoes = secoesVisiveis();

  function sair() {
    clearToken();
    clearCredentials(); // logout de verdade: esquece o login salvo
    navigate('/login');
  }
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="app-shell">
      {/* Barra de topo só aparece em telas pequenas (CSS) */}
      <header className="topbar">
        <button className="menu-btn" onClick={() => setMenuOpen(true)} aria-label="Abrir menu">☰</button>
        <Logo height={20} />
      </header>

      {menuOpen && <div className="sidebar-backdrop" onClick={closeMenu} />}

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <Logo height={26} />
          <span className="brand-sub">Finance</span>
        </div>

        <nav className="nav">
          {secoes.map((sec) => (
            <div className="nav-group" key={sec.titulo}>
              <div className="nav-section">
                <span className="nav-ico" aria-hidden="true">{sec.icone}</span>
                {sec.titulo}
              </div>
              {sec.itens.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMenu}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="logout-btn">
          <ZoomControl />
          <button className="nav-link" onClick={sair} style={{ width: '100%', textAlign: 'left' }}>
            Sair
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
