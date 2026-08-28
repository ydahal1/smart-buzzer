import type { Metadata } from "next";
import { Inter } from "next/font/google";
import TouchscreenKeyboard from "@/components/TouchscreenKeyboard";
import "react-simple-keyboard/build/css/index.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Smart Buzzer",
  description: "Real-time quiz buzzer system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.className}>
      <body className="antialiased">
        {children}
        <TouchscreenKeyboard />
      </body>
    </html>
  );
}
