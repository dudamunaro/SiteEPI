import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ClipboardCheck, GraduationCap, HardHat, PackageCheck, Users } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { listarEntregas, listarFuncionarios } from "../services/entregas";
import { listarEpis, listarInspecoes, listarTreinamentos } from "../services/integracoes";
import { supabase } from "../services/supabase";
import "./Dashboard.css";

function dataBrasileira(data) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

function iniciais(nome = "") {
  return nome.split(/\s+/).slice(0, 2).map((parte) => parte[0]).join("").toUpperCase() || "?";
}

async function obterNomeUsuario() {
  const {
    data: { user },
    error: erroUsuario,
  } = await supabase.auth.getUser();

  if (erroUsuario) {
    throw new Error(`Não foi possível validar a conta: ${erroUsuario.message}`);
  }
  if (!user) {
    throw new Error("Não há uma conta autenticada.");
  }

  const { data: perfil, error: erroPerfil } = await supabase
    .from("perfis")
    .select("nome_usuario")
    .eq("id", user.id)
    .single();

  if (erroPerfil) {
    throw new Error(`Não foi possível carregar o nome de usuário: ${erroPerfil.message}`);
  }

  return perfil.nome_usuario || "";
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [funcionarios, setFuncionarios] = useState(null);
  const [entregas, setEntregas] = useState(null);
  const [epis, setEpis] = useState(null);
  const [inspecoes, setInspecoes] = useState(null);
  const [treinamentos, setTreinamentos] = useState(null);
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;

    Promise.allSettled([
      listarFuncionarios(),
      listarEntregas(),
      listarEpis(),
      listarInspecoes(),
      listarTreinamentos(),
      obterNomeUsuario(),
    ])
      .then((resultados) => {
        if (!ativo) return;

        const falhas = [];
        const aplicarResultado = (resultado, definir, mensagem) => {
          if (resultado.status === "fulfilled") {
            definir(resultado.value);
          } else {
            falhas.push(`${mensagem}: ${resultado.reason?.message || String(resultado.reason)}`);
          }
        };

        aplicarResultado(resultados[0], setFuncionarios, "Funcionários");
        aplicarResultado(resultados[1], setEntregas, "Entregas");
        aplicarResultado(resultados[2], setEpis, "EPIs");
        aplicarResultado(resultados[3], setInspecoes, "Inspeções");
        aplicarResultado(resultados[4], setTreinamentos, "Treinamentos");

        const resultadoNomeUsuario = resultados[5];
        if (resultadoNomeUsuario.status === "fulfilled") {
          setNomeUsuario(resultadoNomeUsuario.value);
        } else {
          falhas.push(`Conta: ${resultadoNomeUsuario.reason?.message || String(resultadoNomeUsuario.reason)}`);
        }
        if (falhas.length) setErro(falhas.join(" · "));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  const confirmadas = (entregas || []).filter((entrega) => entrega.status === "Confirmada").length;
  const pendentes = (entregas || []).filter((entrega) => entrega.status === "Pendente").length;

  return (
    <div className="layout">
      <Sidebar />
      <main className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
            <p>Resumo dos registros da sua empresa no Supabase</p>
          </div>
          <div className="dashboard-user">
            <div className="user-avatar">{iniciais(nomeUsuario || "U")}</div>
            <div className="user-info">
              <strong>{nomeUsuario || "Usuário"}</strong>
              <span>{nomeUsuario ? "Usuário autenticado" : "Nome de usuário não configurado"}</span>
            </div>
          </div>
        </header>

        {erro && <p className="dashboard-erro" role="alert">{erro}</p>}

        <section className="dashboard-cards">
          <div className="stat-card">
            <div className="stat-card-top">
              <div className="stat-icon blue"><Users size={23} /></div>
              <span className="stat-label">Funcionários</span>
            </div>
            <strong className="stat-number">{carregando ? "…" : funcionarios === null ? "—" : funcionarios.length}</strong>
            <div className="stat-footer neutral">
              {carregando ? "Carregando…" : funcionarios === null ? "Dados indisponíveis" : "Registros do Supabase"}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-top">
              <div className="stat-icon purple"><PackageCheck size={23} /></div>
              <span className="stat-label">Entregas registradas</span>
            </div>
            <strong className="stat-number">{carregando ? "…" : entregas === null ? "—" : entregas.length}</strong>
            <div className="stat-footer neutral">
              {carregando ? "Carregando…" : entregas === null ? "Dados indisponíveis" : `${confirmadas} confirmadas · ${pendentes} pendentes`}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-top">
              <div className="stat-icon green"><HardHat size={23} /></div>
              <span className="stat-label">EPIs ativos</span>
            </div>
            <strong className="stat-number">{carregando ? "…" : epis === null ? "—" : epis.filter((epi) => epi.ativo).length}</strong>
            <div className="stat-footer warning">
              {carregando ? "Carregando…" : epis === null ? "Dados indisponíveis" : `${epis.filter((epi) => epi.ativo && epi.quantidade <= epi.estoque_minimo).length} abaixo do estoque mínimo`}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-top">
              <div className="stat-icon orange"><ClipboardCheck size={23} /></div>
              <span className="stat-label">Inspeções registradas</span>
            </div>
            <strong className="stat-number">{carregando ? "…" : inspecoes === null ? "—" : inspecoes.length}</strong>
            <div className="stat-footer neutral">
              {carregando ? "Carregando…" : inspecoes === null ? "Dados indisponíveis" : "Dados salvos da empresa"}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-top">
              <div className="stat-icon purple"><GraduationCap size={23} /></div>
              <span className="stat-label">Treinamentos</span>
            </div>
            <strong className="stat-number">{carregando ? "…" : treinamentos === null ? "—" : treinamentos.length}</strong>
            <div className="stat-footer neutral">
              {carregando ? "Carregando…" : treinamentos === null ? "Dados indisponíveis" : "Registros salvos da empresa"}
            </div>
          </div>
        </section>

        <section className="dashboard-grid">
          <div className="dashboard-panel">
            <div className="panel-header">
              <div>
                <h2>Entregas recentes</h2>
                <p>Últimos registros salvos no banco</p>
              </div>
              <button type="button" className="panel-link" onClick={() => navigate("/entregas")}>
                Ver todas <ArrowRight size={16} />
              </button>
            </div>

            {carregando ? (
              <p className="dashboard-vazio">Carregando entregas…</p>
            ) : entregas === null ? (
              <p className="dashboard-vazio">Não foi possível carregar as entregas; os dados não estão disponíveis.</p>
            ) : entregas.length === 0 ? (
              <p className="dashboard-vazio">Nenhuma entrega registrada no banco.</p>
            ) : (
              <div className="delivery-list">
                {entregas.slice(0, 5).map((entrega) => {
                  const itens = Array.isArray(entrega.itens) ? entrega.itens : [];
                  return (
                    <div className="delivery-item" key={entrega.id}>
                      <div className="employee-avatar">{iniciais(entrega.funcionario?.nome)}</div>
                      <div className="delivery-person">
                        <strong>{entrega.funcionario?.nome || "Funcionário sem nome"}</strong>
                        <span>Matrícula {entrega.funcionario?.matricula || "—"}</span>
                      </div>
                      <div className="delivery-epi">
                        <strong>{itens.map((item) => item.nome).join(", ") || "Sem itens"}</strong>
                        <span>{entrega.status}</span>
                      </div>
                      <span className="delivery-date">{dataBrasileira(entrega.data_entrega)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </section>
      </main>
    </div>
  );
}
