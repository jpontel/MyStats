import Image from "next/image";

// Logo "cumbuca": ícone + "mystats" em Outfit 600 (terracota no claro, manga no escuro).
export default function Logo({ tamanho = 32 }: { tamanho?: number }) {
  return (
    <div className="flex items-center gap-2">
      <Image src="/cumbuca.svg" alt="" width={tamanho} height={tamanho} priority />
      <span
        className="font-logo font-semibold tracking-[-2px] text-[#9C3D1F] dark:text-[#FFB020]"
        style={{ fontSize: tamanho * 0.8, lineHeight: 1 }}
      >
        mystats
      </span>
    </div>
  );
}
