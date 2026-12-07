import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CreditCard,
  GraduationCap,
  HardHat,
  History,
  Mail,
  Phone,
  TriangleAlert,
  User,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import { listarEntregas, obterFuncionario } from "../services/entregas";
import "./FuncionarioDetalhes.css";

function dataBrasileira(data) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function FuncionarioDetalhes() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [funcionario, setFuncionario] = useState(null);
  const [entregas, setEntregas] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState("epis");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;

    Promise.all([obterFuncionario(id), listarEntregas()])
      .then(([dadosFuncionario, dadosEntregas]) => {
        if (!ativo) return;
        if (!dadosFuncionario) {
          setErro("Funcionário não encontrado no banco de dados.");
          return;
        }
        setFuncionario(dadosFuncionario);
        setEntregas(dadosEntregas);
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
  }, [id]);

  const entregasDoFuncionario = useMemo(() => {
    if (!funcionario) return [];
    return entregas.filter((entrega) =>
      entrega.funcionario?.id
        ? String(entrega.funcionario.id) === String(funcionario.id)
        : entrega.funcionario?.matricula === funcionario.matricula
    );
  }, [entregas, funcionario]);

  const episFuncionario = entregasDoFuncionario.flatMap((entrega) =>
    (Array.isArray(entrega.itens) ? entrega.itens : []).map((item, index) => ({
      ...item,
      id: `${entrega.id}-${index}`,
      dataEntrega: entrega.data_entrega,
      status: entrega.status,
    }))
  );
  const iniciais = (funcionario?.nome || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join("")
    .toUpperCase();

  if (carregando) {
    return (
      <div className="layout">
        <Sidebar />
        <main className="detalhes-content">Carregando funcionário...</main>
      </div>
    );
  }

  if (!funcionario) {
    return (
      <div className="layout">
        <Sidebar />
        <main className="detalhes-content">
          <button type="button" className="detalhes-voltar" onClick={() => navigate("/funcionarios")}>
            <ArrowLeft size={17} /> Funcionários
          </button>
          <p className="funcionario-detalhes-erro" role="alert">
            <TriangleAlert size={18} /> {erro || "Funcionário não encontrado."}
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="detalhes-content">
        <button type="button" className="detalhes-voltar" onClick={() => navigate("/funcionarios")}>
          <ArrowLeft size={17} /> Funcionários
        </button>

        {erro && <p className="funcionario-detalhes-erro" role="alert"><TriangleAlert size={18} />{erro}</p>}

        <section className="funcionario-perfil">
          <div className="funcionario-perfil-info">
            <div className="funcionario-avatar-grande">{iniciais}</div>
            <div className="funcionario-perfil-texto">
              <div className="funcionario-nome-status">
                <h1>{funcionario.nome}</h1>
                <span className={`funcionario-status ${funcionario.ativo ? "ativo" : "inativo"}`}>
                  {funcionario.ativo ? "Ativo" : "Inativo"}
                </span>
              </div>
              <p>{funcionario.cargo || "—"} · {funcionario.setor || "—"}</p>
              <span>Matrícula {funcionario.matricula || "—"}</span>
            </div>
          </div>
        </section>

        <section className="detalhes-card">
          <div className="detalhes-card-header">
            <div>
              <div className="detalhes-card-icon"><User size={20} /></div>
              <div><h2>Dados do funcionário</h2><p>Informações cadastradas no banco</p></div>
            </div>
          </div>
          <div className="dados-funcionario-grid">
            <div className="dado-funcionario"><CreditCard size={17} /><div><span>CPF</span><strong>{funcionario.cpf || "—"}</strong></div></div>
            <div className="dado-funcionario"><CalendarDays size={17} /><div><span>Data de nascimento</span><strong>{dataBrasileira(funcionario.data_nascimento)}</strong></div></div>
            <div className="dado-funcionario"><Phone size={17} /><div><span>Telefone</span><strong>{funcionario.telefone || "—"}</strong></div></div>
            <div className="dado-funcionario"><Mail size={17} /><div><span>E-mail</span><strong>{funcionario.email || "—"}</strong></div></div>
            <div className="dado-funcionario"><HardHat size={17} /><div><span>Cargo</span><strong>{funcionario.cargo || "—"}</strong></div></div>
            <div className="dado-funcionario"><Building2 size={17} /><div><span>Setor</span><strong>{funcionario.setor || "—"}</strong></div></div>
            <div className="dado-funcionario"><CalendarDays size={17} /><div><span>Admissão</span><strong>{dataBrasileira(funcionario.data_admissao)}</strong></div></div>
          </div>
        </section>

        <section className="funcionario-registros">
          <div className="funcionario-tabs">
            <button type="button" className={abaAtiva === "epis" ? "funcionario-tab ativo" : "funcionario-tab"} onClick={() => setAbaAtiva("epis")}>
              <HardHat size={16} /> Entregas de EPI <span>{episFuncionario.length}</span>
            </button>
            <button type="button" className={abaAtiva === "treinamentos" ? "funcionario-tab ativo" : "funcionario-tab"} onClick={() => setAbaAtiva("treinamentos")}>
              <GraduationCap size={16} /> Treinamentos
            </button>
            <button type="button" className={abaAtiva === "historico" ? "funcionario-tab ativo" : "funcionario-tab"} onClick={() => setAbaAtiva("historico")}>
              <History size={16} /> Histórico
            </button>
          </div>

          {abaAtiva === "epis" && (
            <div className="funcionario-tab-conteudo">
              <div className="funcionario-tab-titulo"><div><h3>Entregas de EPI</h3><p>Itens conforme os registros de entrega salvos</p></div></div>
              {episFuncionario.length === 0 ? (
                <p className="funcionario-detalhes-vazio">Nenhuma entrega encontrada para este funcionário.</p>
              ) : (
                <div className="funcionario-tabela-container">
                  <table className="funcionario-epis-table">
                    <thead><tr><th>EQUIPAMENTO</th><th>CA</th><th>DATA</th><th>QUANTIDADE</th><th>STATUS</th></tr></thead>
                    <tbody>
                      {episFuncionario.map((item) => (
                        <tr key={item.id}>
                          <td><strong>{item.nome}</strong></td>
                          <td>{item.ca}</td>
                          <td>{dataBrasileira(item.dataEntrega)}</td>
                          <td>{item.quantidade}</td>
                          <td>{item.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {abaAtiva === "treinamentos" && (
            <p className="funcionario-detalhes-vazio">
              O módulo de treinamentos ainda não está integrado ao banco de dados.
            </p>
          )}

          {abaAtiva === "historico" && (
            <div className="funcionario-tab-conteudo">
              <div className="funcionario-tab-titulo"><div><h3>Histórico de entregas</h3><p>Registros armazenados no Supabase</p></div></div>
              {entregasDoFuncionario.length === 0 ? (
                <p className="funcionario-detalhes-vazio">Nenhuma movimentação registrada para este funcionário.</p>
              ) : (
                <div className="historico-funcionario-lista">
                  {entregasDoFuncionario.map((entrega) => (
                    <div className="historico-funcionario-item" key={entrega.id}>
                      <div className="historico-funcionario-icon"><History size={16} /></div>
                      <div className="historico-funcionario-texto">
                        <strong>Entrega de EPI — {entrega.status}</strong>
                        <span>{dataBrasileira(entrega.data_entrega)} · {(entrega.itens || []).map((item) => `${item.quantidade}x ${item.nome}`).join(", ")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
