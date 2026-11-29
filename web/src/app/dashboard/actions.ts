"use server";

import { revalidatePath } from "next/cache";

import { criarClienteServidor } from "@/lib/supabase/server";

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

export async function removerRefeicao(id: string) {
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("refeicao").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
}
