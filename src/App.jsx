import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { supabase } from "./services/supabase";

import Dashboard from "./pages/Dashboard";

import Funcionarios from "./pages/Funcionarios";
import NovoFuncionario from "./pages/NovoFuncionario";
import FuncionarioDetalhes from "./pages/FuncionarioDetalhes";

import EPIs from "./pages/EPIs";
import NovoEPI from "./pages/NovoEPI";
import Estoque from "./pages/Estoque";
import EntradaEstoque from "./pages/EntradaEstoque";
import Entregas from "./pages/Entregas";
import NovaEntrega from "./pages/NovaEntrega";
import ConfirmarEntrega from "./pages/ConfirmarEntrega";
import HistoricoEstoque from "./pages/HistoricoEstoque";
import FichasEPI from "./pages/FichasEPI";
import Configuracoes from "./pages/Configuracoes";
import Inspecoes from "./pages/Inspecoes";
import Treinamentos from "./pages/Treinamentos";
import Relatorios from "./pages/Relatorios";
import Login from "./pages/Login";

function RotasProtegidas() {
  const [status, setStatus] = useState("verificando");
  const location = useLocation();

  useEffect(() => {
    let ativo = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!ativo) return;
        setStatus(session ? "autenticado" : "anonimo");
      },
    );

    supabase.auth.getSession().then(({ data, error }) => {
      if (!ativo) return;
      if (error) {
        setStatus("erro");
        return;
      }
      setStatus(data.session ? "autenticado" : "anonimo");
    }).catch(() => {
      if (!ativo) return;
      setStatus("erro");
    });

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, []);

  if (status === "verificando") {
    return <main role="status">Verificando acesso...</main>;
  }

  if (status === "erro") {
    return (
      <main role="alert">
        Não foi possível verificar sua sessão. Recarregue a página e tente novamente.
      </main>
    );
  }

  if (status === "anonimo") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/confirmar-entrega/:token" element={<ConfirmarEntrega />} />
        <Route element={<RotasProtegidas />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/funcionarios" element={<Funcionarios />} />
          <Route path="/funcionarios/novo" element={<NovoFuncionario />} />
          <Route path="/funcionarios/:id" element={<FuncionarioDetalhes />} />
          <Route path="/epis" element={<EPIs />} />
          <Route path="/epis/novo" element={<NovoEPI />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/estoque/entrada" element={<EntradaEstoque />} />
          <Route path="/entregas" element={<Entregas />} />
          <Route path="/entregas/nova" element={<NovaEntrega />} />
          <Route path="/estoque/historico" element={<HistoricoEstoque />} />
          <Route path="/fichas" element={<FichasEPI />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/inspecoes" element={<Inspecoes />} />
          <Route path="/treinamentos" element={<Treinamentos />} />
          <Route path="/relatorios" element={<Relatorios />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;