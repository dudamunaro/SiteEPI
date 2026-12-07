
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, LogIn } from "lucide-react";
import { supabase } from "../services/supabase";

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  async function entrar(event) {
    event.preventDefault();
    setErro("");
    setCarregando(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: senha,
      });

      if (error) {
        const erroDeConexao =
          error.name === "AuthRetryableFetchError" ||
          error.message === "Failed to fetch";

        setErro(
          erroDeConexao
            ? "Não foi possível conectar ao servidor de login. Verifique sua internet ou bloqueios de rede e tente novamente."
            : "Não foi possível entrar. Confira seu e-mail e senha."
        );
        return;
      }

      navigate("/");
    } catch (error) {
      setErro(
        error?.name === "AuthRetryableFetchError" ||
          error?.message === "Failed to fetch"
          ? "Não foi possível conectar ao servidor de login. Verifique sua internet ou bloqueios de rede e tente novamente."
          : "Ocorreu um erro ao tentar entrar. Tente novamente."
      );
    } finally {
      setCarregando(false);
    }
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

          <h1 style={{ margin: "12px 0 5px" }}>
            EPI Control
          </h1>

          <p style={{ color: "#64748b" }}>
            Gestão de Segurança
          </p>
        </div>

        <label
          htmlFor="email"
          style={{ display: "block", marginBottom: "8px" }}
        >
          E-mail
        </label>

        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seu@email.com"
          style={{
            width: "100%",
            padding: "13px",
            marginBottom: "18px",
            border: "1px solid #d1d5db",
            borderRadius: "9px",
          }}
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
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Sua senha"
          style={{
            width: "100%",
            padding: "13px",
            marginBottom: "22px",
            border: "1px solid #d1d5db",
            borderRadius: "9px",
          }}
        />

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
          {carregando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}
