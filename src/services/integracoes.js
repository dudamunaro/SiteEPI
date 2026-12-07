import { supabase } from "./supabase";

async function obterContextoEmpresa() {
  const {
    data: { user },
    error: erroUsuario,
  } = await supabase.auth.getUser();

  if (erroUsuario) {
    throw new Error(`Não foi possível validar a sessão: ${erroUsuario.message}`);
  }
  if (!user) {
    throw new Error("Sua sessão expirou. Faça login novamente.");
  }

  const { data: perfil, error: erroPerfil } = await supabase
    .from("perfis")
    .select("empresa_id, papel")
    .eq("id", user.id)
    .single();

  if (erroPerfil) {
    throw new Error(`Não foi possível carregar seu perfil: ${erroPerfil.message}`);
  }
  if (!perfil?.empresa_id || !["admin", "operador"].includes(perfil.papel)) {
    throw new Error("Seu perfil não tem permissão para gerenciar estes dados.");
  }

  return { user, empresaId: perfil.empresa_id };
}

function validarResultado(data, error, mensagem) {
  if (error) {
    throw new Error(`${mensagem}: ${error.message}`);
  }
  return data;
}

export async function buscarCatalogoEpiReferencia({
  busca = "",
  limite = 50,
  offset = 0,
} = {}) {
  const { data, error } = await supabase.rpc("buscar_catalogo_epi_referencia", {
    p_busca: busca,
    p_limite: limite,
    p_offset: offset,
  });
  const resultado = validarResultado(
    data,
    error,
    "Não foi possível consultar o catálogo de referência"
  );

  if (
    !resultado ||
    !Array.isArray(resultado.items) ||
    typeof resultado.total !== "number"
  ) {
    throw new Error("O catálogo de referência retornou dados inválidos.");
  }

  return resultado;
}

export async function listarEpis({ somenteAtivos = false } = {}) {
  const episQuery = supabase
    .from("epis_catalogo")
    .select("id, nome, categoria, ca, descricao, unidade, estoque_minimo, ativo, vida_util_dias")
    .order("nome");
  if (somenteAtivos) episQuery.eq("ativo", true);

  const [episResult, estoqueResult] = await Promise.all([
    episQuery,
    supabase.from("estoque_epis").select("epi_id, quantidade"),
  ]);
  const epis = validarResultado(
    episResult.data,
    episResult.error,
    "Não foi possível carregar os EPIs"
  );
  const saldos = validarResultado(
    estoqueResult.data,
    estoqueResult.error,
    "Não foi possível carregar o estoque"
  );
  const estoquePorEpi = new Map(
    saldos.map((saldo) => [saldo.epi_id, saldo.quantidade])
  );

  return epis.map((epi) => ({
    ...epi,
    quantidade: estoquePorEpi.get(epi.id) || 0,
  }));
}

export async function criarEpi(dados) {
  const { user, empresaId } = await obterContextoEmpresa();
  const { error } = await supabase.from("epis_catalogo").insert({
    empresa_id: empresaId,
    created_by: user.id,
    nome: dados.nome.trim(),
    categoria: dados.categoria.trim() || "Geral",
    ca: dados.ca.trim() || null,
    descricao: dados.descricao.trim() || null,
    unidade: dados.unidade.trim() || "unidade",
    estoque_minimo: Number(dados.estoque_minimo) || 0,
  });
  validarResultado(null, error, "Não foi possível cadastrar o EPI");
}

export async function alterarStatusEpi(id, ativo) {
  const { error } = await supabase
    .from("epis_catalogo")
    .update({ ativo, updated_at: new Date().toISOString() })
    .eq("id", id);
  validarResultado(null, error, "Não foi possível atualizar o EPI");
}

export async function registrarMovimentacao(dados) {
  const vidaUtil = String(dados.vida_util_dias ?? "").trim();
  const vidaUtilDias = vidaUtil ? Number(vidaUtil) : null;
  if (
    vidaUtilDias !== null &&
    (!Number.isSafeInteger(vidaUtilDias) || vidaUtilDias < 1 || vidaUtilDias > 36500)
  ) {
    throw new Error("A vida útil deve ser um número inteiro entre 1 e 36500 dias.");
  }

  const { data, error } = await supabase.rpc("registrar_entrada_estoque", {
    p_epi_id: dados.epi_id,
    p_quantidade: Number(dados.quantidade),
    p_data: dados.data_movimentacao,
    p_fornecedor: dados.fornecedor || null,
    p_documento: dados.documento || null,
    p_observacoes: dados.observacoes || null,
    p_vida_util_dias: vidaUtilDias,
  });
  return validarResultado(data, error, "Não foi possível registrar a movimentação");
}

export async function listarMovimentacoes() {
  const { data, error } = await supabase
    .from("movimentacoes_estoque")
    .select("id, epi_id, tipo, quantidade, saldo_apos, data_movimentacao, fornecedor, documento, observacoes, entrega_id, created_at")
    .order("data_movimentacao", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(500);
  const movimentacoes = validarResultado(
    data,
    error,
    "Não foi possível carregar o histórico de estoque"
  );
  const epis = await listarEpis();
  const episPorId = new Map(epis.map((epi) => [epi.id, epi]));

  return movimentacoes.map((movimentacao) => ({
    ...movimentacao,
    epi: episPorId.get(movimentacao.epi_id) || null,
  }));
}

export async function listarInspecoes() {
  const { data, error } = await supabase
    .from("inspecoes_epi")
    .select("id, epi_id, data_inspecao, resultado, observacoes, created_at")
    .order("data_inspecao", { ascending: false })
    .order("created_at", { ascending: false });
  const inspecoes = validarResultado(
    data,
    error,
    "Não foi possível carregar as inspeções"
  );
  const epis = await listarEpis();
  const episPorId = new Map(epis.map((epi) => [epi.id, epi]));

  return inspecoes.map((inspecao) => ({
    ...inspecao,
    epi: episPorId.get(inspecao.epi_id) || null,
  }));
}

export async function criarInspecao(dados) {
  const { user, empresaId } = await obterContextoEmpresa();
  const { error } = await supabase.from("inspecoes_epi").insert({
    empresa_id: empresaId,
    epi_id: dados.epi_id,
    data_inspecao: dados.data_inspecao,
    resultado: dados.resultado,
    observacoes: dados.observacoes.trim() || null,
    created_by: user.id,
  });
  validarResultado(null, error, "Não foi possível registrar a inspeção");
}

export async function listarTreinamentos() {
  const [treinamentosResult, funcionariosResult] = await Promise.all([
    supabase
      .from("treinamentos_funcionarios")
      .select("id, funcionario_id, nome_curso, data_realizacao, data_validade, instrutor, entidade, certificado_url, observacoes, created_at")
      .order("data_realizacao", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("funcionarios")
      .select("id, nome, matricula")
      .order("nome"),
  ]);
  const treinamentos = validarResultado(
    treinamentosResult.data,
    treinamentosResult.error,
    "Não foi possível carregar os treinamentos"
  );
  const funcionarios = validarResultado(
    funcionariosResult.data,
    funcionariosResult.error,
    "Não foi possível carregar os funcionários"
  );
  const funcionariosPorId = new Map(
    funcionarios.map((funcionario) => [funcionario.id, funcionario])
  );

  return treinamentos.map((treinamento) => ({
    ...treinamento,
    funcionario: funcionariosPorId.get(treinamento.funcionario_id) || null,
  }));
}

export async function criarTreinamento(dados) {
  const { user, empresaId } = await obterContextoEmpresa();
  const { error } = await supabase.from("treinamentos_funcionarios").insert({
    empresa_id: empresaId,
    funcionario_id: dados.funcionario_id,
    nome_curso: dados.nome_curso.trim(),
    data_realizacao: dados.data_realizacao,
    data_validade: dados.data_validade || null,
    instrutor: dados.instrutor.trim() || null,
    entidade: dados.entidade.trim() || null,
    certificado_url: dados.certificado_url.trim() || null,
    observacoes: dados.observacoes.trim() || null,
    created_by: user.id,
  });
  validarResultado(null, error, "Não foi possível registrar o treinamento");
}

export async function obterConfiguracoesEmpresa() {
  const { empresaId } = await obterContextoEmpresa();
  const { data, error } = await supabase
    .from("configuracoes_empresa")
    .select("empresa_id, nome_empresa, cnpj, contato, telefone, email, endereco, dias_aviso_troca")
    .eq("empresa_id", empresaId)
    .maybeSingle();
  return validarResultado(data, error, "Não foi possível carregar as configurações");
}

export async function salvarConfiguracoesEmpresa(dados) {
  const { user, empresaId } = await obterContextoEmpresa();
  const diasAvisoTroca = Number(dados.dias_aviso_troca);
  if (!Number.isSafeInteger(diasAvisoTroca) || diasAvisoTroca < 0 || diasAvisoTroca > 365) {
    throw new Error("A antecedência do aviso deve ser um número inteiro entre 0 e 365 dias.");
  }

  const { error } = await supabase.from("configuracoes_empresa").upsert(
    {
      empresa_id: empresaId,
      nome_empresa: dados.nome_empresa.trim() || null,
      cnpj: dados.cnpj.trim() || null,
      contato: dados.contato.trim() || null,
      telefone: dados.telefone.trim() || null,
      email: dados.email.trim() || null,
      endereco: dados.endereco.trim() || null,
      dias_aviso_troca: diasAvisoTroca,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "empresa_id" }
  );
  validarResultado(null, error, "Não foi possível salvar as configurações");
}
