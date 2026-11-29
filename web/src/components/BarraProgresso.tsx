type Props = {
  rotulo: string;
  atual: number;
  meta: number;
  unidade: string;
  corCheia: string;
  corTrilha: string;
};

export default function BarraProgresso({ rotulo, atual, meta, unidade, corCheia, corTrilha }: Props) {
  const percentual = meta > 0 ? Math.min(100, (atual / meta) * 100) : 0;

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{rotulo}</span>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {Math.round(percentual)}% da meta
        </span>
      </div>
      <div className="mb-1 text-2xl font-semibold text-neutral-900 dark:text-neutral-50">
        {atual.toLocaleString("pt-BR")}
        <span className="ml-1 text-sm font-normal text-neutral-500 dark:text-neutral-400">
          de {meta.toLocaleString("pt-BR")} {unidade} da meta
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: corTrilha }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${percentual}%`, backgroundColor: corCheia }}
        />
      </div>
    </div>
  );
}
