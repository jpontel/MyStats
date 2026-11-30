"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";

import { useConfiguracaoGraficos } from "@/lib/configuracao-graficos";
import { TAMANHO_COL_SPAN, type TamanhoWidget } from "@/lib/widgets";

export default function CartaoArrastavel({
  id,
  tamanho,
  children,
}: {
  id: string;
  tamanho: TamanhoWidget;
  children: React.ReactNode;
}) {
  const { modoEdicao } = useConfiguracaoGraficos();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !modoEdicao,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      // Segurar apertado arrasta (delay + tolerance na ativação do sensor —
      // ver GradeWidgets); um toque/clique rápido continua colapsando o card
      // normalmente, e um swipe de scroll comum cancela a ativação antes do
      // delay (por isso NÃO travamos touch-action aqui: senão o scroll do
      // celular quebraria ao tocar num card com o modo ligado). Opacity baixa
      // aqui é só o placeholder na posição original — o "ghost" que segue o
      // dedo/mouse é o DragOverlay.
      {...(modoEdicao ? { ...attributes, ...listeners } : {})}
      className={cn(TAMANHO_COL_SPAN[tamanho], modoEdicao && "cursor-grab active:cursor-grabbing")}
    >
      {children}
    </div>
  );
}
