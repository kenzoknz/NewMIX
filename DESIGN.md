---
name: NewMIX
description: Web trộn đề trắc nghiệm từ file Word, sáng, gọn và dịu mắt.
colors:
  accent: "#3262c4"
  accent-deep: "#264fa4"
  accent-tint: "#edf2fc"
  ok: "#1c6640"
  ok-tint: "#e6f4ec"
  error: "#a93226"
  error-tint: "#fcf0ee"
  ground: "#f4f6f9"
  surface: "#ffffff"
  ink: "#18212f"
  ink-soft: "#55627a"
  line: "#dfe4ec"
  line-strong: "#8490a5"
  button-border: "#c4ccd9"
  tag-surface: "#ebeff5"
  disabled-surface: "#e7ebf1"
  disabled-ink: "#5f6b80"
typography:
  display:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "clamp(1.625rem, 1.2rem + 1.8vw, 2.25rem)"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.6
  body:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-small:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.6
  button-large:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.6
  hint:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  tag: "6px"
  radius: "10px"
  radius-lg: "16px"
spacing:
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "1.75rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.radius}"
    padding: "0 1.25rem"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.accent-deep}"
  button-primary-large:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.button-large}"
    rounded: "{rounded.radius}"
    height: "52px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.radius}"
    padding: "0 1.25rem"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.ground}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.accent-deep}"
    typography: "{typography.label}"
    rounded: "{rounded.radius}"
    padding: "0 1.25rem"
    height: "44px"
  button-quiet-hover:
    backgroundColor: "{colors.accent-tint}"
  button-disabled:
    backgroundColor: "{colors.disabled-surface}"
    textColor: "{colors.disabled-ink}"
  code-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.radius}"
    height: "44px"
  code-input-invalid:
    backgroundColor: "{colors.error-tint}"
  stepper:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    height: "48px"
  dropzone:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.radius-lg}"
    padding: "2.5rem 1.5rem 2.25rem"
  dropzone-dragging:
    backgroundColor: "{colors.accent-tint}"
  exam-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius-lg}"
  option-correct:
    backgroundColor: "{colors.ok-tint}"
    textColor: "{colors.ok}"
    rounded: "{rounded.radius}"
    padding: "0.4rem 0.75rem"
  message-error:
    backgroundColor: "{colors.error-tint}"
    textColor: "{colors.error}"
    typography: "{typography.body-small}"
    rounded: "{rounded.radius}"
    padding: "0.8rem 1rem"
  message-success:
    backgroundColor: "{colors.ok-tint}"
    textColor: "{colors.ok}"
    typography: "{typography.body-small}"
    rounded: "{rounded.radius}"
    padding: "0.8rem 1rem"
  tag:
    backgroundColor: "{colors.tag-surface}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.hint}"
    rounded: "{rounded.tag}"
    padding: "0.15rem 0.55rem"
---

# Design System: NewMIX

## Overview

**Creative North Star: "Tờ đề trên bàn sáng"**

Đề của giáo viên là phần chính. Nền xám xanh rất nhạt như mặt bàn, tờ đề trắng nằm trên đó. Phần còn lại giữ yên lặng để giáo viên đọc câu hỏi và thấy bước tiếp theo.

Giao diện sáng, gọn, hiện đại, màu dịu. Mỗi màu có một việc: xanh dương để thao tác, xanh lá cho đáp án đúng và kết quả tốt, đỏ cho lỗi. Chữ vừa phải, nút đủ lớn, khoảng trống đủ thở trên màn hình laptop.

Chủ dự án đã loại màu gắt và chữ quá khổ.

**Key Characteristics:**
- Nền nhạt, mặt trắng, viền mảnh.
- Một màu xanh dương cho thao tác.
- Một họ chữ, đủ dấu tiếng Việt.
- Cài đặt bên trái, tờ đề bên phải.
- Gần như phẳng, chỉ đổ bóng ở phần nổi.

## Colors

Bảng màu lạnh và dịu: nền xám xanh, chữ xanh đen, ba màu có nghĩa riêng.

### Primary
- **Xanh thao tác** (`accent`, #3262c4): nút chính, công tắc đang bật, thanh tiến độ, viền focus, biểu tượng file, viền vùng thả khi đang kéo.
- **Xanh đậm** (`accent-deep`, #264fa4): nút chính khi rê chuột, chữ của liên kết và nút nhẹ, số thứ tự trong hướng dẫn.
- **Xanh phớt** (`accent-tint`, #edf2fc): nền khi rê chuột lên nút nhẹ, nền vùng thả khi đang kéo, nền số thứ tự.

### Secondary
- **Xanh lá đúng** (`ok`, #1c6640) trên **Xanh lá phớt** (`ok-tint`, #e6f4ec): đáp án đúng, file hợp lệ, trộn xong.

### Tertiary
- **Đỏ gạch** (`error`, #a93226) trên **Đỏ phớt** (`error-tint`, #fcf0ee): câu có lỗi, ô nhập sai, thông báo lỗi.

### Neutral
- **Nền bàn** (`ground`, #f4f6f9): nền trang, nút tăng giảm, khung câu mẫu, ô bị khóa.
- **Trắng giấy** (`surface`, #ffffff): thanh trên, cột cài đặt, tờ đề, vùng thả, hướng dẫn.
- **Mực** (`ink`, #18212f): chữ chính.
- **Mực nhạt** (`ink-soft`, #55627a): gợi ý và ghi chú. Tương phản 5,68:1 trên nền bàn, 6,15:1 trên trắng.
- **Kẻ mảnh** (`line`, #dfe4ec): đường chia câu, viền tờ đề, viền cột.
- **Kẻ rõ** (`line-strong`, #8490a5): viền ô nhập, công tắc đang tắt. Tương phản 3,22:1 trên trắng.
- **Viền nút phụ** (`button-border`, #c4ccd9): viền nút phụ khi chưa rê chuột.
- **Nền nhãn** (`tag-surface`, #ebeff5): nhãn "chưa hỗ trợ" và nhãn thay cho công thức, hình, bảng.
- **Nền khóa** (`disabled-surface`, #e7ebf1) và **Chữ khóa** (`disabled-ink`, #5f6b80): nút chưa bấm được.

### Named Rules
**The One Job Per Colour Rule.** Xanh dương dành cho thao tác và chỉ dẫn. Xanh lá chỉ dành cho đáp án đúng và thành công. Đỏ chỉ dành cho lỗi. Không dùng ba màu này để trang trí.

**The Never Colour Alone Rule.** Màu luôn đi kèm chữ hoặc biểu tượng. Đáp án đúng có dấu tích và chữ cho trình đọc màn hình. Lỗi có câu giải thích.

## Typography

**Display Font:** Be Vietnam Pro (dự phòng system-ui, sans-serif)
**Body Font:** Be Vietnam Pro (dự phòng system-ui, sans-serif)

**Character:** Một họ chữ cho toàn trang. Rõ, thân thiện, dấu tiếng Việt đặt đúng chỗ. Thứ bậc đến từ độ đậm trước, cỡ chữ sau.

### Hierarchy
- **Display** (700, clamp(1.625rem, 1.2rem + 1.8vw, 2.25rem), 1.3): tiêu đề trang chủ, mỗi trang một lần.
- **Headline** (700, 1.375rem, 1.3): tiêu đề tờ đề và hướng dẫn.
- **Title** (600, 1.25rem, 1.6): lời mời trong vùng thả. Tên NewMIX cùng cỡ nhưng đậm 700, giãn chữ -0.02em.
- **Body** (400, 1rem, 1.6): câu hỏi, lựa chọn, hướng dẫn. Số câu và tên quy tắc cùng cỡ, đậm 700.
- **Body small** (400, 0.9375rem, 1.6): thông báo, trạng thái file, ghi chú.
- **Label** (600, 1rem, 1.6): nhãn trường, nút, mã đề, chữ cái A B C D. Nút lớn dùng 1.0625rem.
- **Hint** (400, 0.875rem, 1.6): gợi ý dưới ô nhập, nhãn nhỏ. Đây là cỡ nhỏ nhất cho chữ giao diện.

### Named Rules
**The Three Weights Rule.** Chỉ dùng độ đậm 400, 600 và 700. Đó là các file chữ đi kèm trang, gồm bộ latin và vietnamese.

**The Modest Headline Rule.** Chữ lớn nhất là 2.25rem. Chủ dự án đã loại chữ khổ lớn.

**The Steady Digits Rule.** Số đề, mã đề và tiến độ dùng chữ số đều cột (tabular-nums).

## Layout

Trang chủ là một cột giữa, rộng tối đa 900px: tiêu đề, vùng thả, dòng về riêng tư, rồi khung "Cách soạn đề gốc". Hướng dẫn chia hai cột: quy tắc bên trái, câu mẫu rộng 15rem bên phải.

Sau khi tải đề, trang chia hai cột: cài đặt 340px bên trái, tờ đề bên phải rộng tối đa 920px. Thanh trên cao 64px và cột cài đặt đứng yên khi cuộn. Nút trộn nằm ở đáy cột nên luôn thấy được, phần cài đặt phía trên tự cuộn.

Mỗi câu có cột số câu 5rem và cột nội dung. Bốn lựa chọn xếp hai cột.

Khoảng cách hay dùng là 0.5, 0.75, 1, 1.25 và 1.75rem. CSS viết thẳng các giá trị này, chưa có biến riêng.

- **Laptop thấp** (rộng từ 861px, cao tới 800px): thu gọn khoảng cách, ô nhập còn 40px, nút trộn còn 46px.
- **Rộng tới 860px:** một cột, cài đặt nằm trên tờ đề và cuộn cùng trang. Số câu nằm trên nội dung.
- **Rộng tới 480px:** các lựa chọn xếp một cột.

## Elevation & Depth

Hệ thống gần như phẳng. Chiều sâu đến từ mặt trắng trên nền xám xanh và viền 1px. Tờ đề, vùng thả và thông báo không có bóng.

### Shadow Vocabulary
- **Mép khu nút** (`box-shadow: 0 -10px 16px -12px rgb(24 33 47 / 0.22)`): phía trên khu nút ở đáy cột, cho biết phần cài đặt còn cuộn được. Bỏ ở màn hình rộng tới 860px.
- **Bảng nổi** (`box-shadow: 0 16px 40px -12px rgb(24 33 47 / 0.25)`): bảng hướng dẫn mở đè lên đề.

### Named Rules
**The Shadow Means Overlap Rule.** Chỉ đổ bóng khi có phần thật sự nằm trên phần khác.

## Shapes

Góc bo vừa, theo cỡ của khối. Khối lớn như vùng thả, tờ đề, hướng dẫn và khung lỗi bo 16px. Nút, ô nhập, đáp án và thông báo bo 10px. Nhãn nhỏ bo 6px. Số thứ tự và núm công tắc là hình tròn.

Viền liền 1px để chia và bao. Viền nét đứt chỉ có nghĩa "thả file vào đây": 2px ở trang chủ, 3px khi kéo file lên đề đang mở.

Biểu tượng là SVG nét 1.75, đầu nét tròn, khung 24, hiển thị 18 đến 36px và lấy màu theo chữ.

## Components

Mọi thành phần bấm hoặc nhập được đều có viền focus xanh 2px. Chuyển động ngắn: 0.15s cho màu nút, 0.2 đến 0.5s cho công tắc, biểu tượng file, tiến độ và tờ đề lúc hiện ra. Khi máy bật giảm chuyển động thì tắt hết.

### Buttons
Rõ việc và dễ bấm.
- **Shape:** bo 10px, cao tối thiểu 44px, đệm ngang 1.25rem.
- **Primary:** nền xanh thao tác, chữ trắng. Nút của bước chính cao 52px, chữ 1.0625rem.
- **Hover / Focus:** nền chuyển sang xanh đậm. Viền focus cách nút 2px.
- **Secondary:** nền trắng, viền mảnh, chữ mực. Rê chuột thì nền xám xanh và viền rõ hơn.
- **Quiet:** không nền, chữ xanh đậm. Dùng cho "Cách soạn đề" trên thanh trên.
- **Disabled:** nền khóa, chữ khóa, không viền. Có chữ bên dưới nói cần sửa gì.

### Chips
- **Style:** nhãn tĩnh, nền xám nhạt, chữ mực nhạt, bo 6px. Không bấm được.
- **State:** nhãn nằm trong đáp án đúng đổi sang nền xanh lá (#cfe7da) và lấy màu chữ xung quanh.

### Cards / Containers
- **Corner Style:** bo 16px, khung câu mẫu bên trong bo 10px.
- **Background:** trắng trên nền bàn, khung bên trong dùng màu nền bàn.
- **Shadow Strategy:** không bóng, trừ bảng nổi.
- **Border:** tờ đề và bảng nổi có viền mảnh. Khung hướng dẫn ở trang chủ không viền.
- **Internal Padding:** câu hỏi 1.5rem 1.75rem, hướng dẫn 2rem 2.25rem, khung lỗi 1.25rem 1.5rem.

### Inputs / Fields
- **Style:** nền trắng, viền kẻ rõ 1px, bo 10px, chữ đậm 600 ở giữa. Nhãn nằm trên, gợi ý nằm dưới. Mã đề xếp bốn ô một hàng.
- **Focus:** viền focus xanh 2px. Bộ tăng giảm sáng viền cả khối.
- **Error / Disabled:** mã đề sai có viền đỏ 2px, nền đỏ phớt và câu sửa lỗi. Ô bị khóa dùng nền bàn và chữ mực nhạt.

### Navigation
Thanh trên màu trắng, cao 64px, viền dưới mảnh. Bên trái là tên NewMIX bằng chữ. Khi đang mở đề, bên phải có nút "Cách soạn đề". Không có menu.

### Exam Sheet
Tờ đề là thành phần riêng của NewMIX. Cả đề nằm trên một mặt trắng, các câu chia bằng đường kẻ mảnh, không tách thành thẻ. Đáp án đúng có nền xanh lá phớt và dấu tích, tắt được bằng công tắc. Câu có lỗi đổi số câu sang đỏ và ghi lỗi ngay dưới các lựa chọn. Bấm số câu trong khung lỗi thì trang cuộn tới câu đó và viền xanh câu đó.

### Dropzone
Khối lớn nhất trang chủ: viền nét đứt màu #a9b8d3, biểu tượng file, lời mời, nút chính, giới hạn file. Khi kéo file vào, nền thành xanh phớt, viền thành xanh thao tác, biểu tượng nhích lên 6px.

### Messages
Nền nhạt, chữ cùng màu đậm, biểu tượng ở đầu dòng. Đỏ cho lỗi, xanh lá cho trộn xong. Không có viền.

## Do's and Don'ts

### Do:
- **Do** dùng màu qua biến trong `:root` của `src/ui/styles.css`.
- **Do** giữ một nút chính cho mỗi bước, các nút khác là nút phụ hoặc nút nhẹ.
- **Do** viết chữ giao diện bằng tiếng Việt có dấu, ngắn và nói rõ việc cần làm.
- **Do** đặt lỗi cạnh chỗ sai và nói cách sửa.
- **Do** viết mọi style trong file CSS. CSP không cho style nội tuyến, kể cả thuộc tính `style`.
- **Do** để font đi kèm trang dưới dạng file riêng, và vẽ biểu tượng bằng SVG trong component.
- **Do** kiểm tra màn hình laptop thấp: nút trộn phải luôn thấy được.

### Don't:
- **Don't** dùng màu gắt. Vàng nghệ và nền đen dải màu đã bị loại.
- **Don't** dùng chữ khổ lớn. Giới hạn là 2.25rem.
- **Don't** dùng xanh lá hay đỏ ngoài nghĩa đúng và lỗi.
- **Don't** tải font, ảnh hay script từ nơi khác, và không dùng URL `data:`.
- **Don't** tách từng câu hỏi thành thẻ riêng hay đổ bóng lên tờ đề.
- **Don't** hiện tính năng chưa có như đã có. Gắn nhãn "chưa hỗ trợ".
