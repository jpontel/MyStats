"use client";

import { Calendar, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { diaEmSaoPaulo } from "@/lib/tempo";

type Props = {
  dia: string; // YYYY-MM-DD
  hoje: string;
};

type Campos = { dia: string; mes: string; ano: string };

function pad(valor: string): string {
  return valor.padStart(2, "0");
}

function clamp(valor: string, min: number, max: number): string {
  const n = Number(valor);
  if (!valor || Number.isNaN(n)) return valor;
  return String(Math.min(Math.max(n, min), max));
}

function paraCampos(dia: string): Campos {
  const [ano, mes, diaNum] = dia.split("-");
  return { dia: diaNum, mes, ano };
}

export default function FiltroData({ dia, hoje }: Props) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [aberto, setAberto] = useState(false);
  const [diaAnterior, setDiaAnterior] = useState(dia);
  const [campos, setCampos] = useState<Campos>(() => paraCampos(dia));
  const camposRef = useRef<Campos>(campos);
  const navegacaoPendenteRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const refDia = useRef<HTMLInputElement>(null);
  const refMes = useRef<HTMLInputElement>(null);
  const refAno = useRef<HTMLInputElement>(null);

  if (dia !== diaAnterior) {
    setDiaAnterior(dia);
    setCampos(paraCampos(dia));
  }

  useEffect(() => {
    camposRef.current = campos;
  }, [campos]);

  useEffect(() => {
    navegacaoPendenteRef.current = null;
  }, [dia]);

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(evento.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", aoClicarFora);
    return () => document.removeEventListener("mousedown", aoClicarFora);
  }, []);

  function irParaHoje() {
    atualizar(paraCampos(hoje));
    if (hoje !== dia && hoje !== navegacaoPendenteRef.current) {
      navegacaoPendenteRef.current = hoje;
      irPara(hoje);
    }
  }

  function irPara(novoDia: string) {
    const params = new URLSearchParams();
    if (novoDia !== hoje) params.set("dia", novoDia);
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `/dashboard?${query}` : "/dashboard");
    });
  }

  function atualizar(novosCampos: Campos) {
    camposRef.current = novosCampos;
    setCampos(novosCampos);
  }

  function mudar(campo: keyof Campos, valor: string, maxLength: number, limite?: number) {
    let digitos = valor.replace(/\D/g, "").slice(0, maxLength);
    if (limite && digitos.length === maxLength) digitos = pad(clamp(digitos, 1, limite));

    atualizar({ ...camposRef.current, [campo]: digitos });
    if (digitos.length === maxLength) {
      if (campo === "dia") refMes.current?.focus();
      if (campo === "mes") refAno.current?.focus();
    }
  }

  function confirmar() {
    const atual = camposRef.current;
    const diaC = pad(clamp(atual.dia, 1, 31) || "1");
    const mesC = pad(clamp(atual.mes, 1, 12) || "1");
    const anoC = atual.ano.length === 4 ? atual.ano : paraCampos(dia).ano;
    const candidata = `${anoC}-${mesC}-${diaC}`;
    const data = new Date(`${candidata}T12:00:00-03:00`);

    if (diaEmSaoPaulo(data) === candidata && candidata <= hoje) {
      atualizar({ dia: diaC, mes: mesC, ano: anoC });
      if (candidata !== dia && candidata !== navegacaoPendenteRef.current) {
        navegacaoPendenteRef.current = candidata;
        irPara(candidata);
      }
    } else {
      atualizar(paraCampos(dia));
    }
  }

  return (
    <div ref={containerRef} className="flex items-center">
      <div
        className={`flex flex-row-reverse items-center gap-1 overflow-hidden text-[var(--ink)] transition-[max-width,opacity] duration-300 ease-out ${
          aberto ? "max-w-60 opacity-100 mr-1" : "max-w-0 opacity-0"
        }`}
      >
        <Button
          variant="outline"
          size="default"
          onClick={irParaHoje}
          disabled={pendente || dia === hoje}
          className="shrink-0 focus-visible:ring-0 focus-visible:border-input text-xs"
        >
          Hoje
        </Button>
        <Input
          ref={refAno}
          value={campos.ano}
          onChange={(e) => mudar("ano", e.target.value, 4)}
          onBlur={confirmar}
          disabled={pendente}
          inputMode="numeric"
          aria-label="Ano"
          className="w-16 shrink-0 px-0 text-center text-xs bg-white focus-visible:ring-0 focus-visible:border-input"
        />
        <Input
          ref={refMes}
          value={campos.mes}
          onChange={(e) => mudar("mes", e.target.value, 2, 12)}
          onBlur={confirmar}
          disabled={pendente}
          inputMode="numeric"
          aria-label="Mês"
          className="w-10 shrink-0 px-0 text-center text-xs bg-white focus-visible:ring-0 focus-visible:border-input"
        />
        <Input
          ref={refDia}
          value={campos.dia}
          onChange={(e) => mudar("dia", e.target.value, 2, 31)}
          onBlur={confirmar}
          disabled={pendente}
          inputMode="numeric"
          aria-label="Dia"
          className="w-10 shrink-0 px-0 text-center text-xs bg-white focus-visible:ring-0 focus-visible:border-input"
        />
      </div>

      <Button
        variant={aberto ? "secondary" : "outline"}
        size="icon"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-label="Escolher data"
        title={`${campos.dia}/${campos.mes}/${campos.ano}`}
        className="focus-visible:ring-0 focus-visible:border-transparent"
      >
        {pendente ? <Loader2 className="size-4 animate-spin" /> : <Calendar className="size-4" />}
      </Button>
    </div>
  );
}
