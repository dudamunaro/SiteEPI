const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

function dataBrasileira(data: string) {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

function texto(valor: unknown) {
  return String(valor ?? "").trim();
}

async function respostaErro(response: Response, provedor: string) {
  if (response.ok) return;
  const detalhe = (await response.text()).slice(0, 500);
  throw new Error(`${provedor} respondeu ${response.status}: ${detalhe}`);
}

async function atualizarAlerta(id: string, dados: Record<string, unknown>) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/avisos_troca_epi?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: {
        apikey: serviceRoleKey!,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(dados),
    }
  );
  await respostaErro(response, "Supabase");
}

async function enviarEmail(alerta: Record<string, unknown>) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const remetente = Deno.env.get("ALERT_EMAIL_FROM");
  const destinatario = texto(alerta.email_admin);
  if (!apiKey || !remetente || !destinatario) {
    throw new Error("Configure RESEND_API_KEY, ALERT_EMAIL_FROM e o e-mail da empresa.");
  }

  const funcionario = texto(alerta.funcionario_nome);
  const epi = texto(alerta.epi_nome);
  const dataTroca = dataBrasileira(texto(alerta.data_troca));
  const ca = texto(alerta.epi_ca);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: remetente,
      to: [destinatario],
      subject: `Troca de EPI necessária até ${dataTroca}`,
      text: [
        `O EPI ${epi}${ca ? ` (CA ${ca})` : ""}, entregue a ${funcionario},`,
        `precisa ser trocado até ${dataTroca}.`,
        `Quantidade entregue: ${texto(alerta.quantidade)}.`,
        `Vida útil cadastrada: ${texto(alerta.vida_util_dias)} dias.`,
        `Empresa: ${texto(alerta.nome_empresa)}`,
      ].join("\n"),
    }),
  });
  await respostaErro(response, "Resend");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Método não permitido", { status: 405 });
  }
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json(
      { error: "SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configurados." },
      { status: 500 }
    );
  }
  if (request.headers.get("Authorization") !== `Bearer ${serviceRoleKey}`) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/listar_alertas_troca_epi_pendentes`,
    {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    }
  );
  if (!response.ok) {
    await respostaErro(response, "Supabase");
    return Response.json({ error: "Não foi possível consultar os avisos." }, { status: 502 });
  }

  const alertas = await response.json() as Record<string, unknown>[];
  const resultados = { email: 0, falhas: [] as string[] };

  for (const alerta of alertas) {
    const id = texto(alerta.alert_id);
    if (!id) {
      resultados.falhas.push("Aviso sem identificador retornado pelo banco.");
      continue;
    }

    if (!alerta.email_enviado_em) {
      try {
        await enviarEmail(alerta);
        await atualizarAlerta(id, {
          email_enviado_em: new Date().toISOString(),
          email_erro: null,
        });
        resultados.email += 1;
      } catch (error) {
        const mensagem = error instanceof Error ? error.message : "Erro desconhecido no e-mail.";
        resultados.falhas.push(`${id} (e-mail): ${mensagem}`);
        await atualizarAlerta(id, { email_erro: mensagem.slice(0, 1000) });
      }
    }

  }

  const status = resultados.falhas.length ? 502 : 200;
  return Response.json(
    { processados: alertas.length, ...resultados },
    { status }
  );
});
