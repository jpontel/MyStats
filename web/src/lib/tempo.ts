/**
 * Fronteira de "dia" sempre em America/Sao_Paulo (D11) — espelha
 * mcp-server/src/mystats_mcp/tempo.py. Offset fixo -03:00: o Brasil aboliu
 * o horário de verão em 2019, então não há troca de offset a considerar.
 */

const OFFSET = "-03:00";

export function diaEmSaoPaulo(data: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(data);
}

export function hojeSaoPaulo(): string {
  return diaEmSaoPaulo(new Date());
}

export function limitesDoDia(dia: string): { inicio: string; fim: string } {
  return {
    inicio: `${dia}T00:00:00${OFFSET}`,
    fim: `${dia}T23:59:59.999${OFFSET}`,
  };
}

export function diasAtras(dia: string, n: number): string {
  const data = new Date(`${dia}T12:00:00${OFFSET}`);
  data.setUTCDate(data.getUTCDate() - n);
  return data.toISOString().slice(0, 10);
}

export function formatarHoraDecimal(horaDecimal: number): string {
  const h = Math.floor(horaDecimal);
  const m = Math.round((horaDecimal - h) * 60);
  return `${String(h).padStart(2, "0")}h${m > 0 ? String(m).padStart(2, "0") : ""}`;
}

export function formatarHoraISO(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}
