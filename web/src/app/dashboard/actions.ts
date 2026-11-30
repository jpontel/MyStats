"use server";

import { revalidatePath } from "next/cache";

import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSaoPaulo } from "@/lib/tempo";

const TIPOS_VALIDOS = new Set(["cafe_da_manha", "almoco", "lanche", "jantar", "outro"]);

export async function atualizarRefeicao(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const descricao = String(formData.get("descricao") ?? "").trim();
  const calorias = Number(formData.get("calorias"));
  const proteina_g = Number(formData.get("proteina_g"));
  const tipo_refeicao = String(formData.get("tipo_refeicao") ?? "outro");

  if (!id || !descricao || !Number.isFinite(calorias) || !Number.isFinite(proteina_g)) {
    throw new Error("Preencha descrição, calorias e proteína corretamente.");
  }
  if (!TIPOS_VALIDOS.has(tipo_refeicao)) {
    throw new Error("Tipo de refeição inválido.");
  }

  const supabase = await criarClienteServidor();
  // RLS (refeicao_update_proprio) garante que só a linha do próprio dono é
  // afetada — não precisamos (nem podemos) filtrar por usuario_id aqui.
  const { error } = await supabase
    .from("refeicao")
    .update({ descricao, calorias, proteina_g, tipo_refeicao })
    .eq("id", id);

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function definirMeta(formData: FormData) {
  const calorias = Number(formData.get("calorias"));
  const proteina_g = Number(formData.get("proteina_g"));
  const pesoBruto = String(formData.get("peso_kg") ?? "").trim();
  const dataBruta = String(formData.get("peso_meta_data") ?? "").trim();

  if (!Number.isFinite(calorias) || calorias <= 0 || !Number.isFinite(proteina_g) || proteina_g <= 0) {
    throw new Error("Preencha calorias e proteína com valores válidos.");
  }

  const pesoPreenchido = pesoBruto !== "";
  const dataPreenchida = dataBruta !== "";
  if (pesoPreenchido !== dataPreenchida) {
    throw new Error("Preencha peso-alvo e data juntos, ou deixe os dois em branco.");
  }
  const peso_kg = Number(pesoBruto);
  if (pesoPreenchido && (!Number.isFinite(peso_kg) || peso_kg <= 0)) {
    throw new Error("Preencha peso-alvo e data juntos, ou deixe os dois em branco.");
  }

  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada, faça login novamente.");

  const { error } = await supabase.from("meta").upsert(
    {
      usuario_id: user.id,
      meta_calorias: calorias,
      meta_proteina_g: proteina_g,
      meta_peso_kg: pesoPreenchido ? peso_kg : null,
      peso_meta_data: dataPreenchida ? dataBruta : null,
      vigente_desde: hojeSaoPaulo(),
    },
    { onConflict: "usuario_id, vigente_desde" },
  );

  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}

export async function removerRefeicao(id: string) {
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("refeicao").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}
