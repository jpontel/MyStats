-- Permite o dono editar/remover as PRÓPRIAS refeições pelo dashboard web.
-- Continua sem política de INSERT via RLS (D5 revisada: web não cria
-- registro novo, só edita/remove o que já existe via refeicoes.descricao/
-- calorias/proteina_g/tipo_refeicao — ver docs/arquitetura-mystats.md).

create policy refeicao_update_proprio on refeicao
    for update using (usuario_id = auth.uid())
    with check (usuario_id = auth.uid());

create policy refeicao_delete_proprio on refeicao
    for delete using (usuario_id = auth.uid());
