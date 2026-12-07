import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, PackagePlus } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { listarEpis } from "../services/integracoes";
import "./Integracoes.css";

export default function Estoque() {
  const [epis, setEpis] = useState([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    listarEpis()
      .then((dados) => {
        if (ativo) setEpis(dados);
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

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return epis;
    return epis.filter((epi) =>
      [epi.nome, epi.ca || "", epi.categoria]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(termo)
    );
  }, [busca, epis]);

  const totalUnidades = epis.reduce((total, epi) => total + epi.quantidade, 0);
  const itensBaixos = epis.filter(
    (epi) => epi.ativo && epi.quantidade <= epi.estoque_minimo
  ).length;
  const zerados = epis.filter((epi) => epi.ativo && epi.quantidade === 0).length;
  const valor = (numero) => carregando ? "…" : erro ? "—" : numero;

  return (
    <div className="layout">
      <Sidebar />
      <main className="integracao-main">
        <header className="integracao-header">
          <div>
            <h1>Estoque</h1>
            <p>Saldos atualizados a partir das movimentações registradas.</p>
          </div>
          <div className="integracao-acoes">
            <Link className="integracao-botao-secundario" to="/estoque/historico">
              <ClipboardList size={16} /> Histórico
            </Link>
            <Link className="integracao-botao" to="/estoque/entrada">
              <PackagePlus size={16} /> Registrar entrada
            </Link>
          </div>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}

        <section className="integracao-resumos">
          <div className="integracao-resumo">
            <span>Tipos de EPI</span>
            <strong>{valor(epis.length)}</strong>
          </div>
          <div className="integracao-resumo">
            <span>Unidades em estoque</span>
            <strong>{valor(totalUnidades)}</strong>
          </div>
          <div className="integracao-resumo">
            <span>Abaixo do mínimo</span>
            <strong>{valor(itensBaixos)}</strong>
          </div>
          <div className="integracao-resumo">
            <span>EPIs ativos zerados</span>
            <strong>{valor(zerados)}</strong>
          </div>
        </section>

        <section className="integracao-card">
          <div className="integracao-filtros">
            <input
              type="search"
              placeholder="Buscar por EPI, categoria ou CA..."
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
            />
          </div>
          {carregando ? (
            <p className="integracao-vazio">Carregando saldos...</p>
          ) : erro ? (
            <p className="integracao-vazio">Não foi possível consultar os saldos de estoque.</p>
          ) : filtrados.length === 0 ? (
            <p className="integracao-vazio">
              {epis.length ? "Nenhum EPI corresponde à busca." : "Cadastre EPIs para iniciar o controle de estoque."}
            </p>
          ) : (
            <div className="integracao-tabela-scroll">
              <table className="integracao-tabela">
                <thead>
                  <tr>
                    <th>EPI</th>
                    <th>CA</th>
                    <th>Saldo</th>
                    <th>Estoque mínimo</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((epi) => {
                    const baixo = epi.quantidade <= epi.estoque_minimo;
                    const status = epi.quantidade === 0 ? "Zerado" : baixo ? "Baixo" : "Normal";
                    const classe = epi.quantidade === 0 ? "erro" : baixo ? "aviso" : "ok";
                    return (
                      <tr key={epi.id}>
                        <td><strong>{epi.nome}</strong><small>{epi.categoria}{!epi.ativo ? " · inativo" : ""}</small></td>
                        <td>{epi.ca || "—"}</td>
                        <td><strong>{epi.quantidade} {epi.unidade}</strong></td>
                        <td>{epi.estoque_minimo} {epi.unidade}</td>
                        <td><span className={`integracao-status ${classe}`}>{status}</span></td>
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
