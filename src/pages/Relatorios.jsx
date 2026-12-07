import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import Sidebar from "../components/Sidebar";
import {
  CheckCircle2,
  Download,
  FileBarChart,
  PackageCheck,
  TriangleAlert,
  Users,
} from "lucide-react";
import { listarEntregas, listarFuncionarios } from "../services/entregas";
import "./Inspecoes.css";
import "./Relatorios.css";

function dataBrasileira(data) {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

export default function Relatorios() {
  const [funcionarios, setFuncionarios] = useState(null);
  const [entregas, setEntregas] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    Promise.allSettled([listarFuncionarios(), listarEntregas()])
      .then(([resultadoFuncionarios, resultadoEntregas]) => {
        if (!ativo) return;
        const falhas = [];
        if (resultadoFuncionarios.status === "fulfilled") {
          setFuncionarios(resultadoFuncionarios.value);
        } else {
          falhas.push(`Funcionários: ${resultadoFuncionarios.reason?.message || String(resultadoFuncionarios.reason)}`);
        }
        if (resultadoEntregas.status === "fulfilled") {
          setEntregas(resultadoEntregas.value);
        } else {
          falhas.push(`Entregas: ${resultadoEntregas.reason?.message || String(resultadoEntregas.reason)}`);
        }
        if (falhas.length) setErro(falhas.join(" · "));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  const confirmadas = (entregas || []).filter((entrega) => entrega.status === "Confirmada").length;
  const pendentes = (entregas || []).filter((entrega) => entrega.status === "Pendente").length;

  function gerarPDF() {
    setErro("");
    if (funcionarios === null || entregas === null) {
      setErro("Não é possível exportar: alguns dados não foram carregados do Supabase.");
      return;
    }

    setGerando(true);
    try {
      const doc = new jsPDF();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(35, 61, 101);
      doc.text("EPI CONTROL — RELATÓRIO", 14, 19);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(80, 90, 105);
      doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 27);
      doc.text(`Funcionários cadastrados: ${funcionarios.length}`, 14, 36);
      doc.text(`Entregas: ${entregas.length} · Confirmadas: ${confirmadas} · Pendentes: ${pendentes}`, 14, 42);

      const linhas = entregas.flatMap((entrega) =>
        (Array.isArray(entrega.itens) ? entrega.itens : []).map((item) => [
          dataBrasileira(entrega.data_entrega),
          entrega.funcionario?.nome || "—",
          item.nome || "—",
          item.ca || "—",
          String(item.quantidade ?? "—"),
          entrega.status || "—",
        ])
      );

      autoTable(doc, {
        startY: 50,
        head: [["Data", "Funcionário", "EPI", "CA", "Qtd.", "Status"]],
        body: linhas,
        theme: "grid",
        headStyles: { fillColor: [35, 61, 101] },
        styles: { fontSize: 8 },
        margin: { left: 14, right: 14 },
      });
      doc.save("relatorio-registros-do-banco.pdf");
    } catch (error) {
      setErro(`Não foi possível gerar o relatório: ${error.message}`);
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="modulo-layout">
      <Sidebar />
      <main className="modulo-content">
        <header className="modulo-header">
          <div>
            <h1>Relatórios</h1>
            <p>Indicadores calculados a partir dos dados do Supabase.</p>
          </div>
          <button
            type="button"
            className="modulo-botao"
            onClick={gerarPDF}
            disabled={carregando || gerando || (funcionarios?.length === 0 && entregas?.length === 0)}
          >
            <Download size={17} />
            {gerando ? "Gerando..." : "Exportar PDF"}
          </button>
        </header>

        {erro && <p className="relatorios-feedback" role="alert"><TriangleAlert size={17} />{erro}</p>}

        <div className="modulo-cards">
          <div className="modulo-card"><Users size={21} /><span>Funcionários cadastrados</span><strong>{carregando ? "…" : funcionarios === null ? "—" : funcionarios.length}</strong></div>
          <div className="modulo-card"><PackageCheck size={21} /><span>Entregas registradas</span><strong>{carregando ? "…" : entregas === null ? "—" : entregas.length}</strong></div>
          <div className="modulo-card"><CheckCircle2 size={21} /><span>Entregas confirmadas</span><strong>{carregando ? "…" : entregas === null ? "—" : confirmadas}</strong></div>
          <div className="modulo-card"><TriangleAlert size={21} /><span>Aguardando confirmação</span><strong>{carregando ? "…" : entregas === null ? "—" : pendentes}</strong></div>
        </div>

        <section className="modulo-painel relatorios-painel">
          <div className="relatorios-titulo">
            <FileBarChart size={20} />
            <div>
              <h2>Dados incluídos</h2>
              <p>O relatório apresenta apenas registros existentes no Supabase.</p>
            </div>
          </div>
          <div className="relatorios-linhas">
            <div><span>Funcionários</span><strong>{carregando ? "…" : funcionarios === null ? "—" : funcionarios.length}</strong></div>
            <div><span>Entregas confirmadas</span><strong>{carregando ? "…" : entregas === null ? "—" : confirmadas}</strong></div>
            <div><span>Entregas pendentes</span><strong>{carregando ? "…" : entregas === null ? "—" : pendentes}</strong></div>
          </div>
        </section>
      </main>
    </div>
  );
}
