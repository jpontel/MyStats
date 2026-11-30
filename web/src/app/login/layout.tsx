import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "",
};

export default function LayoutLogin({ children }: { children: ReactNode }) {
  return children;
}
