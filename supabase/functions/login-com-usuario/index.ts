const supabaseUrl = Deno.env.get("SUPABASE_URL");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const allowedOrigins = new Set([
  "https://site-epi-three.vercel.app",
  "http://localhost:5173",
]);

function headersCors(origin: string) {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });

  if (allowedOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

function resposta(
  dados: Record<string, unknown>,
  status: number,
  headers: Headers,
) {
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(dados), { status, headers });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin") ?? "";
  const corsHeaders = headersCors(origin);

  if (request.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return resposta({ error: "Origem não permitida." }, 403, corsHeaders);
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return resposta({ error: "Método não permitido." }, 405, corsHeaders);
  }

  if (origin && !allowedOrigins.has(origin)) {
    return resposta({ error: "Origem não permitida." }, 403, corsHeaders);
  }

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return resposta({ error: "Configuração de autenticação indisponível." }, 500, corsHeaders);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return resposta({ error: "Requisição inválida." }, 400, corsHeaders);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return resposta({ error: "Requisição inválida." }, 400, corsHeaders);
  }

  const body = payload as Record<string, unknown>;
  const nomeUsuario = typeof body.nome_usuario === "string"
    ? body.nome_usuario.trim().toLowerCase()
    : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (
    !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(nomeUsuario) ||
    !password ||
    password.length > 1024
  ) {
    return resposta({ error: "Nome de usuário ou senha inválidos." }, 400, corsHeaders);
  }

  let consultaUsuario: Response;
  try {
    consultaUsuario = await fetch(
      `${supabaseUrl}/rest/v1/rpc/resolver_email_login_nome`,
      {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_nome_usuario: nomeUsuario }),
      },
    );
  } catch {
    return resposta({ error: "Não foi possível validar o nome de usuário." }, 502, corsHeaders);
  }

  if (!consultaUsuario.ok) {
    return resposta({ error: "Não foi possível validar o nome de usuário." }, 502, corsHeaders);
  }

  let emailEncontrado: unknown;
  try {
    emailEncontrado = await consultaUsuario.json();
  } catch {
    return resposta({ error: "Não foi possível validar o nome de usuário." }, 502, corsHeaders);
  }
  const email = typeof emailEncontrado === "string"
    ? emailEncontrado
    : "usuario-inexistente@invalid.invalid";

  let autenticacao: Response;
  try {
    autenticacao = await fetch(
      `${supabaseUrl}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      },
    );
  } catch {
    return resposta({ error: "O serviço de login está indisponível." }, 502, corsHeaders);
  }

  if (autenticacao.status === 429) {
    return resposta(
      { error: "Muitas tentativas. Aguarde antes de tentar novamente." },
      429,
      corsHeaders,
    );
  }

  if (autenticacao.status >= 500) {
    return resposta({ error: "O serviço de login está indisponível." }, 502, corsHeaders);
  }

  if (!autenticacao.ok) {
    return resposta({ error: "Nome de usuário ou senha inválidos." }, 401, corsHeaders);
  }

  let sessao: unknown;
  try {
    sessao = await autenticacao.json();
  } catch {
    return resposta({ error: "O serviço de login retornou uma resposta inválida." }, 502, corsHeaders);
  }

  if (!sessao || typeof sessao !== "object" || Array.isArray(sessao)) {
    return resposta({ error: "O serviço de login retornou uma resposta inválida." }, 502, corsHeaders);
  }

  const dadosSessao = sessao as Record<string, unknown>;
  const accessToken = dadosSessao.access_token;
  const refreshToken = dadosSessao.refresh_token;
  if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
    return resposta({ error: "O serviço de login retornou uma resposta inválida." }, 502, corsHeaders);
  }

  return resposta(
    {
      access_token: accessToken,
      refresh_token: refreshToken,
    },
    200,
    corsHeaders,
  );
});
