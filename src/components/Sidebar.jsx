import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  HardHat,
  Boxes,
  PackageCheck,
  ClipboardCheck,
  GraduationCap,
  FileBarChart,
  Settings,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";
import { supabase } from "../services/supabase";
import "./Sidebar.css";

export default function Sidebar() {
  const navigate = useNavigate();
  const [saindo, setSaindo] = useState(false);
  const [erroSair, setErroSair] = useState("");

  async function sair() {
    setErroSair("");
    setSaindo(true);

    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        setErroSair("Não foi possível sair. Tente novamente.");
        return;
      }
      navigate("/login", { replace: true });
    } catch {
      setErroSair("Não foi possível sair. Tente novamente.");
    } finally {
      setSaindo(false);
    }
  }

  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        <div className="logo-icon">
          <ShieldCheck size={27} />
        </div>

        <div>
          <h2>EPI Control</h2>
          <span>Gestão de Segurança</span>
        </div>
      </div>

      <div className="menu-label">MENU PRINCIPAL</div>

      <nav className="sidebar-nav">

        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <LayoutDashboard size={21} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink
          to="/funcionarios"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <Users size={21} />
          <span>Funcionários</span>
        </NavLink>

        <NavLink
          to="/epis"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <HardHat size={21} />
          <span>EPIs</span>
        </NavLink>

        <NavLink
          to="/estoque"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <Boxes size={21} />
          <span>Estoque</span>
        </NavLink>

        <NavLink
          to="/entregas"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <PackageCheck size={21} />
          <span>Entregas</span>
        </NavLink>

        <NavLink
          to="/inspecoes"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <ClipboardCheck size={21} />
          <span>Inspeções</span>
        </NavLink>

        <NavLink
          to="/treinamentos"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <GraduationCap size={21} />
          <span>Treinamentos</span>
        </NavLink>

        <NavLink
          to="/relatorios"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <FileBarChart size={21} />
          <span>Relatórios</span>
        </NavLink>

      </nav>

      <div className="sidebar-bottom">

        <NavLink
          to="/configuracoes"
          className={({ isActive }) =>
            isActive ? "menu-item ativo" : "menu-item"
          }
        >
          <Settings size={21} />
          <span>Configurações</span>
        </NavLink>

        {erroSair && <p className="logout-error" role="alert">{erroSair}</p>}

        <button
          type="button"
          className="logout"
          onClick={sair}
          disabled={saindo}
          aria-label={saindo ? "Saindo..." : "Sair"}
        >
          <LogOut size={21} />
          <span>{saindo ? "Saindo..." : "Sair"}</span>
        </button>

      </div>

    </aside>
  );
}