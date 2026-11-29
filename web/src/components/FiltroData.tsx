"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Props = {
  dia: string; // YYYY-MM-DD
  hoje: string;
};

function somarDias(dia: string, n: number): string {
  const data = new Date(`${dia}T12:00:00-03:00`);
  data.setUTCDate(data.getUTCDate() + n);
  return data.toISOString().slice(0, 10);
}

function formatarExtenso(dia: string): string {
  return new Date(`${dia}T12:00:00-03:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
}

export default function FiltroData({ dia, hoje }: Props) {
  const router = useRouter();

  function irPara(novoDia: string) {
    const params = new URLSearchParams();
    if (novoDia !== hoje) params.set("dia", novoDia);
    const query = params.toString();
    router.push(query ? `/dashboard?${query}` : "/dashboard");
  }

  return (
    <div className="flex items-center justify-between">
      <Button variant="ghost" size="icon" onClick={() => irPara(somarDias(dia, -1))} aria-label="Dia anterior">
        <ChevronLeft className="size-5" />
      </Button>

      <Popover>
        <PopoverTrigger className="rounded-full px-4 py-1.5 text-sm font-medium capitalize text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/10">
          {formatarExtenso(dia)}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="center">
          <Calendar
            mode="single"
            selected={new Date(`${dia}T12:00:00-03:00`)}
            onSelect={(data) => data && irPara(data.toISOString().slice(0, 10))}
            disabled={{ after: new Date(`${hoje}T12:00:00-03:00`) }}
          />
        </PopoverContent>
      </Popover>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => irPara(somarDias(dia, 1))}
        disabled={dia >= hoje}
        aria-label="Próximo dia"
      >
        <ChevronRight className="size-5" />
      </Button>
    </div>
  );
}
