export { cn } from "cn";

export function lerChaveSalva<T>(chave: string, parse: (bruto: string) => T, padrao: T): T {
  if (typeof window === "undefined") return padrao;
  try {
    const bruto = window.localStorage.getItem(chave);
    return bruto ? parse(bruto) : padrao;
  } catch {
    return padrao;
  }
}
