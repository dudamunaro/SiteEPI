import { jsPDF } from "jspdf";
import { supabase } from "./supabase";

function formatarData(data) {
  if (!data) return "";
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export async function listarFuncionarios() {
  const { data, error } = await supabase
    .from("funcionarios")
    .select("id, nome, matricula, email, cargo, setor, ativo")
    .order("nome");

  if (error) {
    throw new Error(`Não foi possível carregar os funcionários: ${error.message}`);
  }

  return data || [];
}

export async function obterFuncionario(id) {
  const { data, error } = await supabase
    .from("funcionarios")
    .select("id, nome, cpf, matricula, data_nascimento, telefone, email, cargo, setor, data_admissao, ativo")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Não foi possível carregar o funcionário: ${error.message}`);
  }

  return data;
}

export async function carregarFuncionariosAtivos() {
  const funcionarios = await listarFuncionarios();
  return funcionarios.filter((funcionario) => funcionario.ativo);
}

export async function criarEntrega(dados) {
  const { data, error } = await supabase.rpc("criar_entrega_pendente", {
    p_funcionario: dados.funcionario,
    p_itens: dados.itens,
    p_data_entrega: dados.dataEntrega,
    p_motivo: dados.motivo,
    p_observacoes: dados.observacoes || null,
  });

  if (error) {
    throw new Error(`Não foi possível registrar a entrega: ${error.message}`);
  }

  return data;
}

export async function listarEntregas() {
  const { data, error } = await supabase.rpc("listar_entregas_empresa");

  if (error) {
    throw new Error(`Não foi possível carregar as entregas: ${error.message}`);
  }

  return data || [];
}

export async function obterEntregaPorToken(token) {
  const { data, error } = await supabase.rpc("obter_entrega_por_token", {
    p_token: token,
  });

  if (error) {
    throw new Error(`Não foi possível abrir esta entrega: ${error.message}`);
  }

  return data;
}

export async function confirmarEntrega(token, assinatura) {
  const { data, error } = await supabase.rpc("confirmar_entrega_por_token", {
    p_token: token,
    p_assinatura: assinatura,
  });

  if (error) {
    throw new Error(`Não foi possível confirmar o recebimento: ${error.message}`);
  }

  return data;
}

export function gerarComprovanteEntrega(entrega) {
  const doc = new jsPDF();
  const margem = 16;
  const funcionario = entrega.funcionario || {};
  const itens = Array.isArray(entrega.itens) ? entrega.itens : [];
  let y = 22;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(35, 61, 101);
  doc.text("COMPROVANTE DE ENTREGA DE EPI", margem, y);

  y += 12;
  doc.setDrawColor(35, 61, 101);
  doc.line(margem, y, 194, y);
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(45, 55, 72);
  doc.text(`Funcionário: ${funcionario.nome || "Não informado"}`, margem, y);
  y += 7;
  doc.text(`Matrícula: ${funcionario.matricula || "Não informada"}`, margem, y);
  y += 7;
  doc.text(`Cargo: ${funcionario.cargo || "Não informado"}`, margem, y);
  y += 7;
  doc.text(`Data da entrega: ${entrega.data_entrega || ""}`, margem, y);
  y += 7;
  doc.text(`Motivo: ${entrega.motivo || ""}`, margem, y);
  y += 7;

  if (entrega.observacoes) {
    const linhas = doc.splitTextToSize(`Observações: ${entrega.observacoes}`, 178);
    doc.text(linhas, margem, y);
    y += linhas.length * 5 + 2;
  }

  y += 5;
  doc.setFont("helvetica", "bold");
  doc.text("Equipamentos recebidos", margem, y);
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.text("Equipamento / CA", margem, y);
  doc.text("Quantidade", 165, y);
  y += 2;
  doc.line(margem, y, 194, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  for (const item of itens) {
    const descricao = doc.splitTextToSize(
      `${item.nome || "EPI"} - CA ${item.ca || "N/I"}${
        item.data_troca ? `\nTroca prevista: ${formatarData(item.data_troca)}` : ""
      }`,
      140
    );
    if (y + Math.max(descricao.length * 5, 6) > 225) {
      doc.addPage();
      y = 20;
    }
    doc.text(descricao, margem, y);
    doc.text(String(item.quantidade || 0), 169, y);
    y += Math.max(descricao.length * 5, 6) + 2;
  }

  if (y + 28 > 245) {
    doc.addPage();
    y = 20;
  }
  y += 9;
  doc.setFont("helvetica", "bold");
  doc.text("Declaração de recebimento", margem, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  const declaracao = doc.splitTextToSize(
    "Declaro que conferi e recebi os equipamentos de proteção individual relacionados neste comprovante e estou ciente das orientações de utilização, conservação e responsabilidade pelos itens.",
    178
  );
  doc.text(declaracao, margem, y);
  y += declaracao.length * 5 + 4;

  if (entrega.assinatura_data) {
    if (y + 32 > 265) {
      doc.addPage();
      y = 20;
    }
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.text("Assinatura eletrônica do destinatário", margem, y);
    y += 4;
    doc.addImage(entrega.assinatura_data, "PNG", margem, y, 64, 24);
    y += 30;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Recebimento confirmado em: ${entrega.signed_at ? new Date(entrega.signed_at).toLocaleString("pt-BR") : "Não confirmado"}`,
    margem,
    Math.min(y + 4, 275)
  );
  doc.text(
    "A assinatura foi registrada eletronicamente neste sistema.",
    margem,
    Math.min(y + 10, 281)
  );

  doc.save(`comprovante-entrega-${entrega.id || "epi"}.pdf`);
}
