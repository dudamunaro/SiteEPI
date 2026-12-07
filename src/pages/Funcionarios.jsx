import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import { listarFuncionarios } from "../services/entregas";

import {
  Search,
  Plus,
  Users,
} from "lucide-react";

import "./Funcionarios.css";

export default function Funcionarios() {

  // Permite navegar entre as páginas
  const navigate = useNavigate();

  // Guarda o que foi digitado na busca
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("Todos");
  const [status, setStatus] = useState("Todos");
  const [funcionarios, setFuncionarios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;

    listarFuncionarios()
      .then((dados) => {
        if (ativo) setFuncionarios(dados);
      })
      .catch((error) => {
        if (ativo) setErro(error.message);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  // Filtra os funcionários de acordo com a busca
  const funcionariosFiltrados = useMemo(() => {
    const textoBusca = busca.toLocaleLowerCase("pt-BR");

    return funcionarios.filter((funcionario) => {
      const texto = [
        funcionario.nome,
        funcionario.matricula,
        funcionario.cargo,
      ].join(" ").toLocaleLowerCase("pt-BR");
      const situacao = funcionario.ativo ? "Ativo" : "Inativo";

      return (
        texto.includes(textoBusca) &&
        (setor === "Todos" || funcionario.setor === setor) &&
        (status === "Todos" || situacao === status)
      );
    });
  }, [busca, funcionarios, setor, status]);

  return (

    <div className="layout">

      <Sidebar />

      <main className="funcionarios-content">

        {/* =========================
            CABEÇALHO
        ========================== */}

        <header className="funcionarios-header">

          <div>
            <h1>Funcionários</h1>

            <p>
              Gerencie os funcionários cadastrados no sistema
            </p>
          </div>


          <button
            className="novo-funcionario"
            onClick={() => navigate("/funcionarios/novo")}
          >
            <Plus size={19} />

            Novo funcionário
          </button>

        </header>


        {/* =========================
            RESUMO
        ========================== */}

        <section className="funcionarios-resumo">

          <div className="resumo-icon">
            <Users size={23} />
          </div>

          <div>

            <span>
              Total de funcionários
            </span>

            <strong>
              {carregando ? "…" : erro ? "—" : funcionarios.length}
            </strong>

          </div>

        </section>


        {/* =========================
            CARD PRINCIPAL
        ========================== */}

        <section className="funcionarios-card">


          {/* FILTROS */}

          <div className="funcionarios-filtros">

            <div className="campo-busca">

              <Search size={18} />

              <input
                type="text"
                placeholder="Buscar por nome, matrícula ou cargo..."
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
              />

            </div>


            <select value={setor} onChange={(event) => setSetor(event.target.value)}>

              <option value="Todos">
                Todos os setores
              </option>

              {[...new Set(funcionarios.map((funcionario) => funcionario.setor).filter(Boolean))]
                .sort((a, b) => a.localeCompare(b, "pt-BR"))
                .map((valor) => <option key={valor} value={valor}>{valor}</option>)}

            </select>


            <select value={status} onChange={(event) => setStatus(event.target.value)}>

              <option value="Todos">
                Todos os status
              </option>

              <option value="Ativo">
                Ativo
              </option>

              <option value="Inativo">
                Inativo
              </option>

            </select>
          </div>

          {erro && <p className="funcionarios-feedback erro" role="alert">{erro}</p>}


          {/* =========================
              TABELA
          ========================== */}

          <div className="tabela-container">

            <table className="funcionarios-table">

              <thead>

                <tr>

                  <th>FUNCIONÁRIO</th>

                  <th>MATRÍCULA</th>

                  <th>CARGO</th>

                  <th>SETOR</th>

                  <th>STATUS</th>

                </tr>

              </thead>


              <tbody>

                {funcionariosFiltrados.map((funcionario) => (

                  <tr key={funcionario.id}>


                    {/* FUNCIONÁRIO */}

                    <td>

                      <div className="funcionario-identificacao">

                        <div className="funcionario-avatar">

                          {(funcionario.nome || "?")
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((parte) => parte[0])
                            .join("")
                            .toUpperCase()}

                        </div>


                        <div>

                          <strong
  className="nome-funcionario-clicavel"
  onClick={() => navigate(`/funcionarios/${funcionario.id}`)}
>
  {funcionario.nome}
</strong>

                          <span>
                            {funcionario.email || "E-mail não cadastrado"}
                          </span>

                        </div>

                      </div>

                    </td>


                    {/* MATRÍCULA */}

                    <td>
                      {funcionario.matricula}
                    </td>


                    {/* CARGO */}

                    <td>
                      {funcionario.cargo}
                    </td>


                    {/* SETOR */}

                    <td>
                      {funcionario.setor}
                    </td>


                    {/* STATUS */}

                    <td>

                      <span
                        className={
                          funcionario.ativo
                            ? "status ativo"
                            : "status inativo"
                        }
                      >

                        {funcionario.ativo ? "Ativo" : "Inativo"}

                      </span>

                    </td>
                  </tr>

                ))}

              </tbody>

            </table>

          </div>


          {/* =========================
              NENHUM RESULTADO
          ========================== */}

          {!carregando && funcionariosFiltrados.length === 0 && (

            <div className="nenhum-resultado">

              <Users size={35} />

              <strong>
                {erro ? "Não foi possível carregar os funcionários" : "Nenhum funcionário cadastrado"}
              </strong>

              <span>
                {erro ? "Confira sua conexão e as permissões no banco." : "Os funcionários cadastrados no banco aparecerão aqui."}
              </span>

            </div>

          )}


          {/* =========================
              RODAPÉ
          ========================== */}

          <div className="tabela-footer">

            <span>

              {carregando
                ? "Carregando funcionários..."
                : erro
                  ? "Dados indisponíveis"
                  : `Mostrando ${funcionariosFiltrados.length} de ${funcionarios.length} funcionários`}

            </span>

          </div>

        </section>

      </main>

    </div>

  );
}