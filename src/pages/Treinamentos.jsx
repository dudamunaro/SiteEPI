import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Save } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { listarFuncionarios } from "../services/entregas";
import { criarTreinamento, listarTreinamentos } from "../services/integracoes";
import "./Integracoes.css";

function hojeLocal() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
}

function situacaoTreinamento(validade) {
  if (!validade) return { texto: "Sem vencimento", classe: "" };
  const hoje = hojeLocal();
  const dias = Math.floor(
    (new Date(`${validade}T00:00:00`) - new Date(`${hoje}T00:00:00`)) / 86400000
  );
  if (dias < 0) return { texto: "Vencido", classe: "erro" };
  if (dias <= 30) return { texto: "Vence em breve", classe: "aviso" };
  return { texto: "Em dia", classe: "ok" };
}

const inicial = {
  funcionario_id: "",
  nome_curso: "",
  data_realizacao: hojeLocal(),
  data_validade: "",
  instrutor: "",
  entidade: "",
  certificado_url: "",
  observacoes: "",
};

export default function Treinamentos() {
  const [funcionarios, setFuncionarios] = useState([]);
  const [treinamentos, setTreinamentos] = useState([]);
  const [form, setForm] = useState(inicial);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  useEffect(() => {
    let ativo = true;
    Promise.all([listarFuncionarios(), listarTreinamentos()])
      .then(([listaFuncionarios, listaTreinamentos]) => {
        if (ativo) {
          setFuncionarios(listaFuncionarios.filter((funcionario) => funcionario.ativo));
          setTreinamentos(listaTreinamentos);
        }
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

  const treinamentosVencidos = useMemo(
    () => treinamentos.filter((item) => situacaoTreinamento(item.data_validade).texto === "Vencido").length,
    [treinamentos]
  );

  function alterar(event) {
    setForm((atual) => ({ ...atual, [event.target.name]: event.target.value }));
    setErro("");
    setSucesso("");
  }

  async function enviar(event) {
    event.preventDefault();
    setErro("");
    setSucesso("");
    setSalvando(true);
    try {
      await criarTreinamento(form);
      setForm({ ...inicial, data_realizacao: hojeLocal() });
      setSucesso("Treinamento registrado.");
      const dados = await listarTreinamentos();
      setTreinamentos(dados);
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="integracao-main">
        <header className="integracao-header">
          <div>
            <h1>Treinamentos</h1>
            <p>Registre cursos realizados por funcionários e acompanhe as validades.</p>
          </div>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}
        {sucesso && <p className="integracao-sucesso" role="status">{sucesso}</p>}

        <section className="integracao-resumos">
          <div className="integracao-resumo"><span>Registros</span><strong>{carregando ? "…" : erro ? "—" : treinamentos.length}</strong></div>
          <div className="integracao-resumo"><span>Vencidos</span><strong>{carregando ? "…" : erro ? "—" : treinamentosVencidos}</strong></div>
        </section>

        <section className="integracao-card">
          <div className="integracao-card-titulo">
            <h2>Novo registro de treinamento</h2>
            <p>O certificado é opcional; informe um link acessível se já estiver armazenado.</p>
          </div>
          <form className="integracao-form" onSubmit={enviar}>
            <div className="integracao-campo">
              <label htmlFor="treinamento-funcionario">Funcionário *</label>
              <select id="treinamento-funcionario" name="funcionario_id" required value={form.funcionario_id} onChange={alterar}>
                <option value="">{carregando ? "Carregando..." : "Selecione um funcionário ativo"}</option>
                {funcionarios.map((funcionario) => (
                  <option key={funcionario.id} value={funcionario.id}>{funcionario.nome} · Matrícula {funcionario.matricula}</option>
                ))}
              </select>
            </div>
            <div className="integracao-campo">
              <label htmlFor="treinamento-curso">Nome do curso *</label>
              <input id="treinamento-curso" name="nome_curso" required value={form.nome_curso} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="treinamento-realizacao">Data de realização *</label>
              <input id="treinamento-realizacao" name="data_realizacao" type="date" required value={form.data_realizacao} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="treinamento-validade">Data de validade</label>
              <input id="treinamento-validade" name="data_validade" type="date" min={form.data_realizacao} value={form.data_validade} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="treinamento-instrutor">Instrutor</label>
              <input id="treinamento-instrutor" name="instrutor" value={form.instrutor} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="treinamento-entidade">Entidade / empresa</label>
              <input id="treinamento-entidade" name="entidade" value={form.entidade} onChange={alterar} />
            </div>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="treinamento-certificado">Link do certificado</label>
              <input id="treinamento-certificado" name="certificado_url" type="url" placeholder="https://" value={form.certificado_url} onChange={alterar} />
            </div>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="treinamento-observacoes">Observações</label>
              <textarea id="treinamento-observacoes" name="observacoes" value={form.observacoes} onChange={alterar} />
            </div>
            {!carregando && funcionarios.length === 0 && (
              <p className="integracao-alerta integracao-campo-largo">Cadastre funcionários ativos antes de registrar treinamentos.</p>
            )}
            <div className="integracao-form-acoes">
              <button className="integracao-botao" type="submit" disabled={salvando || carregando || funcionarios.length === 0}>
                <GraduationCap size={16} /> {salvando ? "Salvando..." : <><Save size={15} /> Registrar treinamento</>}
              </button>
            </div>
          </form>
        </section>

        <section className="integracao-card">
          <div className="integracao-card-titulo"><h2>Registros salvos</h2></div>
          {carregando ? (
            <p className="integracao-vazio">Carregando treinamentos...</p>
          ) : erro ? (
            <p className="integracao-vazio">Não foi possível consultar os registros de treinamento.</p>
          ) : treinamentos.length === 0 ? (
            <p className="integracao-vazio">Nenhum treinamento registrado no banco.</p>
          ) : (
            <div className="integracao-tabela-scroll">
              <table className="integracao-tabela">
                <thead><tr><th>Funcionário</th><th>Curso</th><th>Realização</th><th>Validade</th><th>Situação</th><th>Certificado</th></tr></thead>
                <tbody>
                  {treinamentos.map((treinamento) => {
                    const situacao = situacaoTreinamento(treinamento.data_validade);
                    return (
                      <tr key={treinamento.id}>
                        <td><strong>{treinamento.funcionario?.nome || "Funcionário removido"}</strong><small>Matrícula {treinamento.funcionario?.matricula || "—"}</small></td>
                        <td><strong>{treinamento.nome_curso}</strong><small>{[treinamento.instrutor, treinamento.entidade].filter(Boolean).join(" · ") || "—"}</small></td>
                        <td>{treinamento.data_realizacao}</td>
                        <td>{treinamento.data_validade || "—"}</td>
                        <td><span className={`integracao-status ${situacao.classe}`}>{situacao.texto}</span></td>
                        <td>{treinamento.certificado_url ? <a className="integracao-link" href={treinamento.certificado_url} target="_blank" rel="noreferrer">Abrir</a> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
