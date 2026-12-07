import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, PackagePlus, Save } from "lucide-react";
import Sidebar from "../components/Sidebar";
import {
  buscarCatalogoEpiReferencia,
  listarEpis,
  registrarMovimentacao,
} from "../services/integracoes";
import "./Integracoes.css";

const ITENS_CATALOGO_POR_PAGINA = 20;

function hojeLocal() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
}

export default function EntradaEstoque() {
  const [epis, setEpis] = useState([]);
  const [form, setForm] = useState({
    epi_id: "",
    quantidade: "1",
    vida_util_dias: "",
    data_movimentacao: hojeLocal(),
    fornecedor: "",
    documento: "",
    observacoes: "",
  });
  const [carregando, setCarregando] = useState(true);
  const [erroEpis, setErroEpis] = useState("");
  const [catalogo, setCatalogo] = useState([]);
  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [paginaCatalogo, setPaginaCatalogo] = useState(0);
  const [totalCatalogo, setTotalCatalogo] = useState(0);
  const [catalogoCarregando, setCatalogoCarregando] = useState(true);
  const [catalogoErro, setCatalogoErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  async function carregarEpis() {
    setErro("");
    setErroEpis("");
    setCarregando(true);
    try {
      setEpis((await listarEpis({ somenteAtivos: true })));
    } catch (error) {
      setErro(error.message);
      setErroEpis(error.message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let ativo = true;
    listarEpis({ somenteAtivos: true })
      .then((dados) => {
        if (ativo) {
          setEpis(dados);
          setErroEpis("");
        }
      })
      .catch((error) => {
        if (ativo) {
          setErro(error.message);
          setErroEpis(error.message);
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    const timer = window.setTimeout(() => {
      setCatalogoCarregando(true);
      setCatalogoErro("");
      buscarCatalogoEpiReferencia({
        busca: buscaCatalogo.trim(),
        limite: ITENS_CATALOGO_POR_PAGINA,
        offset: paginaCatalogo * ITENS_CATALOGO_POR_PAGINA,
      })
        .then((resultado) => {
          if (ativo) {
            setCatalogo(resultado.items);
            setTotalCatalogo(resultado.total);
          }
        })
        .catch((error) => {
          if (ativo) setCatalogoErro(error.message);
        })
        .finally(() => {
          if (ativo) setCatalogoCarregando(false);
        });
    }, 200);

    return () => {
      ativo = false;
      window.clearTimeout(timer);
    };
  }, [buscaCatalogo, paginaCatalogo]);

  const epiSelecionado = epis.find((epi) => epi.id === form.epi_id);
  const paginasCatalogo = Math.max(
    1,
    Math.ceil(totalCatalogo / ITENS_CATALOGO_POR_PAGINA)
  );

  function alterar(event) {
    const { name, value } = event.target;
    if (name === "epi_id") {
      const epi = epis.find((item) => item.id === value);
      setForm((atual) => ({
        ...atual,
        epi_id: value,
        vida_util_dias: epi?.vida_util_dias ? String(epi.vida_util_dias) : "",
      }));
    } else {
      setForm((atual) => ({ ...atual, [name]: value }));
    }
    setErro("");
    setSucesso("");
  }

  function selecionarEpi(epi) {
    setForm((atual) => ({ ...atual, epi_id: epi.id }));
    setErro("");
    setSucesso("");
  }

  async function enviar(event) {
    event.preventDefault();
    setErro("");
    setSucesso("");
    setSalvando(true);
    try {
      const resultado = await registrarMovimentacao({ ...form, tipo: "entrada" });
      setSucesso(`Entrada registrada. Novo saldo: ${resultado.saldo} ${epiSelecionado?.unidade || "unidade(s)"}.`);
      setForm((atual) => ({
        ...atual,
        quantidade: "1",
        fornecedor: "",
        documento: "",
        observacoes: "",
      }));
      await carregarEpis();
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
            <h1>Registrar entrada</h1>
            <p>As entradas atualizam o saldo e ficam no histórico do banco.</p>
          </div>
          <Link className="integracao-botao-secundario" to="/estoque">
            <ArrowLeft size={16} /> Voltar ao estoque
          </Link>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}
        {sucesso && <p className="integracao-sucesso" role="status">{sucesso}</p>}

        <section className="integracao-card">
          <form className="integracao-form" onSubmit={enviar}>
            <div className="integracao-campo">
              <label htmlFor="entrada-epi">EPI *</label>
              <select id="entrada-epi" name="epi_id" required value={form.epi_id} onChange={alterar} disabled={carregando || !!erroEpis || epis.length === 0}>
                <option value="">{carregando ? "Carregando EPIs..." : "Selecione um EPI ativo"}</option>
                {epis.map((epi) => (
                  <option key={epi.id} value={epi.id}>CA {epi.ca || "—"} · {epi.nome}</option>
                ))}
              </select>
              {epiSelecionado && <small>Saldo atual: {epiSelecionado.quantidade} {epiSelecionado.unidade}</small>}
            </div>
            <div className="integracao-campo">
              <label htmlFor="entrada-quantidade">Quantidade *</label>
              <input id="entrada-quantidade" name="quantidade" type="number" min="1" step="1" required value={form.quantidade} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="entrada-vida-util">Vida útil para troca (dias)</label>
              <input
                id="entrada-vida-util"
                name="vida_util_dias"
                type="number"
                min="1"
                max="36500"
                step="1"
                value={form.vida_util_dias}
                onChange={alterar}
                placeholder="Ex.: 30"
              />
              <small>Usada para calcular a data de troca após a confirmação. Deixe vazio para não calcular troca automática.</small>
            </div>
            <section className="integracao-card integracao-campo-largo" aria-labelledby="entrada-catalogo-titulo">
              <div className="integracao-card-titulo">
                <h2 id="entrada-catalogo-titulo">
                  Catálogo de referência
                  {catalogoCarregando
                    ? ""
                    : catalogoErro
                      ? ""
                      : ` · ${totalCatalogo.toLocaleString("pt-BR")} CAs`}
                </h2>
                <p>Consulte o CA e selecione um EPI já cadastrado pela empresa. Para CAs novos, cadastre o EPI antes de registrar a entrada.</p>
              </div>
              <div className="integracao-filtros">
                <input
                  type="search"
                  placeholder="Buscar por número do CA ou descrição..."
                  value={buscaCatalogo}
                  onChange={(event) => {
                    setBuscaCatalogo(event.target.value);
                    setPaginaCatalogo(0);
                  }}
                />
                <button
                  className="integracao-botao-secundario"
                  type="button"
                  onClick={carregarEpis}
                  disabled={carregando}
                >
                  Atualizar EPIs
                </button>
              </div>
              {catalogoErro && (
                <p className="integracao-alerta integracao-campo-largo" role="alert">{catalogoErro}</p>
              )}
              {catalogoCarregando ? (
                <p className="integracao-vazio">Carregando catálogo de referência...</p>
              ) : catalogoErro ? (
                <p className="integracao-vazio">Não foi possível consultar os CAs.</p>
              ) : catalogo.length === 0 ? (
                <p className="integracao-vazio">Nenhum CA corresponde à busca.</p>
              ) : (
                <div className="integracao-tabela-scroll">
                  <table className="integracao-tabela">
                    <thead>
                      <tr><th>CA</th><th>Descrição de referência</th><th>Cadastro da empresa</th><th>Ação</th></tr>
                    </thead>
                    <tbody>
                      {catalogo.map((item) => {
                        const epiEmpresa = epis.find(
                          (epi) => String(epi.ca || "") === item.ca
                        );
                        const descricoes = Array.isArray(item.descricoes)
                          ? item.descricoes
                          : [];
                        const nomeParaCadastro = descricoes[0] || `EPI CA ${item.ca}`;

                        return (
                          <tr key={item.ca}>
                            <td><strong>CA {item.ca}</strong></td>
                            <td>
                              {descricoes.map((descricao) => (
                                <span className="integracao-descricao" key={descricao}>{descricao}</span>
                              ))}
                            </td>
                            <td>
                              {erroEpis
                                ? "Estoque protegido; entre no sistema"
                                : epiEmpresa
                                  ? `${epiEmpresa.nome} · saldo ${epiEmpresa.quantidade} ${epiEmpresa.unidade}`
                                  : "Ainda não cadastrado"}
                            </td>
                            <td>
                              {erroEpis ? (
                                <span>Login necessário</span>
                              ) : epiEmpresa ? (
                                <button
                                  className="integracao-link"
                                  type="button"
                                  onClick={() => selecionarEpi(epiEmpresa)}
                                >
                                  Selecionar
                                </button>
                              ) : (
                                <Link
                                  className="integracao-link"
                                  to={`/epis/novo?ca=${encodeURIComponent(item.ca)}&nome=${encodeURIComponent(nomeParaCadastro)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Cadastrar EPI
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {!catalogoErro && totalCatalogo > 0 && (
                <div className="integracao-paginacao">
                  <span>Página {paginaCatalogo + 1} de {paginasCatalogo}</span>
                  <div>
                    <button
                      className="integracao-botao-secundario"
                      type="button"
                      disabled={catalogoCarregando || paginaCatalogo === 0}
                      onClick={() => setPaginaCatalogo((pagina) => Math.max(0, pagina - 1))}
                    >
                      Anterior
                    </button>
                    <button
                      className="integracao-botao-secundario"
                      type="button"
                      disabled={catalogoCarregando || paginaCatalogo + 1 >= paginasCatalogo}
                      onClick={() => setPaginaCatalogo((pagina) => Math.min(paginasCatalogo - 1, pagina + 1))}
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              )}
            </section>
            <div className="integracao-campo">
              <label htmlFor="entrada-data">Data da entrada *</label>
              <input id="entrada-data" name="data_movimentacao" type="date" required value={form.data_movimentacao} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="entrada-fornecedor">Fornecedor</label>
              <input id="entrada-fornecedor" name="fornecedor" value={form.fornecedor} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="entrada-documento">Documento / nota</label>
              <input id="entrada-documento" name="documento" value={form.documento} onChange={alterar} />
            </div>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="entrada-observacoes">Observações</label>
              <textarea id="entrada-observacoes" name="observacoes" value={form.observacoes} onChange={alterar} />
            </div>
            {!carregando && !erroEpis && epis.length === 0 && (
              <p className="integracao-alerta integracao-campo-largo">Não há EPIs cadastrados pela empresa. Use “Cadastrar EPI” no catálogo acima, depois atualize a lista e registre a entrada.</p>
            )}
            <div className="integracao-form-acoes">
              <button className="integracao-botao" type="submit" disabled={salvando || carregando || epis.length === 0}>
                <PackagePlus size={16} /> {salvando ? "Registrando..." : <><Save size={15} /> Registrar entrada</>}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
