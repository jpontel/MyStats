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
  meta_peso_kg: number | null;
  peso_meta_data: string | null;
  vigente_desde: string;
} | null;

export type TotalDiario = {
  dia: string;
  total_calorias: number;
  total_proteina_g: number;
};

/** Nome de exibição do dono logado (RLS já restringe à própria linha). */
export async function obterNomeUsuario(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.from("usuario").select("nome").maybeSingle();
  return data?.nome ?? null;
}

/** Meta ativa num dia: a de `vigente_desde` mais recente que seja <= esse dia. */
export async function obterMetaAtiva(supabase: SupabaseClient, dia: string): Promise<Meta> {
  const { data } = await supabase
    .from("meta")
    .select("meta_calorias, meta_proteina_g, meta_peso_kg, peso_meta_data, vigente_desde")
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

/** Totais de calorias/proteína por dia, `dias` dias terminando em `diaAncora` (inclui). */
export async function obterTotaisPorDia(
  supabase: SupabaseClient,
  diaAncora: string,
  dias: number,
): Promise<TotalDiario[]> {
  const diaInicio = diasAtras(diaAncora, dias - 1);
  const { inicio } = limitesDoDia(diaInicio);
  const { fim } = limitesDoDia(diaAncora);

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
    const d = diasAtras(diaAncora, i);
    const v = porDia.get(d) ?? { calorias: 0, proteina: 0 };
    resultado.push({ dia: d, total_calorias: v.calorias, total_proteina_g: v.proteina });
  }
  return resultado;
}

export type Sugestao = {
  horaAtual: number;
  comidasTypicas: string[];
  faltamCalorias: number;
  faltamProteina: number;
  pertoDeDormir: boolean;
};

const JANELA_HORA = 1.5; // horas de tolerância pra achar refeições "no mesmo horário"
const DIAS_HISTORICO = 30;
const HORA_ROTINA_DORMIR = 22; // a partir daqui, sugestão considera que é tarde

/** Hora do dia em America/Sao_Paulo como fração decimal (14h30 → 14.5). */
function horaDecimalSaoPaulo(data: Date): number {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? 0);
  const minuto = Number(partes.find((p) => p.type === "minute")?.value ?? 0);
  return hora + minuto / 60;
}

/**
 * Sugestão de próxima refeição: cruza (1) o que falta de calorias/proteína
 * pra meta de hoje com (2) o que a pessoa costuma comer neste horário,
 * olhando o histórico dos últimos 30 dias. Heurística simples de propósito
 * (YAGNI) — sem ML, só frequência de descrição num intervalo de horário.
 */
export async function obterSugestaoProximaRefeicao(
  supabase: SupabaseClient,
  hoje: string,
  faltamCalorias: number,
  faltamProteina: number,
): Promise<Sugestao> {
  const horaAtual = horaDecimalSaoPaulo(new Date());

  const diaInicio = diasAtras(hoje, DIAS_HISTORICO);
  const { data } = await supabase
    .from("refeicao")
    .select("registrado_em, descricao")
    .gte("registrado_em", `${diaInicio}T00:00:00-03:00`)
    .lt("registrado_em", `${hoje}T00:00:00-03:00`);

  const contagem = new Map<string, number>();
  for (const linha of data ?? []) {
    const horaLinha = horaDecimalSaoPaulo(new Date(linha.registrado_em));
    if (Math.abs(horaLinha - horaAtual) <= JANELA_HORA) {
      contagem.set(linha.descricao, (contagem.get(linha.descricao) ?? 0) + 1);
    }
  }

  const comidasTypicas = [...contagem.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([descricao]) => descricao);

  return {
    horaAtual,
    comidasTypicas,
    faltamCalorias: Math.max(0, Math.round(faltamCalorias)),
    faltamProteina: Math.max(0, Math.round(faltamProteina)),
    pertoDeDormir: horaAtual >= HORA_ROTINA_DORMIR || horaAtual < 4,
  };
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
