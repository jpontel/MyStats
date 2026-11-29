import type { SupabaseClient } from "@supabase/supabase-js";

import { diasAtras, limitesDoDia } from "./tempo";

export type Refeicao = {
  id: string;
  registrado_em: string;
  tipo_refeicao: string;
  descricao: string;
  calorias: number;
  proteina_g: number;
};

export type RegistroPeso = {
  registrado_em: string;
  peso_kg: number;
};

export type Meta = {
  meta_calorias: number;
  meta_proteina_g: number;
  vigente_desde: string;
} | null;

export type TotalDiario = {
  dia: string;
  total_calorias: number;
  total_proteina_g: number;
};

/** Meta ativa num dia: a de `vigente_desde` mais recente que seja <= esse dia. */
export async function obterMetaAtiva(supabase: SupabaseClient, dia: string): Promise<Meta> {
  const { data } = await supabase
    .from("meta")
    .select("meta_calorias, meta_proteina_g, vigente_desde")
    .lte("vigente_desde", dia)
    .order("vigente_desde", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export async function obterRefeicoesDoDia(
  supabase: SupabaseClient,
  dia: string,
): Promise<Refeicao[]> {
  const { inicio, fim } = limitesDoDia(dia);
  const { data } = await supabase
    .from("refeicao")
    .select("id, registrado_em, tipo_refeicao, descricao, calorias, proteina_g")
    .gte("registrado_em", inicio)
    .lte("registrado_em", fim)
    .order("registrado_em");
  return data ?? [];
}

/** Totais de calorias/proteína por dia, dos últimos `dias` dias (inclui hoje). */
export async function obterTotaisPorDia(
  supabase: SupabaseClient,
  hoje: string,
  dias: number,
): Promise<TotalDiario[]> {
  const diaInicio = diasAtras(hoje, dias - 1);
  const { inicio } = limitesDoDia(diaInicio);
  const { fim } = limitesDoDia(hoje);

  const { data } = await supabase
    .from("refeicao")
    .select("registrado_em, calorias, proteina_g")
    .gte("registrado_em", inicio)
    .lte("registrado_em", fim);

  const porDia = new Map<string, { calorias: number; proteina: number }>();
  for (const linha of data ?? []) {
    const diaLocal = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
    }).format(new Date(linha.registrado_em));
    const atual = porDia.get(diaLocal) ?? { calorias: 0, proteina: 0 };
    atual.calorias += Number(linha.calorias);
    atual.proteina += Number(linha.proteina_g);
    porDia.set(diaLocal, atual);
  }

  const resultado: TotalDiario[] = [];
  for (let i = dias - 1; i >= 0; i--) {
    const d = diasAtras(hoje, i);
    const v = porDia.get(d) ?? { calorias: 0, proteina: 0 };
    resultado.push({ dia: d, total_calorias: v.calorias, total_proteina_g: v.proteina });
  }
  return resultado;
}

export async function obterHistoricoPeso(
  supabase: SupabaseClient,
  hoje: string,
  dias: number,
): Promise<RegistroPeso[]> {
  const diaInicio = diasAtras(hoje, dias - 1);
  const { data } = await supabase
    .from("registro_peso")
    .select("registrado_em, peso_kg")
    .gte("registrado_em", diaInicio)
    .lte("registrado_em", hoje)
    .order("registrado_em");
  return data ?? [];
}
