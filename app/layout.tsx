import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Threads Control",
  description: "Tự động lên lịch, soạn nội dung bằng AI và đăng bài Threads",
};

interface LayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: LayoutProps) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
