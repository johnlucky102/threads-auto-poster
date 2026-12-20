import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Xoá dữ liệu người dùng - Threads Control",
  description: "Hướng dẫn xoá toàn bộ dữ liệu của bạn khỏi ứng dụng Threads Control.",
};

export default function DeleteDataPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <article className="w-full max-w-2xl border-2 border-black bg-white p-7 shadow-[6px_6px_0_0_#000] sm:p-10">
        <span className="brutal-landing__sticker">PHÁP LÝ</span>
        <h1 className="mt-6 text-3xl font-black uppercase">Xoá dữ liệu người dùng</h1>
        <p className="mt-2 text-xs font-bold text-neutral-500">Cập nhật lần cuối: 20/12/2026</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed">
          <p>
            Bạn có toàn quyền xoá toàn bộ dữ liệu của mình khỏi ứng dụng Threads Control bất cứ lúc
            nào, theo 1 trong 2 cách dưới đây:
          </p>
          <section>
            <h2 className="text-base font-black uppercase">Cách 1 — Ngắt kết nối trong ứng dụng</h2>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>Mở bảng điều khiển và đăng nhập bằng mật khẩu quản trị.</li>
              <li>Vào <strong>Cài đặt → Tài khoản Threads</strong>.</li>
              <li>Bấm <strong>Ngắt kết nối</strong> — mã truy cập (access token) và toàn bộ dữ liệu
                liên quan đến tài khoản Threads sẽ bị xoá khỏi cơ sở dữ liệu cục bộ ngay lập tức.</li>
            </ol>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">Cách 2 — Xoá trực tiếp trên máy chủ</h2>
            <p className="mt-1">
              Xoá tệp cơ sở dữ liệu của ứng dụng (thư mục dữ liệu SQLite) trên máy chủ chạy ứng dụng.
              Toàn bộ cấu hình, lịch đăng và dữ liệu tài khoản sẽ bị xoá vĩnh viễn và không thể khôi phục.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">Sau khi gỡ cài đặt khỏi Meta</h2>
            <p className="mt-1">
              Khi bạn gỡ ứng dụng khỏi tài khoản Meta/Threads của mình, toàn bộ dữ liệu còn lại liên
              quan đến tài khoản đó cũng sẽ bị xoá theo quy trình trên.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">Liên hệ</h2>
            <p className="mt-1">
              Nếu cần hỗ trợ xoá dữ liệu, vui lòng liên hệ quản trị viên ứng dụng qua email đã đăng ký
              trong phần cài đặt cơ bản của ứng dụng trên Meta.
            </p>
          </section>
        </div>

        <p className="mt-8 text-sm font-bold">
          <Link href="/privacy" className="underline">Chính sách quyền riêng tư →</Link>
          <span className="mx-2">·</span>
          <Link href="/terms" className="underline">Điều khoản dịch vụ →</Link>
        </p>
      </article>
    </main>
  );
}
