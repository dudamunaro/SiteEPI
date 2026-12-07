import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Eraser, PackageCheck, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  confirmarEntrega,
  gerarComprovanteEntrega,
  obterEntregaPorToken,
} from "../services/entregas";
import "./ConfirmarEntrega.css";

function formatarData(data) {
  if (!data) return "Não informada";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function ConfirmarEntrega() {
  const { token } = useParams();
  const canvasRef = useRef(null);
  const desenhandoRef = useRef(false);
  const assinouRef = useRef(false);
  const [entrega, setEntrega] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [aceitouTermo, setAceitouTermo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;

    obterEntregaPorToken(token)
      .then((resultado) => {
        if (ativo) setEntrega(resultado);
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
  }, [token]);

  function pontoDoPonteiro(event) {
    const canvas = canvasRef.current;
    const caixa = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - caixa.left) * (canvas.width / caixa.width),
      y: (event.clientY - caixa.top) * (canvas.height / caixa.height),
    };
  }

  function iniciarAssinatura(event) {
    const canvas = canvasRef.current;
    const contexto = canvas.getContext("2d");
    const ponto = pontoDoPonteiro(event);
    desenhandoRef.current = true;
    canvas.setPointerCapture(event.pointerId);
    contexto.beginPath();
    contexto.moveTo(ponto.x, ponto.y);
    contexto.lineWidth = 3;
    contexto.lineCap = "round";
    contexto.lineJoin = "round";
    contexto.strokeStyle = "#172554";
  }

  function desenharAssinatura(event) {
    if (!desenhandoRef.current) return;
    const canvas = canvasRef.current;
    const contexto = canvas.getContext("2d");
    const ponto = pontoDoPonteiro(event);
    contexto.lineTo(ponto.x, ponto.y);
    contexto.stroke();
    assinouRef.current = true;
  }

  function finalizarTraço() {
    desenhandoRef.current = false;
  }

  function limparAssinatura() {
    const canvas = canvasRef.current;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    assinouRef.current = false;
  }

  async function confirmarRecebimento(event) {
    event.preventDefault();
    setErro("");
    if (!aceitouTermo) {
      setErro("Confirme a declaração de recebimento antes de continuar.");
      return;
    }
    if (!assinouRef.current) {
      setErro("Assine no campo acima para confirmar o recebimento.");
      return;
    }

    setSalvando(true);
    try {
      const assinatura = canvasRef.current.toDataURL("image/png");
      const confirmado = await confirmarEntrega(token, assinatura);
      const atualizada = await obterEntregaPorToken(token);
      setEntrega(atualizada);
      if (!confirmado) {
        setErro("Esta entrega já foi confirmada ou o link não é válido.");
        return;
      }
      setErro("");
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return <main className="confirmar-entrega-shell"><p>Carregando entrega...</p></main>;
  }

  if (!entrega) {
    return (
      <main className="confirmar-entrega-shell">
        <section className="confirmar-entrega-card">
          <TriangleAlert size={36} />
          <h1>Link indisponível</h1>
          <p>{erro || "Não encontramos esta entrega. Confira o link recebido."}</p>
        </section>
      </main>
    );
  }

  const confirmada = entrega.status === "Confirmada";
  const itens = Array.isArray(entrega.itens) ? entrega.itens : [];

  return (
    <main className="confirmar-entrega-shell">
      <section className="confirmar-entrega-card">
        <div className="confirmar-entrega-marca"><PackageCheck size={23} /> EPI Control</div>
        {confirmada ? (
          <div className="confirmacao-concluida">
            <CheckCircle2 size={44} />
            <h1>Recebimento confirmado</h1>
            <p>A assinatura foi registrada. Baixe seu comprovante em PDF.</p>
            <button type="button" className="confirmar-entrega-botao"
              onClick={() => gerarComprovanteEntrega(entrega)}>
              Baixar comprovante PDF
            </button>
          </div>
        ) : (
          <>
            <div className="confirmar-entrega-titulo">
              <span><ShieldCheck size={19} /> Confirmação de recebimento</span>
              <h1>Confira seus equipamentos</h1>
              <p>Revise os itens antes de confirmar o recebimento.</p>
            </div>

            <div className="destinatario-resumo">
              <strong>{entrega.funcionario?.nome}</strong>
              <span>Matrícula {entrega.funcionario?.matricula || "—"}</span>
              <span>Entrega de {formatarData(entrega.data_entrega)}</span>
            </div>

            <div className="itens-confirmacao">
              <h2>Equipamentos desta entrega</h2>
              {itens.map((item, index) => (
                <div className="item-confirmacao" key={`${item.id || item.ca}-${index}`}>
                  <div>
                    <strong>{item.nome}</strong>
                    <span>CA {item.ca}</span>
                    {item.data_troca && (
                      <span>Troca prevista: {formatarData(item.data_troca)}</span>
                    )}
                  </div>
                  <b>Qtd. {item.quantidade}</b>
                </div>
              ))}
            </div>

            {entrega.observacoes && (
              <p className="observacao-confirmacao"><b>Observações:</b> {entrega.observacoes}</p>
            )}

            <form onSubmit={confirmarRecebimento}>
              <label className="termo-destinatario">
                <input type="checkbox" checked={aceitouTermo}
                  onChange={(event) => setAceitouTermo(event.target.checked)} />
                <span>Declaro que conferi os itens acima e confirmo o recebimento dos EPIs relacionados.</span>
              </label>

              <div className="assinatura-cabecalho">
                <div><h2>Assine com o dedo</h2><p>Use a área abaixo para registrar sua assinatura.</p></div>
                <button type="button" className="limpar-assinatura" onClick={limparAssinatura}>
                  <Eraser size={16} /> Limpar
                </button>
              </div>
              <canvas ref={canvasRef} className="assinatura-canvas" width="900" height="250"
                aria-label="Área para assinatura"
                onPointerDown={iniciarAssinatura}
                onPointerMove={desenharAssinatura}
                onPointerUp={finalizarTraço}
                onPointerCancel={finalizarTraço}
                onPointerLeave={finalizarTraço} />

              {erro && <div className="erro-confirmacao"><TriangleAlert size={17} />{erro}</div>}
              <button type="submit" className="confirmar-entrega-botao" disabled={salvando}>
                <CheckCircle2 size={18} />
                {salvando ? "Registrando..." : "Confirmar recebimento"}
              </button>
              <small className="aviso-assinatura">A assinatura eletrônica e a data/hora da confirmação serão registradas com esta entrega.</small>
            </form>
          </>
        )}
      </section>
      <p className="confirmar-entrega-rodape">Se você não reconhece esta entrega, não assine e entre em contato com sua empresa.</p>
    </main>
  );
}
