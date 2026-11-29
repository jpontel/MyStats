"use client";

import { useRouter } from "next/navigation";

import { criarClienteNavegador } from "@/lib/supabase/client";

export default function BotaoSair() {
  const router = useRouter();

  async function sair() {
    const supabase = criarClienteNavegador();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      onClick={sair}
      className="text-sm underline-offset-2 hover:underline"
      style={{ color: "var(--ink-muted)" }}
    >
      Sair
    </button>
  );
}
