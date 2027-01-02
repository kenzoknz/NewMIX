# NewMIX

Web trộn đề trắc nghiệm từ file DOCX cho giáo viên Việt Nam. Web tĩnh, không tài khoản, xử lý toàn bộ trong trình duyệt.

Đọc `docs/PLAN.md` trước khi làm nếu có (thư mục `docs/` chỉ có trên máy chủ dự án, không đưa lên git): phạm vi, cú pháp đầu vào, kiến trúc và các mốc đều nằm ở đó. Nếu code và kế hoạch lệch nhau, hỏi chủ dự án rồi cập nhật kế hoạch trong cùng thay đổi.

## Luật bắt buộc

1. **Đề thi không rời trình duyệt.** Không gửi nội dung, tên file hay đáp án tới bất kỳ máy chủ nào, kể cả qua log, analytics hoặc báo lỗi.
2. **Không làm mất nội dung DOCX.** Di chuyển khối XML có sẵn, không dựng lại. Công thức MathType (OLE), OMML, ảnh và định dạng phải còn nguyên.
3. **Đề học sinh không được lộ đáp án.** Xóa dấu đáp án, dòng đáp án Phần III và ký hiệu nhóm khỏi mọi file phát cho học sinh. Thay đổi phần ghi DOCX phải chạy lại kiểm thử quét lộ đáp án.
4. **Chỉ xét dấu đáp án ở nhãn** (`A.`, `a)`) của Phần I, II, III. Gạch chân trong nội dung và ở ý `a.` `b.` của Phần IV là của câu hỏi, phải giữ.
5. **Không đoán đáp án.** Thiếu đáp án hoặc có dấu mâu thuẫn thì báo lỗi kèm số câu và chặn xuất file.
6. **File tải lên là dữ liệu không tin cậy.** Giới hạn dung lượng giải nén, từ chối DOCTYPE, không dùng `innerHTML` với nội dung từ file.
7. **Không commit đề thật hoặc đề mẫu của bên khác.** Để trong `samples-local/`. File trong `tests/fixtures/` phải tự soạn.

## Ranh giới module

| Thư mục | Được import | Không được import |
|---|---|---|
| `src/engine` | Không gì ngoài chính nó | `docx`, `export`, `worker`, `ui`, API trình duyệt |
| `src/docx`, `src/export` | `engine` | `worker`, `ui`, `DOMParser` (Worker không có) |
| `src/worker` | `engine`, `docx`, `export` | `ui` |
| `src/ui` | Kiểu dữ liệu của `engine`, giao tiếp qua `worker` | `docx`, `export` |

Hàm trộn nhận bộ sinh số ngẫu nhiên từ bên ngoài, không gọi `Math.random()` trực tiếp, để kiểm thử lặp lại được.

## Cách làm việc

- Làm theo thứ tự mốc trong kế hoạch, mỗi lần một lát nhỏ chạy được.
- Viết kiểm thử trước cho luật trộn và phần đọc, ghi DOCX. Sửa lỗi thì thêm kiểm thử tái hiện lỗi trước.
- Sau khi đổi phần ghi DOCX, mở file kết quả bằng Word và xem thật. Không dùng LibreOffice.
- Dùng `npm`:
  - `npm run dev` | `npm run build` | `npm run preview` | `npm run lint` | `npm run typecheck`
  - `npm test` — kiểm thử unit
  - `npm run test:samples` — kiểm thử với đề thật trong `samples-local/`, chỉ chạy trên máy
  - `npm run test:e2e` — kiểm thử Playwright
- Giao diện và thông báo lỗi viết bằng tiếng Việt. Tên biến, hàm và kiểu dùng tiếng Anh.
- Chỉ commit hoặc push khi chủ dự án yêu cầu.

## Từ vựng trong code

| Tiếng Việt | Code |
|---|---|
| Đề gốc, mã đề | `Exam`, `Variant` |
| Phần, nhóm, câu, lựa chọn | `Part`, `Group`, `Question`, `Option` |
| Kiểu trộn `g0` đến `g3` | `ShuffleRule` |
| Cố định (`#`) | `pinned` |
| Bảng đáp án | `AnswerKey` |

## Skill

Nằm trong `.agents/skills/<tên>/SKILL.md`. Thư mục này chỉ có trên máy chủ dự án, không commit; nếu thiếu thì bỏ qua mục này. Đọc skill phù hợp trước khi bắt đầu việc tương ứng.

| Khi làm | Skill |
|---|---|
| Đọc, ghi, kiểm tra DOCX | `docx` |
| Cấu trúc dự án, ranh giới, mô hình đề | `design-code-architecture`, `clean-architecture`, `domain-driven-design` |
| Thiết kế module và hàm công khai | `software-design-philosophy`, `api-and-interface-design` |
| Triển khai một mốc | `incremental-implementation`, `test-driven-development` |
| Dọn code | `clean-code` |
| Lỗi hoặc kiểm thử đỏ | `debugging-and-error-recovery` |
| Xử lý file tải lên, CSP, thư viện mới | `security-and-hardening` |
| Giao diện | `frontend-design` cho hướng thiết kế, `impeccable` để rà và hoàn thiện |
| Chữ tiếng Việt trên giao diện, tài liệu | `viet-nhu-nguoi` |
| Review trước khi gộp | `code-review-and-quality` |
| Git, CI, triển khai | `git-workflow-and-versioning`, `ci-cd-and-automation` |

Checklist dùng chung nằm trong `.agents/references/`. Các skill là bản chép từ nơi khác: không sửa trực tiếp, luật riêng của dự án ghi ở file này. Khi skill và file này mâu thuẫn, theo file này.
