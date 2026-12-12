import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Revolte PM",
  description: "Project management and client handling",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
