import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MyStats",
  description: "Diário alimentar",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${figtree.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans text-[var(--ink)]">
        {/* Fundo fixo ao viewport, não ao body — `background-attachment: fixed`
            é inconsistente no Safari mobile; uma camada `fixed` à parte evita
            o gradiente esticar/criar emendas em páginas mais altas que a tela. */}
        <div aria-hidden className="fixed inset-0 -z-10" style={{ background: "var(--bg-gradient)" }} />
        {children}
      </body>
    </html>
  );
}
