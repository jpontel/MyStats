-- Migração de dados — planilha "Diário alimentar" (Google Sheets) do dono.
-- Referência: docs/arquitetura-mystats.md, D10.
--
-- Idempotente: apaga as linhas já migradas (origem='migracao_planilha') do
-- dono antes de reinserir — seguro rodar mais de uma vez.
--
-- Horários reconstruídos a partir da coluna "Observação" da planilha quando
-- ela menciona um horário explícito ("Feito às Xh"); nos demais casos, usei
-- um horário padrão por tipo de refeição. A linha do jantar de 27/11 foi
-- comida às 00h40 do dia 28 segundo a observação, mas a própria planilha
-- CONTA esse valor no dia 27 (confirmado batendo com a aba "Resumo":
-- 530+1000+305=1835 kcal em 27/11) — por isso o horário foi fixado em
-- 23:55 de 27/11 (fuso America/Sao_Paulo, D11), preservando o dia em que a
-- planilha já consolidava esse valor.
--
-- Conferido ponto a ponto contra a aba "Resumo" da planilha antes de rodar:
-- 27/11 = 1835 kcal / 84 g · 28/11 = 3365 kcal / 151 g · 29/11 = 540 kcal / 24 g.

do $$
declare
    v_usuario_id uuid;
begin
    select id into v_usuario_id from usuario where eh_dono limit 1;
    if v_usuario_id is null then
        raise exception 'Nenhum usuario com eh_dono=true — rode o setup de supabase/README.md primeiro.';
    end if;

    delete from refeicao where usuario_id = v_usuario_id and origem = 'migracao_planilha';
    delete from registro_peso where usuario_id = v_usuario_id and origem = 'migracao_planilha';

    insert into refeicao (usuario_id, registrado_em, tipo_refeicao, descricao, calorias, proteina_g, origem) values
        (v_usuario_id, '2026-11-27T08:00:00-03:00', 'cafe_da_manha', '1 pão francês + ovo mexido (3 ovos) com tomate + café com leite (250 ml)', 530, 30, 'migracao_planilha'),
        (v_usuario_id, '2026-11-27T18:00:00-03:00', 'almoco', 'Arroz, feijão, farofa, 4 linguiças de soja e batata frita (500 g no total)', 1000, 36, 'migracao_planilha'),
        (v_usuario_id, '2026-11-27T23:55:00-03:00', 'jantar', '1 pão francês com 1 ovo + 250 ml de iogurte Batavo Pense Zero (zero lactose)', 305, 18, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T12:00:00-03:00', 'cafe_da_manha', '1 pão francês com 2 fatias de queijo + café com leite (250 ml)', 410, 20, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T12:30:00-03:00', 'almoco', 'Poke Veggie Tofu (Sushiaki): arroz, tofu, edamame, cenoura, tomate, pepino, macarrão crocante, molho e gergelim', 560, 25, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T12:35:00-03:00', 'almoco', 'Fanta Uva (350 ml)', 80, 0, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T15:30:00-03:00', 'lanche', '350 ml de leite Tirol integral zero lactose com 2 colheres de sopa de Toddy + 3 g de creatina', 285, 12, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T19:00:00-03:00', 'jantar', '2 pães franceses com ovos mexidos (4 ovos)', 630, 34, 'migracao_planilha'),
        (v_usuario_id, '2026-11-28T22:30:00-03:00', 'jantar', '5 pedaços grandes de pizza de queijo e tomate', 1400, 60, 'migracao_planilha'),
        (v_usuario_id, '2026-11-29T10:30:00-03:00', 'cafe_da_manha', 'Meia fatia de pizza de queijo e tomate', 140, 6, 'migracao_planilha'),
        (v_usuario_id, '2026-11-29T12:55:00-03:00', 'lanche', 'Café com leite (250 ml) + 1 fatia de pizza de queijo e tomate', 400, 18, 'migracao_planilha');

    insert into registro_peso (usuario_id, registrado_em, peso_kg, origem) values
        (v_usuario_id, '2026-11-26', 60.0, 'migracao_planilha');
end $$;
