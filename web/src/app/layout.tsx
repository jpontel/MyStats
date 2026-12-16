import type { Metadata } from "next";
import { Figtree, Outfit } from "next/font/google";
import "./globals.css";
import { TemaProvider } from "@/lib/tema";

const SCRIPT_TEMA_INICIAL = `
(function () {
  try {
    var salvo = localStorage.getItem("mystats:tema");
    var escuro = salvo === "dark" || (salvo !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (escuro) document.documentElement.classList.add("dark");
  } catch (e) {}
})();
`;

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: "600",
});

export const metadata: Metadata = {
  title: "MyStats",
  description: "Diário alimentar",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${figtree.variable} ${outfit.variable} h-full antialiased`}
      // O script abaixo injeta a classe `dark` antes da hidratação — React
      // veria isso como mismatch (ele nunca renderiza essa classe) e
      // desfaria a troca de tema sem este aviso suprimido.
      suppressHydrationWarning
    >
      <head>
        {/* Aplica a classe .dark antes da hidratação — sem isso, o tema salvo
            só chegaria depois do 1º paint (useEffect do TemaProvider), e a
            tela piscaria light antes de trocar pra dark. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
      </head>
      <body className="min-h-full flex flex-col font-sans text-[var(--ink)]">
        {/* Fundo fixo ao viewport, não ao body — `background-attachment: fixed`
            é inconsistente no Safari mobile; uma camada `fixed` à parte evita
            o gradiente esticar/criar emendas em páginas mais altas que a tela. */}
        <div aria-hidden className="fixed inset-0 -z-10" style={{ background: "var(--bg-gradient)" }} />
        <TemaProvider>{children}</TemaProvider>
      </body>
    </html>
  );
}
