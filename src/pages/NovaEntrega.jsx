import { useEffect, useMemo, useState } from "react";

import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";

import {

  ArrowLeft,

  User,

  HardHat,

  Plus,

  Trash2,

  CalendarDays,

  ClipboardCheck,
  FileText,
  ShieldCheck,

  TriangleAlert,

  CheckCircle2,
  Link2,
  Copy,

} from "lucide-react";

import "./NovaEntrega.css";

import { carregarFuncionariosAtivos, criarEntrega } from "../services/entregas";
import {
  buscarCatalogoEpiReferencia,
  listarEpis,
} from "../services/integracoes";

const ITENS_CATALOGO_POR_PAGINA = 20;
const UUID_EPI_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function calcularDataTroca(data, dias) {
  const quantidadeDias = Number(dias);
  if (!data || !Number.isSafeInteger(quantidadeDias) || quantidadeDias < 1) return null;

  const [ano, mes, dia] = data.split("-").map(Number);
  const dataCalculada = new Date(Date.UTC(ano, mes - 1, dia + quantidadeDias));
  return dataCalculada.toISOString().slice(0, 10);
}

function formatarData(data) {
  if (!data) return "";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

function NovaEntrega() {

  const navigate = useNavigate();

  /* =====================================================

     ESTADOS

  ===================================================== */

  const [funcionarios, setFuncionarios] = useState([]);
  const [funcionariosCarregando, setFuncionariosCarregando] = useState(true);
  const [epis, setEpis] = useState([]);
  const [episCarregando, setEpisCarregando] = useState(true);
  const [erroEpis, setErroEpis] = useState("");
  const [catalogo, setCatalogo] = useState([]);
  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [paginaCatalogo, setPaginaCatalogo] = useState(0);
  const [totalCatalogo, setTotalCatalogo] = useState(0);
  const [catalogoCarregando, setCatalogoCarregando] = useState(true);
  const [catalogoErro, setCatalogoErro] = useState("");
  const [funcionarioId, setFuncionarioId] =

    useState("");

  const [epiId, setEpiId] = useState("");

  const [quantidade, setQuantidade] =

    useState("1");

  const [itens, setItens] = useState([]);

  const [dataEntrega, setDataEntrega] = useState(() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  });

  const [motivo, setMotivo] =

    useState("Primeira entrega");

  const [observacoes, setObservacoes] =

    useState("");

  const [termoAceito, setTermoAceito] =

    useState(false);

  const [mensagemErro, setMensagemErro] =

    useState("");
  const [linkGerado, setLinkGerado] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);

  useEffect(() => {
    let ativo = true;

    Promise.all([
      carregarFuncionariosAtivos(),
      listarEpis({ somenteAtivos: true }),
    ])
      .then(([dadosFuncionarios, dadosEpis]) => {
        if (ativo) {
          setFuncionarios(dadosFuncionarios);
          setEpis(dadosEpis);
          setErroEpis("");
        }
      })
      .catch((error) => {
        if (ativo) {
          setMensagemErro(error.message);
          setErroEpis(error.message);
        }
      })
      .finally(() => {
        if (ativo) {
          setFuncionariosCarregando(false);
          setEpisCarregando(false);
        }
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

  /* =====================================================

     FUNCIONÁRIO SELECIONADO

  ===================================================== */

  const funcionarioSelecionado =

    useMemo(() => {

      return funcionarios.find(

        (funcionario) =>

          String(funcionario.id) === funcionarioId

      );

    }, [funcionarioId, funcionarios]);

  const epiSelecionado = useMemo(
    () => epis.find((epi) => epi.id === epiId),
    [epis, epiId]
  );
  const episComSaldo = useMemo(
    () => epis.filter((epi) => epi.quantidade > 0),
    [epis]
  );
  const paginasCatalogo = Math.max(
    1,
    Math.ceil(totalCatalogo / ITENS_CATALOGO_POR_PAGINA)
  );

  /* =====================================================

     TOTAL DE UNIDADES

  ===================================================== */

  const totalUnidades =

    itens.reduce(

      (total, item) =>

        total + item.quantidade,

      0

    );

  /* =====================================================

     ADICIONAR EPI

  ===================================================== */

  function adicionarEPI(epiParaAdicionar = epiSelecionado) {

    setMensagemErro("");

    if (!epiParaAdicionar) {
      setMensagemErro("Selecione um EPI cadastrado no catálogo.");

      return;

    }

    if (epiParaAdicionar.quantidade < 1) {
      setMensagemErro("Este EPI não possui saldo disponível para entrega.");
      return;
    }

    const numero = Number(quantidade);

    if (!Number.isInteger(numero) || numero < 1) {

      setMensagemErro("Informe uma quantidade inteira maior que zero.");

      return;
    }

    const quantidadeAtual = itens
      .filter((item) => item.id === epiParaAdicionar.id)
      .reduce((total, item) => total + item.quantidade, 0);

    if (quantidadeAtual + numero > epiParaAdicionar.quantidade) {
      setMensagemErro(`Saldo insuficiente. Disponível: ${Math.max(0, epiParaAdicionar.quantidade - quantidadeAtual)} ${epiParaAdicionar.unidade}.`);
      return;
    }

    setItens((anteriores) => {

      const existente = anteriores.find((item) => item.id === epiParaAdicionar.id);

      if (existente) {

        return anteriores.map((item) => item.id === epiParaAdicionar.id

          ? { ...item, quantidade: item.quantidade + numero } : item);

      }

      return [...anteriores, { ...epiParaAdicionar, quantidade: numero }];

    });

    setEpiId("");

    setQuantidade("1");

  }



  /* =====================================================

     REMOVER EPI

  ===================================================== */

  function removerEPI(id) {

    setItens(

      itens.filter(

        (item) => item.id !== id

      )

    );

  }

  /* =====================================================

     ALTERAR QUANTIDADE NA LISTA

  ===================================================== */

  function alterarQuantidadeItem(id, novaQuantidade) {

    const numero = Number(novaQuantidade);

    if (!Number.isInteger(numero) || numero < 1) return;

    setMensagemErro("");

    setItens((anteriores) => anteriores.map((item) =>

      item.id === id ? { ...item, quantidade: numero } : item

    ));

  }



  /* =====================================================

     VALIDAÇÕES

  ===================================================== */

  const podeFinalizar =

    funcionarioSelecionado &&

    itens.length > 0 &&

    dataEntrega &&

    motivo &&

    termoAceito &&

    !salvando;

  /* =====================================================

     FINALIZAR

  ===================================================== */

  async function finalizarEntrega(event) {

    event.preventDefault();

    if (!funcionarioSelecionado) {

      setMensagemErro(

        "Selecione um funcionário."

      );

      return;

    }

    if (itens.length === 0) {

      setMensagemErro(

        "Adicione pelo menos um EPI."

      );

      return;

    }

    if (!dataEntrega) {

      setMensagemErro(

        "Informe a data da entrega."

      );

      return;

    }

    if (!termoAceito) {

      setMensagemErro(

        "O termo de recebimento precisa ser aceito."

      );

      return;

    }

    setSalvando(true);
    setMensagemErro("");

    try {
      const itensEntrega = itens.map((item) => {
        const epiIdItem = String(item.id ?? item.epi_id ?? "").trim();
        const quantidadeItem = Number(item.quantidade);
        const nomeEpi = String(item.nome || "").trim();

        if (!UUID_EPI_REGEX.test(epiIdItem)) {
          throw new Error(
            `O EPI "${item.nome || "selecionado"}" não tem um ID válido no banco. Remova-o e adicione-o novamente.`
          );
        }

        if (!nomeEpi) {
          throw new Error("Um dos EPIs selecionados está sem nome. Remova-o e adicione-o novamente.");
        }

        if (!Number.isSafeInteger(quantidadeItem) || quantidadeItem < 1) {
          throw new Error(
            `A quantidade do EPI "${item.nome || "selecionado"}" deve ser um número inteiro maior que zero.`
          );
        }

        return {
          epi_id: epiIdItem,
          nome: nomeEpi,
          ca: String(item.ca || "N/I").trim() || "N/I",
          quantidade: quantidadeItem,
        };
      });

      const resultado = await criarEntrega({
        funcionario: {
          id: funcionarioSelecionado.id,
          nome: funcionarioSelecionado.nome,
          matricula: funcionarioSelecionado.matricula,
          cargo: funcionarioSelecionado.cargo,
          setor: funcionarioSelecionado.setor,
        },
        dataEntrega,
        motivo,
        observacoes,
        itens: itensEntrega,
      });

      if (!resultado?.token) {
        throw new Error("O servidor não retornou o link de confirmação.");
      }

      setLinkGerado(`${window.location.origin}/confirmar-entrega/${resultado.token}`);
    } catch (error) {
      setMensagemErro(error.message);
    } finally {
      setSalvando(false);
    }
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(linkGerado);
      setLinkCopiado(true);
    } catch {
      setMensagemErro("Não foi possível copiar o link. Selecione e copie o endereço manualmente.");
    }
  }

  /* =====================================================

     JSX

  ===================================================== */

  return (

    <div className="nova-entrega-layout" lang="pt-BR" translate="no">

      <Sidebar />

      <main className="nova-entrega-content">

        {/* VOLTAR */}

        <button

          type="button"

          className="nova-entrega-voltar"

          onClick={() =>

            navigate("/entregas")

          }

        >

          <ArrowLeft size={16} />

          Entregas

        </button>

        {/* HEADER */}

        <div className="nova-entrega-header">

          <div>

            <h1>

              Nova entrega

            </h1>

            <p>

              Registre a entrega de um ou

              mais EPIs para o funcionário.

            </p>

          </div>

        </div>

        {linkGerado ? (
          <section className="link-entrega-gerado">
            <div className="link-entrega-gerado-icone"><CheckCircle2 size={26} /></div>
            <h2>Entrega cadastrada</h2>
            <p>Envie este link ao destinatário para ele conferir os equipamentos e assinar pelo celular.</p>
            <label htmlFor="link-destinatario">Link exclusivo de confirmação</label>
            <div className="link-entrega-gerado-campo">
              <input id="link-destinatario" readOnly value={linkGerado} onFocus={(event) => event.target.select()} />
              <button type="button" onClick={copiarLink}><Copy size={17} />{linkCopiado ? "Copiado" : "Copiar link"}</button>
            </div>
            <div className="link-entrega-gerado-acoes">
              <a href={linkGerado} target="_blank" rel="noreferrer">Abrir link de confirmação</a>
              <button type="button" onClick={() => navigate("/entregas")}>Voltar às entregas</button>
            </div>
          </section>
        ) : <form
          onSubmit={finalizarEntrega}

          className="nova-entrega-form"

        >

          {/* =========================================

              1 - FUNCIONÁRIO

          ========================================== */}

          <section className="entrega-card">

            <div className="entrega-card-header">

              <div className="entrega-card-icon">

                <User size={20} />

              </div>

              <div>

                <div className="entrega-etapa">

                  Etapa 1

                </div>

                <h2>

                  Funcionário

                </h2>

                <p>

                  Selecione quem receberá os

                  equipamentos.

                </p>

              </div>

            </div>

            <div className="entrega-card-body">

              <div className="entrega-campo">

                <label>

                  Funcionário

                  <span>*</span>

                </label>

                <select

                  value={funcionarioId}
                  disabled={funcionariosCarregando || funcionarios.length === 0}

                  onChange={(event) => {

                    setFuncionarioId(

                      event.target.value

                    );

                    setMensagemErro("");

                  }}

                >

                  <option value="">

                    Selecione um funcionário

                  </option>

                  {funcionarios.map(

                    (funcionario) => (

                      <option

                        key={

                          funcionario.id

                        }

                        value={

                          funcionario.id

                        }

                      >

                        {

                          funcionario.nome

                        }{" "}

                        — Matrícula{" "}

                        {

                          funcionario.matricula

                        }

                      </option>

                    )

                  )}

                </select>
                {!funcionariosCarregando && funcionarios.length === 0 && (
                  <small className="funcionarios-vazio">Não há funcionários ativos disponíveis. Cadastre um funcionário e entre novamente.</small>
                )}
              </div>

              {funcionarioSelecionado && (

                <div className="funcionario-entrega-selecionado">

                  <div className="funcionario-entrega-avatar">

                    {funcionarioSelecionado.nome

                      .split(" ")

                      .slice(0, 2)

                      .map(

                        (nome) =>

                          nome[0]

                      )

                      .join("")}

                  </div>

                  <div className="funcionario-entrega-info">

                    <strong>

                      {

                        funcionarioSelecionado.nome

                      }

                    </strong>

                    <span>

                      {

                        funcionarioSelecionado.cargo

                      }{" "}

                      •{" "}

                      {

                        funcionarioSelecionado.setor

                      }

                    </span>

                    <small>

                      Matrícula{" "}

                      {

                        funcionarioSelecionado.matricula

                      }

                    </small>

                  </div>

                </div>

              )}

            </div>

          </section>

          {/* =========================================

              2 - EPIs

          ========================================== */}

          <section className="entrega-card">

            <div className="entrega-card-header">

              <div className="entrega-card-icon">

                <HardHat size={20} />

              </div>

              <div>

                <div className="entrega-etapa">

                  Etapa 2

                </div>

                <h2>

                  EPIs da entrega

                </h2>

                <p>

                  Adicione todos os equipamentos

                  que serão entregues.

                </p>

              </div>

            </div>

            <div className="entrega-card-body">

              <div className="adicionar-epi-grid">
                <div className="entrega-campo">
                  <label>EPI cadastrado *</label>
                  <select
                    value={epiId}
                    disabled={episCarregando || episComSaldo.length === 0}
                    onChange={(event) => {
                      setEpiId(event.target.value);
                      setMensagemErro("");
                    }}
                  >
                    <option value="">
                      {episCarregando ? "Carregando EPIs..." : "Selecione um EPI ativo"}
                    </option>
                    {episComSaldo.map((epi) => (
                      <option key={epi.id} value={epi.id}>
                        {epi.nome} · CA {epi.ca || "—"} · saldo {epi.quantidade}
                      </option>
                    ))}
                  </select>
                  {epiSelecionado && (
                    <small style={{ color: "#64748b", marginTop: 6 }}>
                      Saldo disponível: {epiSelecionado.quantidade} {epiSelecionado.unidade}. A saída será lançada após a assinatura.
                    </small>
                  )}
                </div>
                <div className="entrega-campo quantidade">
                  <label>Quantidade</label>
                  <input type="number" min="1" step="1" value={quantidade}
                    onChange={(event) => setQuantidade(event.target.value)} />
                </div>
                <button type="button" className="adicionar-epi-botao"
                  disabled={!epiSelecionado} onClick={() => adicionarEPI()}>
                  <Plus size={16} /> Adicionar
                </button>
              </div>

              {!episCarregando && !erroEpis && episComSaldo.length === 0 && (
                <p className="funcionarios-vazio">
                  Não há EPIs com saldo no estoque da empresa. Consulte o catálogo abaixo; para entregar um item, cadastre-o no estoque e registre uma entrada.
                </p>
              )}

              <section className="entrega-catalogo" aria-labelledby="entrega-catalogo-titulo">
                <div className="entrega-catalogo-cabecalho">
                  <div>
                    <h3 id="entrega-catalogo-titulo">Catálogo de EPIs por CA</h3>
                    <p>Consulte os equipamentos de referência. Só é possível adicionar à entrega um EPI cadastrado pela empresa e com saldo disponível.</p>
                  </div>
                  <span>{catalogoCarregando ? "…" : catalogoErro ? "—" : `${totalCatalogo.toLocaleString("pt-BR")} CAs`}</span>
                </div>

                <label className="entrega-catalogo-busca" htmlFor="busca-catalogo-epis">
                  Buscar por CA ou descrição
                  <input
                    id="busca-catalogo-epis"
                    type="search"
                    placeholder="Ex.: 269 ou protetor auditivo"
                    value={buscaCatalogo}
                    onChange={(event) => {
                      setBuscaCatalogo(event.target.value);
                      setPaginaCatalogo(0);
                    }}
                  />
                </label>

                {catalogoErro && (
                  <p className="entrega-catalogo-erro" role="alert">{catalogoErro}</p>
                )}
                {catalogoCarregando ? (
                  <p className="entrega-catalogo-vazio">Carregando catálogo de EPIs...</p>
                ) : catalogoErro ? (
                  <p className="entrega-catalogo-vazio">Não foi possível consultar a lista de referência.</p>
                ) : catalogo.length === 0 ? (
                  <p className="entrega-catalogo-vazio">Nenhum CA corresponde à busca.</p>
                ) : (
                  <div className="entrega-catalogo-lista" aria-live="polite">
                    {catalogo.map((item) => {
                      const epiDisponivel = episComSaldo.find(
                        (epi) => String(epi.ca || "") === item.ca
                      );
                      const descricoes = Array.isArray(item.descricoes)
                        ? item.descricoes
                        : [];
                      const quantidadeIncluida = epiDisponivel
                        ? itens
                            .filter((entregaItem) => entregaItem.id === epiDisponivel.id)
                            .reduce((total, entregaItem) => total + entregaItem.quantidade, 0)
                        : 0;
                      const saldoRestante = epiDisponivel
                        ? Math.max(0, epiDisponivel.quantidade - quantidadeIncluida)
                        : 0;

                      return (
                        <div className="entrega-catalogo-item" key={item.ca}>
                          <div>
                            <strong>CA {item.ca}</strong>
                            <span>{descricoes.join(" / ")}</span>
                            {epiDisponivel && (
                              <small>
                                {epiDisponivel.nome} · saldo restante {saldoRestante} {epiDisponivel.unidade}
                              </small>
                            )}
                          </div>
                          {epiDisponivel ? (
                            <button
                              className="entrega-catalogo-adicionar"
                              type="button"
                              disabled={saldoRestante < 1}
                              onClick={() => adicionarEPI(epiDisponivel)}
                            >
                              <Plus size={14} />
                              {saldoRestante > 0 ? "Adicionar" : "Saldo incluído"}
                            </button>
                          ) : (
                            <span className="entrega-catalogo-indisponivel">
                              {erroEpis
                                ? "Estoque indisponível; entre no sistema para consultar"
                                : "Sem saldo no estoque"}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {!catalogoErro && totalCatalogo > 0 && (
                  <div className="entrega-catalogo-paginacao">
                    <span>
                      Página {paginaCatalogo + 1} de {paginasCatalogo}
                    </span>
                    <div>
                      <button
                        type="button"
                        disabled={catalogoCarregando || paginaCatalogo === 0}
                        onClick={() => setPaginaCatalogo((pagina) => Math.max(0, pagina - 1))}
                      >
                        Anterior
                      </button>
                      <button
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

              {/* LISTA */}

              {itens.length > 0 ? (

                <div className="epis-adicionados">

                  <div className="epis-adicionados-header">

                    <div>

                      <strong>

                        Equipamentos adicionados

                      </strong>

                      <span>

                        {itens.length}{" "}

                        {itens.length === 1

                          ? "tipo de EPI"

                          : "tipos de EPI"}{" "}

                        • {totalUnidades}{" "}

                        {totalUnidades === 1

                          ? "unidade"

                          : "unidades"}

                      </span>

                    </div>

                  </div>

                  <div className="epis-entrega-lista">

                    {itens.map(

                      (item) => (

                        <div

                          className="epi-entrega-item"

                          key={item.id}

                        >

                          <div className="epi-entrega-icon">

                            <HardHat

                              size={17}

                            />

                          </div>

                          <div className="epi-entrega-dados">

                            <strong>

                              {item.nome}

                            </strong>

                            <span>

                              CA {item.ca}

                            </span>
                            {item.vida_util_dias && (
                              <span>
                                Troca prevista:{" "}
                                {formatarData(
                                  calcularDataTroca(dataEntrega, item.vida_util_dias)
                                )}
                              </span>
                            )}

                          </div>

                          <div className="epi-entrega-quantidade">

                            <label>

                              Qtd.

                            </label>

                            <input

                              type="number"

                              min="1"

                              step="1"

                              value={

                                item.quantidade

                              }

                              onChange={(

                                event

                              ) =>

                                alterarQuantidadeItem(

                                  item.id,

                                  event.target

                                    .value

                                )

                              }

                            />

                          </div>

                          <button

                            type="button"

                            className="remover-epi-botao"

                            onClick={() =>

                              removerEPI(

                                item.id

                              )

                            }

                            title="Remover EPI"

                          >

                            <Trash2

                              size={16}

                            />

                          </button>

                        </div>

                      )

                    )}

                  </div>

                </div>

              ) : (

                <div className="epis-vazio">

                  <HardHat size={27} />

                  <strong>

                    Nenhum EPI adicionado

                  </strong>

                  <span>

                    Selecione um equipamento

                    acima para iniciar a

                    entrega.

                  </span>

                </div>

              )}

            </div>

          </section>

          {/* =========================================

              3 - DADOS DA ENTREGA

          ========================================== */}

          <section className="entrega-card">

            <div className="entrega-card-header">

              <div className="entrega-card-icon">

                <ClipboardCheck

                  size={20}

                />

              </div>

              <div>

                <div className="entrega-etapa">

                  Etapa 3

                </div>

                <h2>

                  Dados da entrega

                </h2>

                <p>

                  Informe quando e por que os

                  equipamentos estão sendo

                  entregues.

                </p>

              </div>

            </div>

            <div className="entrega-card-body">

              <div className="dados-entrega-grid">

                <div className="entrega-campo">

                  <label>

                    <CalendarDays

                      size={13}

                    />

                    Data da entrega

                    <span>*</span>

                  </label>

                  <input

                    type="date"

                    value={dataEntrega}

                    onChange={(event) =>

                      setDataEntrega(

                        event.target.value

                      )

                    }

                  />

                </div>

                <div className="entrega-campo">

                  <label>

                    Motivo

                    <span>*</span>

                  </label>

                  <select

                    value={motivo}

                    onChange={(event) =>

                      setMotivo(

                        event.target.value

                      )

                    }

                  >

                    <option>

                      Primeira entrega

                    </option>

                    <option>

                      Substituição periódica

                    </option>

                    <option>

                      Desgaste

                    </option>

                    <option>

                      Dano

                    </option>

                    <option>

                      Perda

                    </option>

                    <option>

                      Outro

                    </option>

                  </select>

                </div>

              </div>

              <div className="entrega-campo">

                <label>

                  Observações

                </label>

                <textarea

                  rows="4"

                  value={observacoes}

                  onChange={(event) =>

                    setObservacoes(

                      event.target.value

                    )

                  }

                  placeholder="Informações adicionais sobre a entrega..."

                />

              </div>

            </div>

          </section>

          {/* =========================================

              4 - TERMO

          ========================================== */}

          <section className="entrega-card">

            <div className="entrega-card-header">

              <div className="entrega-card-icon">

                <FileText size={20} />

              </div>

              <div>

                <div className="entrega-etapa">

                  Etapa 4

                </div>

                <h2>

                  Termo de recebimento

                </h2>

                <p>

                  O funcionário deve conferir

                  os equipamentos antes da

                  confirmação.

                </p>

              </div>

            </div>

            <div className="entrega-card-body">

              <div className="termo-recebimento">

                <ShieldCheck

                  size={23}

                />

                <div>

                  <strong>

                    Conferência da solicitação

                  </strong>

                  <p>

                    O destinatário fará a conferência dos equipamentos e confirmará o recebimento no link enviado ao celular.

                  </p>

                </div>

              </div>

              <label className="termo-checkbox">

                <input

                  type="checkbox"

                  checked={termoAceito}

                  onChange={(event) =>

                    setTermoAceito(

                      event.target.checked

                    )

                  }

                />

                <span>

                  Confirmo que conferi os itens e os dados desta solicitação antes de enviar o link ao destinatário.

                </span>

              </label>

            </div>

          </section>

          <section className="entrega-card etapa-link-entrega">
            <div className="entrega-card-header">
              <div className="entrega-card-icon"><Link2 size={20} /></div>
              <div>
                <div className="entrega-etapa">Etapa 5</div>
                <h2>Confirmação pelo destinatário</h2>
                <p>Um link exclusivo será criado depois de registrar a solicitação.</p>
              </div>
            </div>
            <div className="entrega-card-body">
              O destinatário abre o link no celular, confere os itens, aceita a declaração e assina na tela. A entrega só fica confirmada depois dessa etapa.
            </div>
          </section>

          {/* =========================================

              ERRO

          ========================================== */}

          {mensagemErro && (

            <div className="entrega-mensagem-erro">

              <TriangleAlert

                size={17}

              />

              {mensagemErro}

            </div>

          )}

          {/* =========================================

              AÇÕES

          ========================================== */}

          <div className="nova-entrega-acoes">

            <button

              type="button"

              className="entrega-cancelar"

              onClick={() =>

                navigate("/entregas")

              }

            >

              Cancelar

            </button>

            <button

              type="submit"

              className="entrega-finalizar"

              disabled={!podeFinalizar}

            >

              <CheckCircle2

                size={16}

              />

              {salvando ? "Gerando link..." : "Gerar link de confirmação"}

            </button>

          </div>

        </form>}

      </main>

    </div>

  );

}

export default NovaEntrega;