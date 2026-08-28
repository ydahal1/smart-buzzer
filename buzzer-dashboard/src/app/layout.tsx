import type { Metadata } from "next";
import TouchscreenKeyboard from "@/components/TouchscreenKeyboard";
import "react-simple-keyboard/build/css/index.css";
import "./globals.css";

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
    <html lang="en">
      <body className="antialiased">
        {children}
        <TouchscreenKeyboard />
      </body>
    </html>
  );
}
