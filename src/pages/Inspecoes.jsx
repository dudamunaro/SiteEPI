import { useEffect, useState } from "react";
import { ClipboardCheck, Save } from "lucide-react";
import Sidebar from "../components/Sidebar";
import { criarInspecao, listarEpis, listarInspecoes } from "../services/integracoes";
import "./Integracoes.css";

function hojeLocal() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
}

const inicial = {
  epi_id: "",
  data_inspecao: hojeLocal(),
  resultado: "aprovado",
  observacoes: "",
};

const resultadoLabel = {
  aprovado: "Aprovado",
  reprovado: "Reprovado",
  manutencao: "Manutenção necessária",
};

export default function Inspecoes() {
  const [epis, setEpis] = useState([]);
  const [inspecoes, setInspecoes] = useState([]);
  const [form, setForm] = useState(inicial);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  useEffect(() => {
    let ativo = true;
    Promise.all([
      listarEpis({ somenteAtivos: true }),
      listarInspecoes(),
    ])
      .then(([listaEpis, listaInspecoes]) => {
        if (ativo) {
          setEpis(listaEpis);
          setInspecoes(listaInspecoes);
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
      await criarInspecao(form);
      setForm({ ...inicial, data_inspecao: hojeLocal() });
      setSucesso("Inspeção registrada.");
      const [listaEpis, listaInspecoes] = await Promise.all([
        listarEpis({ somenteAtivos: true }),
        listarInspecoes(),
      ]);
      setEpis(listaEpis);
      setInspecoes(listaInspecoes);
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
            <h1>Inspeções</h1>
            <p>Registre a condição observada para cada tipo de EPI/CA.</p>
          </div>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}
        {sucesso && <p className="integracao-sucesso" role="status">{sucesso}</p>}

        <section className="integracao-card">
          <div className="integracao-card-titulo">
            <h2>Nova inspeção</h2>
            <p>A inspeção registra o estado do modelo; não altera automaticamente o saldo físico.</p>
          </div>
          <form className="integracao-form" onSubmit={enviar}>
            <div className="integracao-campo">
              <label htmlFor="inspecao-epi">EPI *</label>
              <select id="inspecao-epi" name="epi_id" required value={form.epi_id} onChange={alterar}>
                <option value="">{carregando ? "Carregando..." : "Selecione um EPI ativo"}</option>
                {epis.map((epi) => <option key={epi.id} value={epi.id}>CA {epi.ca || "—"} · {epi.nome}</option>)}
              </select>
            </div>
            <div className="integracao-campo">
              <label htmlFor="inspecao-data">Data da inspeção *</label>
              <input id="inspecao-data" name="data_inspecao" type="date" required value={form.data_inspecao} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="inspecao-resultado">Resultado *</label>
              <select id="inspecao-resultado" name="resultado" required value={form.resultado} onChange={alterar}>
                {Object.entries(resultadoLabel).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
              </select>
            </div>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="inspecao-observacoes">Observações</label>
              <textarea id="inspecao-observacoes" name="observacoes" value={form.observacoes} onChange={alterar} />
            </div>
            {!carregando && epis.length === 0 && (
              <p className="integracao-alerta integracao-campo-largo">Cadastre um EPI ativo para registrar inspeções.</p>
            )}
            <div className="integracao-form-acoes">
              <button className="integracao-botao" type="submit" disabled={salvando || carregando || epis.length === 0}>
                <ClipboardCheck size={16} /> {salvando ? "Salvando..." : <><Save size={15} /> Registrar inspeção</>}
              </button>
            </div>
          </form>
        </section>

        <section className="integracao-card">
          <div className="integracao-card-titulo"><h2>Histórico de inspeções</h2></div>
          {carregando ? (
            <p className="integracao-vazio">Carregando inspeções...</p>
          ) : erro ? (
            <p className="integracao-vazio">Não foi possível consultar o histórico de inspeções.</p>
          ) : inspecoes.length === 0 ? (
            <p className="integracao-vazio">Nenhuma inspeção registrada no banco.</p>
          ) : (
            <div className="integracao-tabela-scroll">
              <table className="integracao-tabela">
                <thead><tr><th>Data</th><th>EPI</th><th>Resultado</th><th>Observações</th></tr></thead>
                <tbody>
                  {inspecoes.map((inspecao) => (
                    <tr key={inspecao.id}>
                      <td>{inspecao.data_inspecao}</td>
                      <td><strong>{inspecao.epi?.nome || "EPI removido"}</strong><small>CA {inspecao.epi?.ca || "—"}</small></td>
                      <td><span className={`integracao-status ${inspecao.resultado === "aprovado" ? "ok" : inspecao.resultado === "reprovado" ? "erro" : "aviso"}`}>{resultadoLabel[inspecao.resultado]}</span></td>
                      <td>{inspecao.observacoes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
