import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Creador de Horarios CUCEI",
  description: "Herramienta para explorar la oferta académica y generar horarios compactos para Química y Computación en CUCEI.",
  icons: { icon: "/cuantito.png", shortcut: "/cuantito.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
