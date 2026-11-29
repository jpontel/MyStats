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
      <span className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
        {rotulo}
      </span>
      <div className="text-3xl font-bold" style={{ color: "var(--ink)" }}>
        {atual.toLocaleString("pt-BR")}
      </div>
      <div className="mb-2 text-sm font-normal" style={{ color: "var(--ink-muted)" }}>
        de {meta.toLocaleString("pt-BR")} {unidade}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: corTrilha }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${percentual}%`, backgroundColor: corCheia }}
        />
      </div>
      <div className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
        {Math.round(percentual)}% da meta
      </div>
    </div>
  );
}
