import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import ProtectedRoute, { SemAcesso } from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import { moduloDaRota, rotaInicial } from './utils/navegacao.js';

import Login from './pages/Login.jsx';
import Fornecedor from './pages/Fornecedor.jsx';
import Tag from './pages/Tag.jsx';
import Itens from './pages/Itens.jsx';
import Categorias from './pages/Categorias.jsx';
import Custos from './pages/Custos.jsx';
import Folha from './pages/Folha.jsx';
import Caixa from './pages/Caixa.jsx';
import Recorrentes from './pages/Recorrentes.jsx';
import Saida from './pages/Saida.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import Usuarios from './pages/Usuarios.jsx';
import Notas from './pages/Notas.jsx';
import DashCustos from './pages/dash/DashCustos.jsx';
import DashFolha from './pages/dash/DashFolha.jsx';
import DashPeriodo from './pages/dash/DashPeriodo.jsx';
import DashAvancado from './pages/dash/DashAvancado.jsx';

// Cada rota declara seu módulo via `moduloDaRota` (utils/navegacao.js), que é a
// mesma fonte que o menu usa — assim uma rota nunca fica liberada por descuido
// enquanto o item dela está escondido no menu, nem o contrário.
function Protegida({ rota, children }) {
  return (
    <ProtectedRoute modulo={moduloDaRota(rota)}>
      {children}
    </ProtectedRoute>
  );
}

// Entrada do app. Era fixa em /dash/custos até a 1.8.3; com permissão por
// módulo, um usuário sem dashboard cairia numa tela proibida. Agora vai para a
// primeira tela que ele realmente tem — e, se não tiver nenhuma, recebe a
// explicação em vez de um redirecionamento sem fim.
function Entrada() {
  const destino = rotaInicial();
  if (!destino) return <SemAcesso />;
  return <Navigate to={destino} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={(
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        )}
      >
        <Route path="/" element={<Entrada />} />
        <Route path="/fornecedor" element={<Protegida rota="/fornecedor"><Fornecedor /></Protegida>} />
        <Route path="/tag" element={<Protegida rota="/tag"><Tag /></Protegida>} />
        <Route path="/itens" element={<Protegida rota="/itens"><Itens /></Protegida>} />
        <Route path="/categorias" element={<Protegida rota="/categorias"><Categorias /></Protegida>} />
        <Route path="/custos" element={<Protegida rota="/custos"><Custos /></Protegida>} />
        <Route path="/folha" element={<Protegida rota="/folha"><Folha /></Protegida>} />
        <Route path="/caixa" element={<Protegida rota="/caixa"><Caixa /></Protegida>} />
        <Route path="/recorrentes" element={<Protegida rota="/recorrentes"><Recorrentes /></Protegida>} />
        <Route path="/saida" element={<Protegida rota="/saida"><Saida /></Protegida>} />
        <Route path="/configuracoes" element={<Protegida rota="/configuracoes"><Configuracoes /></Protegida>} />
        <Route path="/notas" element={<Protegida rota="/notas"><Notas /></Protegida>} />
        <Route path="/usuarios" element={<Protegida rota="/usuarios"><Usuarios /></Protegida>} />
        <Route path="/dash/custos" element={<Protegida rota="/dash/custos"><DashCustos /></Protegida>} />
        <Route path="/dash/folha" element={<Protegida rota="/dash/folha"><DashFolha /></Protegida>} />
        <Route path="/dash/periodo" element={<Protegida rota="/dash/periodo"><DashPeriodo /></Protegida>} />
        <Route path="/dash/avancado" element={<Protegida rota="/dash/avancado"><DashAvancado /></Protegida>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
