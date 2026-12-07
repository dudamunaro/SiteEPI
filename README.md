# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Publicação do site (Vercel + Supabase)

O frontend pode ser hospedado na Vercel e continuar sendo editado no VS Code.
Conecte o repositório GitHub à Vercel para que cada atualização enviada à branch
de produção gere uma nova publicação. Configure o projeto da Vercel com:

- **Root Directory:** `./` (o repositório contém diretamente o app Vite)
- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Node.js Version:** 22.x

Cadastre nas variáveis de ambiente da Vercel, para Production e Preview:

- `VITE_SUPABASE_URL`: URL do projeto Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: chave publicável do projeto Supabase.

Essas variáveis `VITE_` são incluídas no frontend e ficam visíveis no navegador.
Use somente a chave publicável; nunca cadastre `service_role`, `RESEND_API_KEY`
ou qualquer outra credencial privada no frontend ou nas variáveis `VITE_`.
Depois de cadastrá-las ou alterá-las, faça uma nova publicação.

O arquivo [`vercel.json`](./vercel.json) envia rotas do React Router, como
`/confirmar-entrega/:token`, para o app sem interferir nos arquivos estáticos.
Isso permite abrir links diretamente ou atualizar a página nessas rotas.

### Login com nome de usuário

O Supabase continua guardando o e-mail da conta, mas o login diário pode usar
um nome de usuário único. Para habilitar esse fluxo no projeto Supabase:

1. Aplique
   [`20261207120000_username_login.sql`](./supabase/migrations/20261207120000_username_login.sql)
   no SQL Editor.
2. Publique a Edge Function com `supabase functions deploy login-com-usuario`.
   A configuração em `supabase/config.jsonc` desativa a verificação JWT somente
   para essa função, pois ela inicia uma sessão sem que o usuário já esteja
   autenticado.
3. Cada pessoa escolhe seu nome pelo link **Primeiro acesso ou esqueceu o nome
   de usuário?**, validando primeiro o e-mail e a senha atuais. Depois, entra
   pelo nome de usuário e pela mesma senha. O nome deve ter de 3 a 32
   caracteres: letras sem acento, números, ponto, hífen ou sublinhado.

O mapeamento do nome para o e-mail ocorre somente na Edge Function; a função
SQL que consulta o e-mail só pode ser executada com a chave `service_role`.
Essa chave permanece nos secrets internos do Supabase e nunca deve ser usada
no frontend. Se o site passar a usar outro domínio, adicione a origem permitida
em `supabase/functions/login-com-usuario/index.ts` e publique a função de novo.

Antes de liberar o endereço público, configure o domínio de produção em
**Authentication → URL Configuration** no Supabase (Site URL e Redirect URLs).
O banco, as políticas RLS, as migrations e as Edge Functions continuam no
Supabase: hospedar o frontend não aplica migrations nem publica funções. Siga
as instruções abaixo para confirmar que os recursos do Supabase necessários já
estão configurados.

## Confirmação de entrega de EPI

O fluxo de entrega usa o Supabase configurado no `.env.local` e requer que o
usuário esteja autenticado, vinculado a uma empresa e tenha o papel `admin` ou
`operador`. Os funcionários ativos são carregados da tabela `funcionarios`.

Antes de usar o sistema, aplique os arquivos SQL em
[`supabase/migrations/`](./supabase/migrations/) no SQL Editor do projeto
Supabase. Isso inclui a permissão para cada usuário autenticado ler somente a
própria linha em `perfis`, o acesso de funcionários restrito à própria empresa
e as funções de confirmação de entrega. Depois,
publique o site em um endereço HTTPS acessível pelo destinatário. A rota
`/confirmar-entrega/:token` precisa ser servida pelo fallback SPA do host para
abrir diretamente pelo link.

O token aleatório dá acesso à visualização e confirmação daquela entrega; as
operações públicas são limitadas às funções SQL, sem acesso público direto à
tabela. A assinatura capturada na tela é uma confirmação eletrônica simples e
não substitui certificado digital nem validação biométrica de identidade.

## Integrações de EPIs, estoque, inspeções e treinamentos

A migration
[`20261202185503_missing_integrations.sql`](./supabase/migrations/20261202185503_missing_integrations.sql)
cria o catálogo de EPIs, saldo e histórico de movimentações, inspeções por tipo
de EPI/CA, registros de treinamento por funcionário e configurações por empresa.
Ela pressupõe que as migrations anteriores de funcionários e entregas já foram
aplicadas. Aplique-a no SQL Editor do mesmo projeto Supabase antes de publicar a
versão atualizada do site.

As tabelas são isoladas por `empresa_id` e protegidas por RLS para os papéis
`admin` e `operador`. Entradas de estoque são registradas pela função
`registrar_movimentacao_estoque`. Entregas novas usam EPIs do catálogo; o saldo
é descontado somente depois da assinatura, na mesma transação que confirma a
entrega. Links de confirmação pendentes não reservam saldo, portanto o saldo é
validado novamente no momento da assinatura. Entregas antigas sem vínculo ao
catálogo continuam disponíveis, sem movimentar estoque.

Inspeções registram o resultado por tipo de EPI e não alteram a quantidade.
Treinamentos guardam curso, funcionário, realização, validade e um link
opcional para o certificado; o arquivo do certificado não é enviado ou
armazenado pelo site.

## Vida útil e avisos de troca de EPI

A migration
[`20261206163000_epi_lifecycle_alerts.sql`](./supabase/migrations/20261206163000_epi_lifecycle_alerts.sql)
adiciona a vida útil em dias no registro de entrada do estoque. Ao confirmar
uma entrega assinada, o sistema calcula e guarda a data prevista para troca;
uma nova entrega do mesmo EPI ao funcionário encerra o aviso anterior. O
número de dias de antecedência é configurado em **Configurações da empresa**.

Por enquanto, os avisos diários são enviados somente por e-mail:

1. Aplique a migration acima no SQL Editor do Supabase. Depois, execute
   [`20261206170000_email_only_epi_alerts.sql`](./supabase/migrations/20261206170000_email_only_epi_alerts.sql)
   para que os avisos já enviados por e-mail não sejam repetidos por falta de
   configuração do WhatsApp. Se a migration anterior já foi aplicada, execute
   somente esta nova migration.
2. Publique a função `enviar-alertas-troca-epi` com
   `supabase functions deploy enviar-alertas-troca-epi`.
3. Configure os secrets da Edge Function `RESEND_API_KEY` e
   `ALERT_EMAIL_FROM`.
4. No Vault do Supabase, crie os secrets `epi_lifecycle_supabase_url` e
   `epi_lifecycle_service_role_key` com a URL do projeto e a service-role key.
   Não coloque essas credenciais no código nem no `.env` do site.
5. Execute [`supabase/schedule_epi_alerts.sql`](./supabase/schedule_epi_alerts.sql)
   no SQL Editor. O job chama a função diariamente às 12:00 UTC.
6. Em **Configurações da empresa**, preencha o e-mail do administrador e
   escolha a antecedência do aviso.

Falhas de configuração ou do provedor deixam o aviso pendente para nova
tentativa no próximo ciclo.

## Catálogo de referência de CA

Depois da migration de integrações, execute no SQL Editor, nesta ordem, a
migration
[`20261202185504_epi_reference_catalog.sql`](./supabase/migrations/20261202185504_epi_reference_catalog.sql)
e os nove scripts `20261202185505_epi_reference_catalog_seed_01.sql` até
`20261202185513_epi_reference_catalog_seed_09.sql`, disponíveis em
[`supabase/migrations/`](./supabase/migrations/). A migration cria a tabela e a
consulta paginada usada pela aba **Catálogo de referência**; os nove scripts
carregam, em lotes menores, os 14.698 CAs. Execute cada arquivo separadamente.
Os lotes podem ser reaplicados sem duplicar os CAs. Por fim, execute
[`20261202185514_public_epi_reference_catalog.sql`](./supabase/migrations/20261202185514_public_epi_reference_catalog.sql)
para permitir a leitura anônima somente do catálogo público de CAs; os dados e
o estoque de cada empresa continuam protegidos por autenticação e RLS.

Esse catálogo não cria saldo nem itens para nenhuma empresa. Para usar um CA no
estoque, selecione **Cadastrar na empresa** e informe os dados de estoque no
cadastro próprio da empresa. A consulta dos CAs é pública; o estoque e as
operações da empresa continuam exigindo autenticação.
