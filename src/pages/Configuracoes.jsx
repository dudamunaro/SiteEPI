import { useEffect, useState } from "react";
import { Building2, Save } from "lucide-react";
import Sidebar from "../components/Sidebar";
import {
  obterConfiguracoesEmpresa,
  salvarConfiguracoesEmpresa,
} from "../services/integracoes";
import "./Integracoes.css";

const inicial = {
  nome_empresa: "",
  cnpj: "",
  contato: "",
  telefone: "",
  email: "",
  endereco: "",
  dias_aviso_troca: "3",
};

export default function Configuracoes() {
  const [form, setForm] = useState(inicial);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  useEffect(() => {
    let ativo = true;
    obterConfiguracoesEmpresa()
      .then((dados) => {
        if (ativo && dados) {
          setForm({
            nome_empresa: dados.nome_empresa || "",
            cnpj: dados.cnpj || "",
            contato: dados.contato || "",
            telefone: dados.telefone || "",
            email: dados.email || "",
            endereco: dados.endereco || "",
            dias_aviso_troca: String(dados.dias_aviso_troca ?? 3),
          });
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
      await salvarConfiguracoesEmpresa(form);
      setSucesso("Configurações da empresa salvas no Supabase.");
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
            <h1>Configurações da empresa</h1>
            <p>Os dados salvos ficam vinculados à empresa do seu perfil.</p>
          </div>
        </header>

        {erro && <p className="integracao-alerta" role="alert">{erro}</p>}
        {sucesso && <p className="integracao-sucesso" role="status">{sucesso}</p>}

        <section className="integracao-card">
          <div className="integracao-card-titulo">
            <h2><Building2 size={17} /> Dados da empresa</h2>
            <p>Preencha somente informações confirmadas pela sua empresa.</p>
          </div>
          <form className="integracao-form" onSubmit={enviar}>
            <div className="integracao-campo">
              <label htmlFor="config-nome">Nome da empresa</label>
              <input id="config-nome" name="nome_empresa" value={form.nome_empresa} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="config-cnpj">CNPJ</label>
              <input id="config-cnpj" name="cnpj" value={form.cnpj} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="config-contato">Pessoa de contato</label>
              <input id="config-contato" name="contato" value={form.contato} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="config-telefone">Telefone</label>
              <input id="config-telefone" name="telefone" type="tel" value={form.telefone} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="config-email">E-mail</label>
              <input id="config-email" name="email" type="email" value={form.email} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-campo">
              <label htmlFor="config-dias-aviso">Avisar antes da troca (dias)</label>
              <input
                id="config-dias-aviso"
                name="dias_aviso_troca"
                type="number"
                min="0"
                max="365"
                step="1"
                required
                value={form.dias_aviso_troca}
                onChange={alterar}
                disabled={carregando || Boolean(erro)}
              />
              <small>0 avisa no dia da troca. Os avisos são enviados para o e-mail cadastrado acima.</small>
            </div>
            <p className="integracao-nota integracao-campo-largo">
              Para o envio automático, o projeto Supabase também precisa estar configurado com o provedor de e-mail.
            </p>
            <div className="integracao-campo integracao-campo-largo">
              <label htmlFor="config-endereco">Endereço</label>
              <input id="config-endereco" name="endereco" value={form.endereco} onChange={alterar} disabled={carregando || Boolean(erro)} />
            </div>
            <div className="integracao-form-acoes">
              <button className="integracao-botao" type="submit" disabled={carregando || salvando || Boolean(erro)}>
                <Save size={16} /> {carregando ? "Carregando..." : salvando ? "Salvando..." : "Salvar configurações"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
