import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileText, TriangleAlert } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { gerarComprovanteEntrega, listarEntregas } from "../services/entregas";
import "./FichasEPI.css";

function dataBrasileira(data) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function FichasEPI() {
  const navigate = useNavigate();
  const [entregas, setEntregas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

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

  const ordenadas = useMemo(
    () => [...entregas].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    [entregas]
  );

  function baixar(entrega) {
    try {
      gerarComprovanteEntrega(entrega);
    } catch (error) {
      setErro(`Não foi possível gerar o comprovante: ${error.message}`);
    }
  }

  return (
    <div className="fichas-layout">
      <Sidebar />
      <main className="fichas-content">
        <button type="button" className="fichas-voltar" onClick={() => navigate("/entregas")}>
          <ArrowLeft size={16} /> Voltar às entregas
        </button>
        <header className="fichas-header">
          <h1>Comprovantes de entrega</h1>
          <p>Registros carregados do banco de dados.</p>
        </header>

        {erro && <p className="fichas-feedback erro" role="alert"><TriangleAlert size={17} />{erro}</p>}
        {carregando && <p className="fichas-vazio">Carregando entregas...</p>}
        {!carregando && ordenadas.length === 0 && (
          <p className="fichas-vazio">
            {erro ? "Não foi possível consultar os comprovantes." : "Nenhuma entrega registrada no banco de dados."}
          </p>
        )}

        <div className="fichas-registros">
          {ordenadas.map((entrega) => {
            const confirmada = entrega.status === "Confirmada";
            const itens = Array.isArray(entrega.itens) ? entrega.itens : [];
            return (
              <article className="fichas-registro" key={entrega.id}>
                <div className="fichas-registro-dados">
                  <div className="fichas-registro-titulo">
                    <FileText size={19} />
                    <strong>{entrega.funcionario?.nome || "Funcionário sem nome"}</strong>
                    <span className={`fichas-status ${confirmada ? "confirmada" : "pendente"}`}>
                      {entrega.status}
                    </span>
                  </div>
                  <span>Matrícula {entrega.funcionario?.matricula || "—"} · {dataBrasileira(entrega.data_entrega)}</span>
                  <p>{itens.map((item) => `${item.quantidade}x ${item.nome} (CA ${item.ca})`).join(" · ")}</p>
                </div>
                <button type="button" className="fichas-baixar" disabled={!confirmada} onClick={() => baixar(entrega)}>
                  <Download size={16} />
                  {confirmada ? "Baixar PDF" : "Aguardando assinatura"}
                </button>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
