import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, LogIn } from "lucide-react";
import { supabase } from "../services/supabase";

const estiloCampo = {
  boxSizing: "border-box",
  width: "100%",
  padding: "13px",
  marginBottom: "18px",
  border: "1px solid #d1d5db",
  borderRadius: "9px",
};

function erroDeConexao(error) {
  return (
    error?.name === "AuthRetryableFetchError" ||
    error?.name === "FunctionsFetchError" ||
    error?.message === "Failed to fetch"
  );
}

export default function Login() {
  const navigate = useNavigate();

  const [modo, setModo] = useState("entrar");
  const [nomeUsuario, setNomeUsuario] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function configurarNomeUsuario() {
    const { error: erroLogin } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });

    if (erroLogin) {
      setErro(
        erroDeConexao(erroLogin)
          ? "Não foi possível conectar ao servidor de login. Verifique sua internet e tente novamente."
          : "Não foi possível validar o e-mail e a senha."
      );
      return;
    }

    const { error: erroPerfil } = await supabase.rpc("definir_nome_usuario", {
      p_nome_usuario: nomeUsuario.trim().toLowerCase(),
    });

    if (erroPerfil) {
      const mensagem = erroPerfil.message || "";
      if (mensagem.includes("já está em uso")) {
        setErro("Esse nome de usuário já está em uso. Escolha outro.");
      } else if (mensagem.includes("3 a 32 caracteres")) {
        setErro(mensagem);
      } else if (mensagem.includes("Não há perfil vinculado")) {
        setErro("Esta conta ainda não tem um perfil no sistema. Contate o administrador.");
      } else {
        setErro("Não foi possível cadastrar o nome de usuário. Tente novamente.");
      }
      return;
    }

    navigate("/");
  }

  async function entrarComNomeUsuario() {
    const { data, error } = await supabase.functions.invoke(
      "login-com-usuario",
      {
        body: {
          nome_usuario: nomeUsuario.trim(),
          password: senha,
        },
      }
    );

    if (error || !data?.access_token || !data?.refresh_token) {
      setErro(
        erroDeConexao(error)
          ? "Não foi possível conectar ao servidor de login. Verifique sua internet e tente novamente."
          : "Nome de usuário ou senha inválidos."
      );
      return;
    }

    const { error: erroSessao } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });

    if (erroSessao) {
      setErro(
        erroDeConexao(erroSessao)
          ? "Não foi possível conectar ao servidor de login. Verifique sua internet e tente novamente."
          : "Não foi possível iniciar sua sessão. Tente novamente."
      );
      return;
    }

    navigate("/");
  }

  async function entrar(event) {
    event.preventDefault();
    if (carregando) return;

    setErro("");
    setCarregando(true);

    try {
      if (modo === "configurar") {
        await configurarNomeUsuario();
      } else {
        await entrarComNomeUsuario();
      }
    } catch {
      setErro("Ocorreu um erro ao tentar entrar. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  function alternarModo() {
    setErro("");
    setModo((atual) => (atual === "entrar" ? "configurar" : "entrar"));
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f3f5f9",
        padding: "20px",
      }}
    >
      <form
        onSubmit={entrar}
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth: "420px",
          padding: "36px",
          background: "#fff",
          borderRadius: "18px",
          boxShadow: "0 12px 35px rgba(0,0,0,0.08)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          <ShieldCheck size={45} color="#16a34a" />

          <h1 style={{ margin: "12px 0 5px" }}>EPI Control</h1>

          <p style={{ color: "#64748b" }}>Gestão de Segurança</p>
        </div>

        {modo === "configurar" && (
          <>
            <label
              htmlFor="email"
              style={{ display: "block", marginBottom: "8px" }}
            >
              E-mail atual da conta
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="seu@email.com"
              style={estiloCampo}
            />
          </>
        )}

        <label
          htmlFor="nomeUsuario"
          style={{ display: "block", marginBottom: "8px" }}
        >
          Nome de usuário
        </label>
        <input
          id="nomeUsuario"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          required
          minLength={3}
          maxLength={32}
          value={nomeUsuario}
          onChange={(event) => setNomeUsuario(event.target.value)}
          placeholder="seu.usuario"
          style={estiloCampo}
        />

        <label
          htmlFor="senha"
          style={{ display: "block", marginBottom: "8px" }}
        >
          Senha
        </label>
        <input
          id="senha"
          type="password"
          required
          autoComplete="current-password"
          value={senha}
          onChange={(event) => setSenha(event.target.value)}
          placeholder="Sua senha"
          style={{ ...estiloCampo, marginBottom: "22px" }}
        />

        {modo === "configurar" && (
          <p style={{ color: "#64748b", fontSize: "12px", marginTop: "-12px" }}>
            Use de 3 a 32 caracteres: letras sem acento, números, ponto, hífen
            ou sublinhado.
          </p>
        )}

        {erro && (
          <p
            role="alert"
            style={{
              color: "#dc2626",
              fontSize: "13px",
              marginBottom: "15px",
            }}
          >
            {erro}
          </p>
        )}

        <button
          type="submit"
          disabled={carregando}
          style={{
            width: "100%",
            padding: "14px",
            border: "none",
            borderRadius: "9px",
            background: "#16a34a",
            color: "#fff",
            fontWeight: "700",
            cursor: carregando ? "wait" : "pointer",
          }}
        >
          <LogIn size={17} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {carregando
            ? "Aguarde..."
            : modo === "configurar"
              ? "Cadastrar nome de usuário"
              : "Entrar"}
        </button>

        <button
          type="button"
          onClick={alternarModo}
          disabled={carregando}
          style={{
            width: "100%",
            marginTop: "16px",
            border: "none",
            background: "transparent",
            color: "#166534",
            cursor: carregando ? "wait" : "pointer",
          }}
        >
          {modo === "configurar"
            ? "Voltar para entrar"
            : "Primeiro acesso ou esqueceu o nome de usuário?"}
        </button>
      </form>
    </div>
  );
}
