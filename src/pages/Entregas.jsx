import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  TriangleAlert,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import { gerarComprovanteEntrega, listarEntregas } from "../services/entregas";
import "./Entregas.css";

function dataBrasileira(data) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function Entregas() {
  const navigate = useNavigate();
  const [entregas, setEntregas] = useState([]);
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("Todos");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let ativo = true;

    listarEntregas()
      .then((dados) => {
        if (ativo) setEntregas(dados);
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

  const pendentes = entregas.filter((entrega) => entrega.status === "Pendente").length;
  const confirmadas = entregas.filter((entrega) => entrega.status === "Confirmada").length;
  const filtradas = useMemo(() => {
    const texto = busca.toLocaleLowerCase("pt-BR");
    return entregas.filter((entrega) => {
      const funcionario = entrega.funcionario || {};
      const itens = Array.isArray(entrega.itens) ? entrega.itens : [];
      const correspondeBusca = [
        funcionario.nome,
        funcionario.matricula,
        ...itens.flatMap((item) => [item.nome, item.ca]),
      ].some((valor) => String(valor || "").toLocaleLowerCase("pt-BR").includes(texto));
      return correspondeBusca && (status === "Todos" || entrega.status === status);
    });
  }, [busca, entregas, status]);

  async function copiarLink(token) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/confirmar-entrega/${token}`);
      setAviso("Link copiado. Envie-o ao destinatário.");
      setErro("");
    } catch {
      setErro("Não foi possível copiar o link. Abra a entrega para copiar o endereço manualmente.");
      setAviso("");
    }
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="entregas-content">
        <header className="entregas-header">
          <div>
            <h1>Entregas</h1>
            <p>Gerencie as entregas e os comprovantes dos funcionários</p>
          </div>
          <div className="entregas-acoes">
            <button type="button" className="entregas-fichas" onClick={() => navigate("/fichas")}>
              <FileText size={19} /> Fichas de EPI
            </button>
            <button type="button" className="nova-entrega" onClick={() => navigate("/entregas/nova")}>
              <Plus size={19} /> Nova entrega
            </button>
          </div>
        </header>

        <section className="entregas-resumo">
          <div className="entregas-resumo-card">
            <div className="entregas-resumo-icon roxo"><PackageCheck size={23} /></div>
            <div><span>Total de entregas</span><strong>{carregando ? "…" : erro ? "—" : entregas.length}</strong><small>registros realizados</small></div>
          </div>
          <div className="entregas-resumo-card">
            <div className="entregas-resumo-icon verde"><Clock size={23} /></div>
            <div><span>Aguardando confirmação</span><strong>{carregando ? "…" : erro ? "—" : pendentes}</strong><small>links ainda pendentes</small></div>
          </div>
          <div className="entregas-resumo-card">
            <div className="entregas-resumo-icon azul"><RotateCcw size={23} /></div>
            <div><span>Confirmadas</span><strong>{carregando ? "…" : erro ? "—" : confirmadas}</strong><small>recebimentos assinados</small></div>
          </div>
        </section>

        <section className="entregas-card">
          <div className="entregas-filtros">
            <div className="entregas-busca">
              <Search size={18} />
              <input type="text" placeholder="Buscar por funcionário, EPI, matrícula ou CA..."
                value={busca} onChange={(event) => setBusca(event.target.value)} />
            </div>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="Todos">Todos os status</option>
              <option value="Pendente">Aguardando confirmação</option>
              <option value="Confirmada">Confirmada</option>
            </select>
          </div>

          {erro && <div className="entregas-feedback erro"><TriangleAlert size={17} />{erro}</div>}
          {aviso && <div className="entregas-feedback sucesso"><CheckCircle2 size={17} />{aviso}</div>}

          <div className="entregas-tabela-container">
            <table className="entregas-table">
              <thead>
                <tr><th>FUNCIONÁRIO</th><th>EQUIPAMENTOS</th><th>ENTREGA</th><th>QUANTIDADE</th><th>STATUS</th><th>AÇÕES</th></tr>
              </thead>
              <tbody>
                {filtradas.map((entrega) => {
                  const funcionario = entrega.funcionario || {};
                  const itens = Array.isArray(entrega.itens) ? entrega.itens : [];
                  const quantidade = itens.reduce((total, item) => total + Number(item.quantidade || 0), 0);
                  const previsoesTroca = itens
                    .filter((item) => item.data_troca)
                    .map((item) => `${item.nome}: ${dataBrasileira(item.data_troca)}`)
                    .join(" · ");
                  const iniciais = (funcionario.nome || "?").split(/\s+/).slice(0, 2).map((parte) => parte[0]).join("");
                  const confirmada = entrega.status === "Confirmada";
                  return (
                    <tr key={entrega.id}>
                      <td><div className="entrega-funcionario"><div className="entrega-avatar">{iniciais}</div><div><strong>{funcionario.nome}</strong><span>Matrícula {funcionario.matricula || "—"}</span></div></div></td>
                      <td>
                        <div className="entrega-epi">
                          <strong>{itens.map((item) => item.nome).join(", ")}</strong>
                          <span>{itens.map((item) => `CA ${item.ca}`).join(" · ")}</span>
                          {previsoesTroca && <span>Troca prevista: {previsoesTroca}</span>}
                        </div>
                      </td>
                      <td>{dataBrasileira(entrega.data_entrega)}</td>
                      <td>{quantidade}</td>
                      <td><span className={`entrega-status ${confirmada ? "devolvido" : "posse"}`}>
                        {confirmada ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                        {confirmada ? "Confirmada" : "Pendente"}
                      </span></td>
                      <td>
                        {confirmada ? (
                          <button type="button" className="entrega-acao" title="Baixar comprovante PDF"
                            onClick={() => gerarComprovanteEntrega(entrega)}><FileText size={16} /></button>
                        ) : (
                          <button type="button" className="entrega-acao" title="Copiar link de confirmação"
                            onClick={() => copiarLink(entrega.token)}><Copy size={16} /></button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!carregando && filtradas.length === 0 && (
            <div className="entregas-vazio">
              <PackageCheck size={38} />
              <strong>{erro ? "Não foi possível exibir as entregas" : "Nenhuma entrega encontrada"}</strong>
              <span>{erro ? "Verifique sua conexão e as configurações do Supabase." : "Crie uma nova entrega ou altere os filtros."}</span>
            </div>
          )}
          {carregando && <div className="entregas-carregando">Carregando entregas...</div>}
          <div className="entregas-footer">{erro ? "Dados indisponíveis" : `Mostrando ${filtradas.length} de ${entregas.length} entregas`}</div>
        </section>
      </main>
    </div>
  );
}
