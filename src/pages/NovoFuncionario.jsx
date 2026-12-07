
import { useState } from "react";
import { ArrowLeft, Save, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import { supabase } from "../services/supabase";

import "./NovoFuncionario.css";

const formularioInicial = {
  nome: "",
  cpf: "",
  matricula: "",
  nascimento: "",
  telefone: "",
  email: "",
  cargo: "",
  setor: "",
  admissao: "",
  status: "Ativo",
};

function formatarCPF(valor) {
  const numeros = valor.replace(/\D/g, "").slice(0, 11);

  return numeros
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})\.(\d{3})(\d)/, ".$1.$2-$3");
}

function cpfValido(cpf) {
  const numeros = cpf.replace(/\D/g, "");

  if (
    numeros.length !== 11 ||
    /^(\d)\1{10}$/.test(numeros)
  ) {
    return false;
  }

  for (let tamanho = 9; tamanho < 11; tamanho++) {
    let soma = 0;

    for (let i = 0; i < tamanho; i++) {
      soma +=
        Number(numeros[i]) * (tamanho + 1 - i);
    }

    const resto = (soma * 10) % 11;
    const digito = resto === 10 ? 0 : resto;

    if (digito !== Number(numeros[tamanho])) {
      return false;
    }
  }

  return true;
}

export default function NovoFuncionario() {
  const navigate = useNavigate();

  const [form, setForm] = useState(formularioInicial);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;

    setErro("");

    setForm((anterior) => ({
      ...anterior,
      [name]:
        name === "cpf" ? formatarCPF(value) : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (salvando) return;

    setErro("");

    if (!cpfValido(form.cpf)) {
      setErro("Informe um CPF válido.");
      return;
    }

    if (!form.nome.trim() || !form.matricula.trim()) {
      setErro("Preencha o nome e a matrícula.");
      return;
    }

    setSalvando(true);

    try {
      // Confirma que existe uma sessão autenticada.
      const {
        data: { user },
        error: erroUsuario,
      } = await supabase.auth.getUser();

      if (erroUsuario || !user) {
        setErro(
          "Sua sessão expirou. Faça login novamente."
        );
        return;
      }

      // Busca a empresa vinculada ao usuário.
      const { data: perfil, error: erroPerfil } =
        await supabase
          .from("perfis")
          .select("empresa_id, papel")
          .eq("id", user.id)
          .single();

      if (erroPerfil) {
        if (erroPerfil.code === "42501") {
          setErro(
            "O banco bloqueou a leitura do seu perfil. Aplique a migration de acesso ao próprio perfil no Supabase."
          );
        } else if (erroPerfil.code === "PGRST116") {
          setErro(
            "Não existe um perfil cadastrado para esta conta no Supabase."
          );
        } else {
          setErro(`Não foi possível consultar seu perfil: ${erroPerfil.message}`);
        }
        return;
      }

      if (!perfil?.empresa_id) {
        setErro("Seu perfil ainda não está vinculado a uma empresa.");
        return;
      }

      if (!["admin", "operador"].includes(perfil.papel)) {
        setErro(
          "Sua conta não tem permissão para cadastrar funcionários."
        );
        return;
      }

      // Nomes correspondentes às colunas do Supabase.
      const novoFuncionario = {
        empresa_id: perfil.empresa_id,
        nome: form.nome.trim(),
        cpf: form.cpf.replace(/\D/g, ""),
        matricula: form.matricula.trim(),
        data_nascimento: form.nascimento || null,
        telefone: form.telefone.trim() || null,
        email: form.email.trim() || null,
        cargo: form.cargo.trim(),
        setor: form.setor,
        data_admissao: form.admissao || null,
        ativo: form.status === "Ativo",
      };

      const { error: erroCadastro } = await supabase
        .from("funcionarios")
        .insert(novoFuncionario);

      if (erroCadastro) {
        if (erroCadastro.code === "23505") {
          setErro(
            "Já existe um funcionário com essa matrícula nesta empresa."
          );
        } else if (erroCadastro.code === "42501") {
          setErro(
            "O Supabase bloqueou o cadastro por permissão/RLS. Aplique a migration de acesso de funcionários no banco."
          );
        } else {
          setErro(
            `Não foi possível cadastrar o funcionário: ${erroCadastro.message}`
          );
        }

        return;
      }

      alert("Funcionário cadastrado com sucesso!");

      navigate("/funcionarios");
    } catch (error) {
      setErro(
        error?.message ||
          "Ocorreu um erro inesperado ao salvar."
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="layout">
      <Sidebar />

      <main className="novo-funcionario-content">

        <div className="cadastro-topo">
          <button
            type="button"
            className="voltar"
            onClick={() => navigate("/funcionarios")}
          >
            <ArrowLeft size={19} />
          </button>

          <div>
            <h1>Novo funcionário</h1>
            <p>Cadastre um novo funcionário no sistema</p>
          </div>
        </div>

        <form
          className="cadastro-funcionario-card"
          onSubmit={handleSubmit}
        >

          <div className="form-section-header">
            <div className="form-section-icon">
              <UserRound size={22} />
            </div>

            <div>
              <h2>Dados do funcionário</h2>
              <p>Preencha as informações abaixo</p>
            </div>
          </div>

          {erro && (
            <div
              role="alert"
              style={{
                padding: "14px 16px",
                marginBottom: "20px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: "9px",
                color: "#b91c1c",
                fontSize: "13px",
              }}
            >
              {erro}
            </div>
          )}

          <div className="form-grid">

            <div className="form-group form-full">
              <label htmlFor="nome">
                Nome completo *
              </label>

              <input
                id="nome"
                type="text"
                name="nome"
                value={form.nome}
                onChange={handleChange}
                placeholder="Digite o nome completo"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="cpf">CPF *</label>

              <input
                id="cpf"
                type="text"
                name="cpf"
                value={form.cpf}
                onChange={handleChange}
                placeholder="000.000.000-00"
                inputMode="numeric"
                maxLength={14}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="matricula">
                Matrícula *
              </label>

              <input
                id="matricula"
                type="text"
                name="matricula"
                value={form.matricula}
                onChange={handleChange}
                placeholder="Ex: 0005"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="nascimento">
                Data de nascimento
              </label>

              <input
                id="nascimento"
                type="date"
                name="nascimento"
                value={form.nascimento}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="telefone">
                Telefone
              </label>

              <input
                id="telefone"
                type="tel"
                name="telefone"
                value={form.telefone}
                onChange={handleChange}
                placeholder="(00) 00000-0000"
              />
            </div>

            <div className="form-group form-full">
              <label htmlFor="email">E-mail</label>

              <input
                id="email"
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="funcionario@empresa.com"
              />
            </div>

            <div className="form-group">
              <label htmlFor="cargo">Cargo *</label>

              <input
                id="cargo"
                type="text"
                name="cargo"
                value={form.cargo}
                onChange={handleChange}
                placeholder="Ex: Operador"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="setor">Setor *</label>

              <select
                id="setor"
                name="setor"
                value={form.setor}
                onChange={handleChange}
                required
              >
                <option value="">
                  Selecione o setor
                </option>
                <option value="Produção">
                  Produção
                </option>
                <option value="Manutenção">
                  Manutenção
                </option>
                <option value="Logística">
                  Logística
                </option>
                <option value="Administrativo">
                  Administrativo
                </option>
                <option value="Segurança do Trabalho">
                  Segurança do Trabalho
                </option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="admissao">
                Data de admissão *
              </label>

              <input
                id="admissao"
                type="date"
                name="admissao"
                value={form.admissao}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="status">Status</label>

              <select
                id="status"
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option value="Ativo">Ativo</option>
                <option value="Inativo">Inativo</option>
              </select>
            </div>

          </div>

          <div className="form-actions">
            <button
              type="button"
              className="cancelar"
              disabled={salvando}
              onClick={() => navigate("/funcionarios")}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="salvar-funcionario"
              disabled={salvando}
            >
              <Save size={18} />
              {salvando
                ? "Salvando..."
                : "Salvar funcionário"}
            </button>
          </div>

        </form>
      </main>
    </div>
  );
}
