"use client";

import { useDroppable } from "@dnd-kit/core";

/**
 * Torna a coluna em si um alvo de drop válido — necessário pro dnd-kit saber
 * pra qual coluna mover um card quando ela fica vazia (sem isso, não haveria
 * nenhum item "over" pra resolver o destino).
 */
export default function ColunaDroppable({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={className}>
      {children}
    </div>
  );
}
