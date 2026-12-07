import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Sidebar from "../components/Sidebar";
import {
  alterarStatusEpi,
  buscarCatalogoEpiReferencia,
  listarEpis,
} from "../services/integracoes";
import "./Integracoes.css";

const ITENS_POR_PAGINA = 50;

export default function EPIs() {
  const [aba, setAba] = useState("referencia");
  const [epis, setEpis] = useState([]);
  const [buscaEpis, setBuscaEpis] = useState("");
  const [carregandoEpis, setCarregandoEpis] = useState(true);
  const [erroEpis, setErroEpis] = useState("");
  const [catalogo, setCatalogo] = useState([]);
  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [pagina, setPagina] = useState(0);
  const [totalCatalogo, setTotalCatalogo] = useState(0);
  const [carregandoCatalogo, setCarregandoCatalogo] = useState(true);
  const [erroCatalogo, setErroCatalogo] = useState("");

  useEffect(() => {
    let ativo = true;
    listarEpis()
      .then((dados) => {
        if (ativo) setEpis(dados);
      })
      .catch((error) => {
        if (ativo) setErroEpis(error.message);
      })
      .finally(() => {
        if (ativo) setCarregandoEpis(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    const timer = window.setTimeout(() => {
      setCarregandoCatalogo(true);
      setErroCatalogo("");
      buscarCatalogoEpiReferencia({
        busca: buscaCatalogo.trim(),
        limite: ITENS_POR_PAGINA,
        offset: pagina * ITENS_POR_PAGINA,
      })
        .then((resultado) => {
          if (ativo) {
            setCatalogo(resultado.items);
            setTotalCatalogo(resultado.total);
          }
        })
        .catch((error) => {
          if (ativo) setErroCatalogo(error.message);
        })
        .finally(() => {
          if (ativo) setCarregandoCatalogo(false);
        });
    }, 200);

    return () => {
      ativo = false;
      window.clearTimeout(timer);
    };
  }, [buscaCatalogo, pagina]);

  const episFiltrados = useMemo(() => {
    const termo = buscaEpis.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return epis;
    return epis.filter((epi) =>
      [epi.nome, epi.categoria, epi.ca || ""]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(termo)
    );
  }, [buscaEpis, epis]);

  async function alternarStatus(epi) {
    setErroEpis("");
    try {
      await alterarStatusEpi(epi.id, !epi.ativo);
      setEpis((atuais) =>
        atuais.map((item) =>
          item.id === epi.id ? { ...item, ativo: !epi.ativo } : item
        )
      );
    } catch (error) {
      setErroEpis(error.message);
    }
  }

  const ativos = epis.filter((epi) => epi.ativo).length;
  const estoqueBaixo = epis.filter(
    (epi) => epi.ativo && epi.quantidade <= epi.estoque_minimo
  ).length;
  const paginas = Math.max(1, Math.ceil(totalCatalogo / ITENS_POR_PAGINA));

  return (
    <div className="layout">
      <Sidebar />
      <main className="integracao-main">
        <header className="integracao-header">
          <div>
            <h1>EPIs</h1>
            <p>Consulte o catálogo de CA e os equipamentos vinculados ao estoque da sua empresa.</p>
          </div>
          {aba === "empresa" && (
            <Link className="integracao-botao" to="/epis/novo">
              <Plus size={17} /> Cadastrar EPI
            </Link>
          )}
        </header>

        <nav className="integracao-tabs" aria-label="Catálogo de EPIs">
          <button
            type="button"
            className={aba === "referencia" ? "integracao-tab ativo" : "integracao-tab"}
            aria-pressed={aba === "referencia"}
            onClick={() => setAba("referencia")}
          >
            Catálogo de referência
            <span>{carregandoCatalogo ? "…" : erroCatalogo ? "—" : totalCatalogo.toLocaleString("pt-BR")}</span>
          </button>
          <button
            type="button"
            className={aba === "empresa" ? "integracao-tab ativo" : "integracao-tab"}
            aria-pressed={aba === "empresa"}
            onClick={() => setAba("empresa")}
          >
            EPIs da empresa
            <span>{carregandoEpis ? "…" : erroEpis ? "—" : epis.length}</span>
          </button>
        </nav>

        {aba === "referencia" ? (
          <>
            <p className="integracao-nota">
              Catálogo técnico de certificados de aprovação; não representa saldo, compras ou estoque da empresa.
            </p>
            {erroCatalogo && <p className="integracao-alerta" role="alert">{erroCatalogo}</p>}
            <section className="integracao-card">
              <div className="integracao-filtros">
                <input
                  type="search"
                  placeholder="Buscar por número do CA ou descrição do EPI..."
                  value={buscaCatalogo}
                  onChange={(event) => {
                    setBuscaCatalogo(event.target.value);
                    setPagina(0);
                  }}
                />
              </div>
              {carregandoCatalogo ? (
                <p className="integracao-vazio">Consultando o catálogo no banco...</p>
              ) : erroCatalogo ? (
                <p className="integracao-vazio">Não foi possível consultar os CAs.</p>
              ) : catalogo.length === 0 ? (
                <p className="integracao-vazio">Nenhum CA corresponde à busca.</p>
              ) : (
                <div className="integracao-tabela-scroll">
                  <table className="integracao-tabela">
                    <thead><tr><th>CA</th><th>Descrição registrada</th><th>Cadastro da empresa</th></tr></thead>
                    <tbody>
                      {catalogo.map((item) => (
                        <tr key={item.ca}>
                          <td><strong>CA {item.ca}</strong></td>
                          <td>
                            {(item.descricoes || []).map((descricao) => (
                              <span className="integracao-descricao" key={descricao}>{descricao}</span>
                            ))}
                          </td>
                          <td>
                            {(item.descricoes || []).map((descricao) => (
                              <Link
                                className="integracao-link"
                                key={`${item.ca}-${descricao}`}
                                to={`/epis/novo?ca=${encodeURIComponent(item.ca)}&nome=${encodeURIComponent(descricao)}`}
                              >
                                Cadastrar na empresa
                              </Link>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {!erroCatalogo && totalCatalogo > 0 && (
                <div className="integracao-paginacao">
                  <span>
                    {totalCatalogo.toLocaleString("pt-BR")} CAs · Página {pagina + 1} de {paginas}
                  </span>
                  <div>
                    <button
                      type="button"
                      className="integracao-botao-secundario"
                      disabled={carregandoCatalogo || pagina === 0}
                      onClick={() => setPagina((atual) => Math.max(0, atual - 1))}
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      className="integracao-botao-secundario"
                      disabled={carregandoCatalogo || pagina + 1 >= paginas}
                      onClick={() => setPagina((atual) => Math.min(paginas - 1, atual + 1))}
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            {erroEpis && <p className="integracao-alerta" role="alert">{erroEpis}</p>}
            <section className="integracao-resumos">
              <div className="integracao-resumo">
                <span>EPIs cadastrados</span>
                <strong>{carregandoEpis ? "…" : erroEpis ? "—" : epis.length}</strong>
              </div>
              <div className="integracao-resumo">
                <span>Ativos</span>
                <strong>{carregandoEpis ? "…" : erroEpis ? "—" : ativos}</strong>
              </div>
              <div className="integracao-resumo">
                <span>Abaixo do estoque mínimo</span>
                <strong>{carregandoEpis ? "…" : erroEpis ? "—" : estoqueBaixo}</strong>
              </div>
            </section>

            <section className="integracao-card">
              <div className="integracao-filtros">
                <input
                  type="search"
                  placeholder="Buscar por EPI, categoria ou CA..."
                  value={buscaEpis}
                  onChange={(event) => setBuscaEpis(event.target.value)}
                />
              </div>
              {carregandoEpis ? (
                <p className="integracao-vazio">Carregando EPIs da empresa...</p>
              ) : erroEpis ? (
                <p className="integracao-vazio">Não foi possível consultar os EPIs da empresa.</p>
              ) : episFiltrados.length === 0 ? (
                <p className="integracao-vazio">
                  {epis.length ? "Nenhum EPI corresponde à busca." : "Nenhum EPI cadastrado para o estoque da empresa."}
                </p>
              ) : (
                <div className="integracao-tabela-scroll">
                  <table className="integracao-tabela">
                    <thead><tr><th>EPI</th><th>Categoria</th><th>CA</th><th>Estoque</th><th>Status</th><th>Ação</th></tr></thead>
                    <tbody>
                      {episFiltrados.map((epi) => (
                        <tr key={epi.id}>
                          <td><strong>{epi.nome}</strong><small>{epi.descricao || "—"}</small></td>
                          <td>{epi.categoria}</td>
                          <td>{epi.ca || "—"}</td>
                          <td>{epi.quantidade} {epi.unidade}</td>
                          <td><span className={`integracao-status ${epi.ativo ? "ok" : ""}`}>{epi.ativo ? "Ativo" : "Inativo"}</span></td>
                          <td>
                            <button className="integracao-link" type="button" onClick={() => alternarStatus(epi)}>
                              {epi.ativo ? "Inativar" : "Ativar"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
