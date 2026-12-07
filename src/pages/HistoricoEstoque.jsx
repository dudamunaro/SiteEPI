import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { listarMovimentacoes } from "../services/integracoes";
import "./Integracoes.css";

function dataBrasileira(valor) {
  if (!valor) return "—";
  const [ano, mes, dia] = valor.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function HistoricoEstoque() {
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    listarMovimentacoes()
      .then((dados) => {
        if (ativo) setMovimentacoes(dados);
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

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return movimentacoes.filter((movimento) => {
      const texto = [
        movimento.epi?.nome || "",
        movimento.epi?.ca || "",
        movimento.fornecedor || "",
        movimento.documento || "",
        movimento.observacoes || "",
      ].join(" ").toLocaleLowerCase("pt-BR");
      return (tipo === "todos" || movimento.tipo === tipo) && texto.includes(termo);
    });
  }, [busca, movimentacoes, tipo]);

  return (
    <div className="layout">
      <Sidebar />
      <main className="integracao-main">
        <header className="integracao-header">
          <div>
            <h1>Histórico de estoque</h1>
            <p>Entradas e saídas registradas no Supabase, incluindo entregas assinadas.</p>
          </div>
          <Link className="integracao-botao-secundario" to="/estoque">
            <ArrowLeft size={16} /> Voltar ao estoque
          </Link>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}

        <section className="integracao-card">
          <div className="integracao-filtros">
            <input
              type="search"
              placeholder="Buscar EPI, CA, fornecedor ou documento..."
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
            />
            <select value={tipo} onChange={(event) => setTipo(event.target.value)}>
              <option value="todos">Todas as movimentações</option>
              <option value="entrada">Entradas</option>
              <option value="saida">Saídas</option>
            </select>
          </div>
          {carregando ? (
            <p className="integracao-vazio">Carregando histórico...</p>
          ) : erro ? (
            <p className="integracao-vazio">Não foi possível consultar o histórico.</p>
          ) : filtradas.length === 0 ? (
            <p className="integracao-vazio">
              {movimentacoes.length ? "Nenhuma movimentação corresponde aos filtros." : "Nenhuma movimentação registrada no banco."}
            </p>
          ) : (
            <div className="integracao-tabela-scroll">
              <table className="integracao-tabela">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Movimentação</th>
                    <th>EPI</th>
                    <th>Quantidade</th>
                    <th>Saldo após</th>
                    <th>Referência</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradas.map((movimento) => (
                    <tr key={movimento.id}>
                      <td>{dataBrasileira(movimento.data_movimentacao)}</td>
                      <td>
                        <span className={`integracao-status ${movimento.tipo === "entrada" ? "ok" : "aviso"}`}>
                          {movimento.tipo === "entrada" ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                          {movimento.tipo === "entrada" ? "Entrada" : "Saída"}
                        </span>
                      </td>
                      <td><strong>{movimento.epi?.nome || "EPI removido"}</strong><small>CA {movimento.epi?.ca || "—"}</small></td>
                      <td>{movimento.quantidade}</td>
                      <td>{movimento.saldo_apos}</td>
                      <td>
                        {movimento.entrega_id ? (
                          <Link className="integracao-link" to="/entregas">Entrega confirmada</Link>
                        ) : (
                          <><strong>{movimento.fornecedor || "Movimentação manual"}</strong><small>{movimento.documento || movimento.observacoes || "—"}</small></>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <p className="integracao-vazio">Exibindo até 500 movimentações mais recentes.</p>
      </main>
    </div>
  );
}
