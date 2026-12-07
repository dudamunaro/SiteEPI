create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.unschedule(jobid)
  from cron.job
 where jobname = 'epi-lifecycle-alerts';

select cron.schedule(
  'epi-lifecycle-alerts',
  '0 12 * * *',
  $job$
    select net.http_post(
      url := (
        select decrypted_secret
          from vault.decrypted_secrets
         where name = 'epi_lifecycle_supabase_url'
      ) || '/functions/v1/enviar-alertas-troca-epi',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          select decrypted_secret
            from vault.decrypted_secrets
           where name = 'epi_lifecycle_service_role_key'
        ),
        'apikey', (
          select decrypted_secret
            from vault.decrypted_secrets
           where name = 'epi_lifecycle_service_role_key'
        )
      ),
      body := '{}'::jsonb
    );
  $job$
);
