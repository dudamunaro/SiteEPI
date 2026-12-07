import { useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { criarEpi } from "../services/integracoes";
import "./Integracoes.css";

const inicial = {
  nome: "",
  categoria: "",
  ca: "",
  descricao: "",
  unidade: "unidade",
  estoque_minimo: "0",
};

export default function NovoEPI() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(() => ({
    ...inicial,
    nome: searchParams.get("nome") || "",
    ca: searchParams.get("ca") || "",
  }));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  function alterar(event) {
    setForm((atual) => ({ ...atual, [event.target.name]: event.target.value }));
  }

  async function enviar(event) {
    event.preventDefault();
    setErro("");
    setSalvando(true);
    try {
      await criarEpi(form);
      navigate("/epis");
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
            <h1>Novo EPI</h1>
            <p>
              {form.ca
                ? `Confirme os dados do CA ${form.ca} e cadastre o item no estoque da empresa.`
                : "Cadastre o equipamento no catálogo da empresa."}
            </p>
          </div>
          <button className="integracao-botao-secundario" type="button" onClick={() => navigate("/epis")}>
            <ArrowLeft size={16} /> Voltar ao catálogo
          </button>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}

        <section className="integracao-card">
          <form className="integracao-form" onSubmit={enviar}>
            <div className="integracao-campo">
              <label htmlFor="epi-nome">Nome do EPI *</label>
              <input id="epi-nome" name="nome" required value={form.nome} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="epi-categoria">Categoria</label>
              <input id="epi-categoria" name="categoria" value={form.categoria} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="epi-ca">Certificado de Aprovação (CA)</label>
              <input id="epi-ca" name="ca" value={form.ca} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="epi-unidade">Unidade de estoque *</label>
              <input id="epi-unidade" name="unidade" required value={form.unidade} onChange={alterar} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="epi-minimo">Estoque mínimo *</label>
              <input id="epi-minimo" name="estoque_minimo" type="number" min="0" step="1" required value={form.estoque_minimo} onChange={alterar} />
            </div>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="epi-descricao">Descrição</label>
              <textarea id="epi-descricao" name="descricao" value={form.descricao} onChange={alterar} />
            </div>
            <div className="integracao-form-acoes">
              <button className="integracao-botao-secundario" type="button" onClick={() => navigate("/epis")}>Cancelar</button>
              <button className="integracao-botao" type="submit" disabled={salvando}>
                <Save size={16} /> {salvando ? "Salvando..." : "Salvar EPI"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
