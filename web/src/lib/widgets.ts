export type TamanhoWidget = "sm" | "md" | "lg";

export type WidgetDef = {
  id: string;
  titulo: string;
  tamanho: TamanhoWidget;
};

/** Ordem/tamanho padrão de cada widget do dashboard — fonte única (ver GradeWidgets). */
export const WIDGETS_PADRAO: WidgetDef[] = [
  { id: "meta-calorias", titulo: "Resumo de calorias", tamanho: "sm" },
  { id: "meta-proteina", titulo: "Resumo de proteína", tamanho: "sm" },
  { id: "sugestao", titulo: "Sugestão de refeição", tamanho: "md" },
  { id: "refeicoes", titulo: "Refeições", tamanho: "md" },
  { id: "calorias", titulo: "Calorias", tamanho: "lg" },
  { id: "proteina", titulo: "Proteínas", tamanho: "lg" },
  { id: "peso", titulo: "Peso", tamanho: "lg" },
];

export const TAMANHO_COL_SPAN: Record<TamanhoWidget, string> = {
  sm: "col-span-1",
  md: "col-span-1 sm:col-span-2",
  lg: "col-span-1 sm:col-span-2 lg:col-span-3",
};

/**
 * Reconcilia a ordem salva no localStorage com o registro atual: ids salvos
 * que ainda existem no registro, na ordem salva, seguidos pelos ids novos do
 * registro (ainda não salvos), na ordem do registro. Ids salvos que não
 * existem mais no registro são descartados.
 */
export function resolverOrdem(
  salvos: string[] | null,
  registro: WidgetDef[] = WIDGETS_PADRAO,
): string[] {
  if (salvos === null) return registro.map((w) => w.id);
  return [
    ...salvos.filter((id) => registro.some((w) => w.id === id)),
    ...registro.filter((w) => !salvos.includes(w.id)).map((w) => w.id),
  ];
}
