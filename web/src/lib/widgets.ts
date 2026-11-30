export type TamanhoWidget = "sm" | "faixa" | "grafico" | "lista";

export type WidgetDef = {
  id: string;
  titulo: string;
  tamanho: TamanhoWidget;
};

/** Ordem/tamanho padrão de cada widget do dashboard — fonte única (ver GradeWidgets). */
export const WIDGETS_PADRAO: WidgetDef[] = [
  { id: "meta-calorias", titulo: "Resumo de calorias", tamanho: "sm" },
  { id: "meta-proteina", titulo: "Resumo de proteína", tamanho: "sm" },
  { id: "sugestao", titulo: "Sugestão de refeição", tamanho: "faixa" },
  { id: "refeicoes", titulo: "Refeições", tamanho: "lista" },
  { id: "calorias", titulo: "Calorias", tamanho: "grafico" },
  { id: "proteina", titulo: "Proteínas", tamanho: "grafico" },
  { id: "peso", titulo: "Peso", tamanho: "grafico" },
];

/**
 * Largura × altura em quadrantes (1 quadrante = 120px, ver GradeWidgets).
 * `faixa`/`grafico`/`lista` têm a mesma largura (2 colunas) e só diferem na
 * altura — é a altura que define a categoria, não a largura.
 */
export const TAMANHO_GRID: Record<TamanhoWidget, string> = {
  sm: "col-span-1 row-span-1",
  faixa: "col-span-1 sm:col-span-2 row-span-1",
  grafico: "col-span-1 sm:col-span-2 row-span-2",
  lista: "col-span-1 sm:col-span-2 row-span-3",
};

/**
 * Faz o parse de uma string de localStorage pra uma ordem válida — só
 * aceita JSON que seja de fato um array de strings; qualquer outra forma
 * (objeto, número, array de não-strings) ou JSON malformado retorna
 * `null`, caindo pro padrão em `resolverOrdem`.
 */
export function parsearOrdem(bruto: string): string[] | null {
  let valor: unknown;
  try {
    valor = JSON.parse(bruto);
  } catch {
    return null;
  }
  if (!Array.isArray(valor) || !valor.every((v) => typeof v === "string")) return null;
  return valor;
}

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
