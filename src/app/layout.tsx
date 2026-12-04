import type { Metadata } from "next";
import "./globals.css";
import NavBar from "@/components/NavBar";

export const metadata: Metadata = {
  title: "CIRCIFLOW — Ghost Lab",
  description: "University electronics lab management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <NavBar />
        <main style={{ flex: 1, maxWidth: 1100, margin: "0 auto", width: "100%", padding: "1.5rem 1.25rem" }}>
          {children}
        </main>
      </body>
    </html>
  );
}
