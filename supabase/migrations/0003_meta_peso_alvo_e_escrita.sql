-- Adiciona peso-alvo (opcional, par calorias/proteína continua obrigatório)
-- e políticas de escrita em `meta`, hoje só-leitura pelo dashboard web.
-- Reeditar a meta no mesmo dia faz upsert (ver 0003 action) — por isso
-- INSERT e UPDATE precisam estar liberados, não só INSERT.

alter table meta
    add column meta_peso_kg numeric,
    add column peso_meta_data date;

create policy meta_insert_proprio on meta
    for insert with check (usuario_id = auth.uid());

create policy meta_update_proprio on meta
    for update using (usuario_id = auth.uid())
    with check (usuario_id = auth.uid());
