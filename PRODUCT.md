# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Giáo viên Việt Nam tự soạn đề trắc nghiệm bằng Word và tự trộn đề trên laptop, ở nhà hoặc phòng giáo viên. Nhiều người không rành máy tính. Điện thoại dùng được nhưng không phải ưu tiên.

## Product Purpose

Nhận một file đề gốc DOCX và trả về một file ZIP gồm một DOCX cho mỗi mã đề và một file Excel đáp án. Thành công là giáo viên làm xong mà không cần hỏi ai: biết bước tiếp theo, và khi có lỗi thì biết sửa câu nào, sửa gì trong Word.

## Positioning

Đề được xử lý ngay trong trình duyệt, không gửi lên máy chủ và không cần tài khoản. File Word được sửa bằng cách di chuyển nội dung có sẵn, nên công thức MathType, ảnh và định dạng được giữ nguyên.

## Operating Context

Giáo viên soạn đề trong Word, đánh dấu đáp án, thả file vào web, chọn số mã đề, tải ZIP, rồi mở lại bằng Word để in. Lỗi được sửa trong Word rồi thả file lại.

## Capabilities and Constraints

- Hiện có: xem lại đề gốc sau khi tải (chỉ xem, công thức và hình hiện thành nhãn); Phần I, nhóm `<g3>`, đáp án đánh dấu bằng gạch chân ở nhãn; 1 đến 24 mã đề, mỗi mã 3 hoặc 4 chữ số; file tối đa 30 MB; báo tiến độ và cho hủy.
- Chưa có: Phần II, III, IV, nhóm `<g0>` `<g1>` `<g2>`, dấu `*` và `#`, tô đỏ, sửa lỗi trên web, xem trước các đề đã trộn. Giao diện không được nói như đã có.
- Thiếu đáp án hoặc đáp án mâu thuẫn thì chặn xuất file và nêu số câu.
- Không request nào mang dữ liệu đề đi. CSP chỉ cho tài nguyên cùng tên miền: không font, script hay ảnh từ nơi khác, không style nội tuyến.
- Giao diện viết bằng tiếng Việt.

## Brand Commitments

Tên sản phẩm: NewMIX. Chưa có logo.

## Evidence on Hand

Không có lời khen, số người dùng, tên trường hay số liệu tốc độ để trích dẫn. Không được tự đặt ra. Ví dụ đề trên trang phải tự soạn.

## Product Principles

1. Luôn cho thấy bước tiếp theo.
2. Lỗi phải nêu đúng câu và cách sửa trong Word.
3. Không đoán đáp án thay giáo viên.
4. Chỉ hứa những gì bản hiện tại làm được.
5. Sự riêng tư được nói ngắn, đúng chỗ giáo viên chọn file.
