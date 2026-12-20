import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Điều khoản dịch vụ - Threads Control",
  description: "Điều khoản sử dụng công cụ tự đăng bài Threads Control.",
};

export default function TermsPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <article className="w-full max-w-2xl border-2 border-black bg-white p-7 shadow-[6px_6px_0_0_#000] sm:p-10">
        <span className="brutal-landing__sticker">PHÁP LÝ</span>
        <h1 className="mt-6 text-3xl font-black uppercase">Điều khoản dịch vụ</h1>
        <p className="mt-2 text-xs font-bold text-neutral-500">Cập nhật lần cuối: 20/12/2026</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed">
          <section>
            <h2 className="text-base font-black uppercase">1. Phạm vi</h2>
            <p className="mt-1">
              Threads Control là công cụ tự-hosted do chính bạn vận hành để lên lịch và đăng bài lên tài
              khoản Threads của chính bạn thông qua API chính thức của Meta. Ứng dụng không cung cấp
              dịch vụ cho người dùng bên ngoài.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">2. Trách nhiệm của bạn</h2>
            <p className="mt-1">
              Bạn cam kết sử dụng ứng dụng tuân thủ Điều khoản nền tảng của Meta và quy định của
              Threads, không đăng nội dung vi phạm pháp luật hoặc chính sách cộng đồng, và tự chịu
              trách nhiệm với mọi nội dung đăng qua tài khoản của mình.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">3. Miễn trừ trách nhiệm</h2>
            <p className="mt-1">
              Ứng dụng được cung cấp "nguyên trạng" (as-is), không có bảo hành dưới mọi hình thức. Bạn tự
              chịu rủi ro khi sử dụng, bao gồm mọi thay đổi từ phía API của Meta.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">4. Chấm dứt</h2>
            <p className="mt-1">
              Bạn có thể ngừng sử dụng bất cứ lúc nào bằng cách ngắt kết nối tài khoản Threads và gỡ cài
              đặt ứng dụng; toàn bộ dữ liệu cục bộ sẽ được xoá theo hướng dẫn trong Chính sách quyền
              riêng tư.
            </p>
          </section>
        </div>

        <p className="mt-8 text-sm font-bold">
          <Link href="/privacy" className="underline">Chính sách quyền riêng tư →</Link>
          <span className="mx-2">·</span>
          <Link href="/login" className="underline">Đăng nhập quản trị →</Link>
        </p>
      </article>
    </main>
  );
}
