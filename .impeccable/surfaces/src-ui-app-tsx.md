---
version: 1
slug: "src-ui-app-tsx"
primary_target: "src/ui/App.tsx"
related_targets: []
---

# NewMIX: tải đề và trộn đề

Mode: Operate. Giáo viên tự trộn đề trên laptop, không rành máy tính, cần làm xong mà không hỏi ai.
Người dùng đã chốt: trang chủ có chỗ tải đề và hướng dẫn soạn đề gốc (nội dung do chủ dự án gửi, mục chưa chạy được ghi "chưa hỗ trợ"); tải xong thì cài đặt bên trái, câu hỏi bên phải với đủ nội dung và 4 lựa chọn; sáng, gọn, hiện đại, màu dịu. Đã loại: vàng nghệ, chữ khổ lớn màu hồng, nền đen dải màu.

## Direction contract

THESIS: Đề gốc là nhân vật chính. Giáo viên thấy lại đúng đề của mình trước khi trộn. Không dùng ba thẻ bước xếp chồng.
OWN-WORLD: Nền xám xanh rất nhạt, tờ đề trắng, một màu xanh dương dịu cho thao tác, xanh lá nhạt chỉ dành cho đáp án đúng, đỏ gạch chỉ dành cho lỗi. Chữ Be Vietnam Pro, bo góc vừa, không đổ bóng nặng.
STORY: Thả file, thấy câu hỏi và đáp án đã nhận đúng, đặt số đề, tải ZIP. Nếu có lỗi thì thấy lỗi ngay tại câu đó.
FIRST VIEWPORT: Trang chủ: một tiêu đề và một vùng tải đề lớn ở giữa, nút chọn file trong vùng; ngay dưới là khung trắng "Cách soạn đề gốc" gồm quy tắc đánh số, câu mẫu và bảng ký hiệu nhóm. Sau khi tải: cột trái 340px chứa file, số đề, mã đề và nút Trộn luôn nhìn thấy; bên phải là tờ đề cuộn được.
FORM: Chuẩn của thể loại, làm đầy đủ theo yêu cầu "sáng, gọn, hiện đại". Chủ dự án chọn trên trang quyết định: phương án "Bản đã dựng, thêm hướng dẫn" (canon). seed:1b3bf4b1cd966ed4
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
