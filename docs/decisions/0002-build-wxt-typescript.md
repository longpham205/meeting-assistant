# ADR-0002: Chuyển sang WXT + Vite + TypeScript

- **Trạng thái:** Chấp nhận (2026-12-02)
- **Ngày:** 2026-12-01
- **Giai đoạn:** 0

## Bối cảnh

Bản 0.4 là JavaScript thuần (~600 dòng), không có bước build. Các giai đoạn sau cần: trang cài đặt, thư viện đọc PDF/DOCX, tìm kiếm, nhiều adapter AI, test tự động. Chrome MV3 **cấm tải code từ CDN** → mọi thư viện phải được đóng gói vào extension, nghĩa là cần bundler.

## Các lựa chọn

1. **Giữ JS thuần, chép thư viện bằng tay vào thư mục `vendor/`** — không cần công cụ; nhưng không có kiểu dữ liệu, không import được npm package thuận tiện, khó test.
2. **Vite + cấu hình tay** — linh hoạt; phải tự lo nhiều entrypoint, manifest, hot reload.
3. **WXT** (framework extension trên nền Vite) — tự sinh manifest từ entrypoints, hot reload khi phát triển, hỗ trợ TypeScript, Vitest; cộng đồng lớn.
4. **CRXJS (plugin Vite)** — gọn; nhưng ít tính năng hơn WXT cho nhiều entrypoint.

## Quyết định

Chọn **3 — WXT + TypeScript + Vitest**. Giao diện dùng TypeScript thuần + HTML/CSS (chưa cần React/Vue); xem xét lại nếu trang cài đặt trở nên phức tạp.

## Hệ quả

- Có kiểu dữ liệu cho mô hình `Meeting`, cài đặt, adapter AI → ít lỗi khi mở rộng.
- Cần Node.js và `npm install`; thư mục build (`.output/`) là thứ được load vào Chrome thay cho thư mục gốc.
- Phải port toàn bộ code 0.4; giảm rủi ro bằng checklist thủ công trong [testing.md](../testing.md) chạy trước và sau khi chuyển.
