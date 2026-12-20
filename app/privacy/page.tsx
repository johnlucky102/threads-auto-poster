import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư - Threads Control",
  description: "Cách Threads Control thu thập, sử dụng và bảo vệ dữ liệu của bạn khi kết nối tài khoản Threads.",
};

export default function PrivacyPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <article className="w-full max-w-2xl border-2 border-black bg-white p-7 shadow-[6px_6px_0_0_#000] sm:p-10">
        <span className="brutal-landing__sticker">PHÁP LÝ</span>
        <h1 className="mt-6 text-3xl font-black uppercase">Chính sách quyền riêng tư</h1>
        <p className="mt-2 text-xs font-bold text-neutral-500">Cập nhật lần cuối: 20/12/2026</p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed">
          <section>
            <h2 className="text-base font-black uppercase">1. Dữ liệu chúng tôi thu thập</h2>
            <p className="mt-1">
              Ứng dụng chỉ thu thập dữ liệu tối thiểu để hoạt động: mã truy cập (access token) của tài khoản
              Threads của bạn do Meta cấp qua OAuth, cùng cấu hình đăng bài bạn tự nhập trong bảng điều
              khiển. Ứng dụng chạy hoàn toàn trên máy chủ của chính bạn (self-hosted); không có máy chủ
              bên thứ ba nào nhận dữ liệu của bạn.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">2. Cách sử dụng dữ liệu</h2>
            <p className="mt-1">
              Mã truy cập chỉ được dùng để gọi API của Threads (đăng bài, đọc trạng thái tài khoản) thay
              mặt bạn. Dữ liệu được lưu trong cơ sở dữ liệu SQLite cục bộ trên máy của bạn và không bị
              chia sẻ cho bên nào khác.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">3. Lưu trữ và bảo mật</h2>
            <p className="mt-1">
              Dữ liệu nằm trên máy chủ của bạn và được bảo vệ bằng mật khẩu quản trị. Bạn có thể gỡ kết
              nối tài khoản Threads bất cứ lúc nào trong phần Cài đặt, hoặc xoá toàn bộ dữ liệu bằng cách
              xoá thư mục dữ liệu của ứng dụng.
            </p>
          </section>
          <section id="delete-data">
            <h2 className="text-base font-black uppercase">4. Xoá dữ liệu người dùng</h2>
            <p className="mt-1">
              Để xoá dữ liệu: (1) mở bảng điều khiển, vào <strong>Cài đặt → Tài khoản Threads</strong> và
              chọn <strong>Ngắt kết nối</strong> — mã truy cập sẽ bị xoá khỏi cơ sở dữ liệu cục bộ ngay
              lập tức; (2) hoặc xoá trực tiếp tệp cơ sở dữ liệu của ứng dụng trên máy chủ. Khi gỡ cài
              đặt ứng dụng khỏi Meta, toàn bộ dữ liệu còn lại cũng sẽ bị xoá.
            </p>
          </section>
          <section>
            <h2 className="text-base font-black uppercase">5. Liên hệ</h2>
            <p className="mt-1">
              Mọi thắc mắc về quyền riêng tư, vui lòng liên hệ quản trị viên ứng dụng qua email đã đăng
              ký trong phần cài đặt cơ bản của ứng dụng trên Meta.
            </p>
          </section>
        </div>

        <p className="mt-8 text-sm font-bold">
          <Link href="/terms" className="underline">Điều khoản dịch vụ →</Link>
          <span className="mx-2">·</span>
          <Link href="/login" className="underline">Đăng nhập quản trị →</Link>
        </p>
      </article>
    </main>
  );
}
