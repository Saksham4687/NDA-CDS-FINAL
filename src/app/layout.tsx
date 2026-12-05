import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NDACDS Student Portal – Learn. Practice. Test. Improve.",
    template: "%s | NDACDS Student Portal",
  },
  description:
    "AI-powered MCQ examination and practice platform for NDACDS students. Practice MCQs, attempt timed tests, analyse performance, and climb the leaderboard. Designed & Developed by Rivexta Technologies.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://exam.ndacds.com"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${plusJakarta.variable}`}>
      <body className="min-h-screen bg-white text-[#44345D] antialiased selection:bg-[#EDE4F7] selection:text-[#44345D]">
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/student/dashboard"
          signUpFallbackRedirectUrl="/student/dashboard"
          afterSignOutUrl="/"
          appearance={{
            variables: {
              colorPrimary: "#8064A2",
              colorBackground: "#FFFFFF",
              borderRadius: "0.75rem",
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
