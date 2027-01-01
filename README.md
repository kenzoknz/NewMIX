# NewMIX

Web trộn đề trắc nghiệm từ file Word (DOCX) cho giáo viên Việt Nam. Thả đề gốc vào, chọn số mã đề, tải về một file ZIP gồm các đề đã trộn và bảng đáp án Excel.

Đề thi được xử lý ngay trong trình duyệt, không gửi lên máy chủ. Không cần tài khoản.

> Dự án đang phát triển. Hiện chỉ hỗ trợ **Phần I** (trắc nghiệm bốn lựa chọn). Hãy soát lại đề và đáp án trước khi in.

## Cách soạn đề gốc

```
<g3>
Câu 1. Thủ đô của Việt Nam là
A. Huế.    B. Hà Nội.    C. Đà Nẵng.    D. Cần Thơ.
```

- **Câu hỏi** bắt đầu bằng `Câu 1.` hoặc `Câu 1:`.
- **Lựa chọn** là `A.` `B.` `C.` `D.`, nằm dưới câu hỏi. Các lựa chọn trên cùng một dòng cách nhau bằng phím Tab, không dùng dấu cách.
- **Đáp án đúng**: gạch chân nhãn, ví dụ gạch chân `B.`. Không cần gạch chân nội dung.
- **Nhóm câu** (không bắt buộc): đặt `<g3>` ở một dòng riêng phía trên. Câu hỏi chỉ đổi chỗ trong nhóm của nó.
- **Lời giải** (không bắt buộc): đặt sau dòng `---Giải thích---` ở cuối file. Phần này bị cắt khỏi đề học sinh.

File có chỗ chưa hỗ trợ hoặc thiếu đáp án sẽ bị chặn kèm thông báo lỗi, web không tự đoán. Chưa hỗ trợ: Phần II, III, IV, đề Tiếng Anh, `<g0>` đến `<g2>`, cố định bằng `#`, đánh dấu đáp án bằng màu đỏ hoặc `*`.

## Kết quả

| File trong ZIP | Nội dung |
|---|---|
| `De-101.docx`, … | Một file cho mỗi mã đề, giữ nguyên công thức MathType, hình ảnh và định dạng nội dung |
| `Dap-an.xlsx` | Đáp án, mỗi mã đề một cột |

Trước khi tạo ZIP, web so từng mã đề với đề gốc và quét dấu đáp án còn sót. Có vấn đề thì dừng, không xuất file.

## Chạy trên máy

Cần Node.js 26.

```bash
npm ci
npm run dev
```

| Lệnh | Việc |
|---|---|
| `npm run build` | Tạo bản phát hành trong `dist/` |
| `npm run lint`, `npm run typecheck` | Kiểm tra code |
| `npm test` | Kiểm thử unit |
| `npm run test:e2e` | Kiểm thử trên Chromium. Chạy `npx playwright install chromium` một lần và `npm run build` trước |
| `npm run test:samples` | Kiểm thử với đề thật trong `samples-local/`, tự bỏ qua nếu không có |

## Cấu trúc

```
src/engine/   Luật trộn và đáp án, TypeScript thuần
src/docx/     Đọc, ghi DOCX và quét lộ đáp án
src/export/   Excel và ZIP
src/worker/   Chạy việc nặng trong Web Worker
src/ui/       Giao diện React
```

Luật của dự án nằm trong [AGENTS.md](AGENTS.md). Không đưa đề thi thật vào repo hoặc issue.

## Giấy phép

[MIT](LICENSE.MD)
