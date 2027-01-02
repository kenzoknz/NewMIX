import type { Issue, IssueCode } from '../engine/model';

const ISSUE_MESSAGES: Record<IssueCode, string> = {
  EMPTY_EXAM: 'Không tìm thấy câu hỏi nào trong file.',
  MISSING_OPTIONS: 'Thiếu đủ 4 lựa chọn A, B, C, D.',
  NO_CORRECT_ANSWER: 'Chưa đánh dấu đáp án đúng (cần gạch chân nhãn A., B., C. hoặc D.).',
  MULTIPLE_CORRECT_ANSWERS: 'Có nhiều hơn một đáp án đúng.',
  UNSUPPORTED_GROUP_RULE: 'Bản hiện tại chỉ hỗ trợ nhóm <g3>. Các nhóm <g0>, <g1>, <g2> sẽ được hỗ trợ ở bước tiếp theo.',
  UNSUPPORTED_PINNED_GROUP: 'Bản hiện tại chưa hỗ trợ nhóm cố định có dấu #.',
  UNSUPPORTED_PART: 'Bản hiện tại chỉ hỗ trợ Phần I. Phần II trở đi sẽ được bổ sung ở bước tiếp theo.',
  UNSUPPORTED_OPTION_MARKER: 'Bản hiện tại chưa hỗ trợ ký hiệu * hoặc # trước nhãn lựa chọn.',
  UNSUPPORTED_RED_OPTION: 'Bản hiện tại chỉ nhận đáp án bằng gạch chân ở nhãn, chưa hỗ trợ tô đỏ.',
  UNSUPPORTED_MULTILINE_OPTION: 'Lựa chọn trải dài hơn một đoạn văn, hiện chưa hỗ trợ.',
  UNSUPPORTED_SPACE_SEPARATED_OPTIONS: 'Các lựa chọn trên cùng một dòng đang cách nhau bằng dấu cách thay vì phím Tab.',
  UNSUPPORTED_SECTION_BREAK: 'Có dấu ngắt section nằm giữa câu hỏi.',
  UNSUPPORTED_COMMENTS: 'File còn bình luận (Comment). Hãy xóa bình luận trong Word trước khi trộn.',
  UNSUPPORTED_HIDDEN_TEXT: 'File còn chữ ẩn (Hidden text). Hãy xóa hoặc hiện lại trong Word.',
  UNSUPPORTED_TRACK_CHANGES: 'File còn thay đổi chưa chấp nhận (Track Changes). Hãy chấp nhận hết trong Word.',
  UNSUPPORTED_TAB_IN_OPTION:
    'Có chữ sau dấu tab mà không phải nhãn A., B., C., D. Hãy thay dấu tab bên trong đáp án bằng dấu cách.',
  UNSUPPORTED_FIELD_ACROSS_OPTIONS:
    'Có trường (field) của Word kéo dài qua nhiều đáp án. Hãy chọn trường đó và nhấn Ctrl+Shift+F9 để chuyển thành chữ.',
  UNSUPPORTED_EXPLANATION_NOTE:
    'Phần Giải thích có chú thích cuối trang. Hãy xóa chú thích đó để không lộ lời giải.',
  UNRECOGNIZED_QUESTION:
    'Có câu hỏi không nhận ra được, nằm trước câu đầu tiên của đề hoặc của nhóm. Hãy gõ đúng dạng "Câu 1." hoặc "Câu 1:".',
  CONTENT_ON_MARKER_LINE:
    'Dòng ký hiệu nhóm hoặc tiêu đề phần có câu hỏi hay hình đi kèm. Hãy nhấn Enter để tách thành dòng riêng.',
  CONTENT_MISMATCH: 'Nội dung sau khi trộn không khớp đề gốc nên đã dừng xuất file.',
  TRAILING_CONTENT_AFTER_OPTIONS: 'Có đoạn nội dung thừa nằm sau đáp án D.',
  INVALID_OPTION_ORDER: 'Thứ tự các nhãn lựa chọn không đúng A., B., C., D.',
  INVALID_VARIANT_COUNT: 'Số lượng mã đề phải từ 1 đến 24.',
  EMPTY_VARIANT_CODE: 'Có mã đề đang để trống.',
  INVALID_VARIANT_CODE: 'Mã đề phải gồm 3 hoặc 4 chữ số.',
  DUPLICATE_VARIANT_CODE: 'Các mã đề không được trùng nhau.',
  LEAK_DETECTED: 'Phát hiện dấu đáp án còn sót trong file xuất ra. Hệ thống đã chặn tạo file ZIP.',
};

const ERROR_CODE_MESSAGES: Record<string, string> = {
  FILE_TOO_LARGE: 'File vượt quá giới hạn 30 MB.',
  LEGACY_DOC_OR_ENCRYPTED: 'File là định dạng .doc cũ hoặc có đặt mật khẩu. Hãy lưu lại dạng .docx không mật khẩu.',
  INVALID_ZIP: 'File không phải định dạng DOCX hợp lệ hoặc bị hỏng.',
  TOO_MANY_ENTRIES: 'File chứa quá nhiều thành phần bên trong (vượt 5.000 mục).',
  UNCOMPRESSED_TOO_LARGE: 'Dung lượng giải nén của file vượt quá giới hạn 200 MB.',
  MACRO_NOT_ALLOWED: 'Không hỗ trợ file chứa macro (.docm / vbaProject.bin).',
  MISSING_DOCUMENT_XML: 'File DOCX bị thiếu nội dung chính (word/document.xml).',
  DOCTYPE_NOT_ALLOWED: 'File chứa khai báo XML không an toàn (DOCTYPE) nên đã bị từ chối.',
  XML_PARSE_ERROR: 'Nội dung XML bên trong file DOCX bị lỗi cấu trúc.',
  EXAM_HAS_ERRORS: 'Đề gốc còn lỗi nên chưa thể trộn.',
  INVALID_VARIANT_CODES: 'Danh sách mã đề chưa hợp lệ.',
  CONTENT_MISMATCH:
    'Nội dung sau khi trộn không khớp đề gốc nên đã dừng xuất file. Hãy kiểm tra các câu bên dưới.',
  LEAK_DETECTED: 'Phát hiện dấu lộ đáp án trong đề xuất ra nên đã dừng tải file.',
  NO_EXAM_LOADED: 'Chưa có đề nào được nạp.',
  CANCELLED: 'Đã hủy thao tác trộn đề.',
  WORKER_CRASHED: 'Bộ xử lý gặp sự cố đột ngột. Vui lòng thử lại.',
  UNKNOWN_ERROR: 'Có lỗi không xác định khi xử lý file.',
};

export function formatIssue(issue: Issue): string {
  const base = ISSUE_MESSAGES[issue.code];
  if (issue.questionNumber !== undefined) {
    return `Câu ${issue.questionNumber}: ${base}`;
  }
  return base;
}

export function formatErrorCode(code: string): string {
  return ERROR_CODE_MESSAGES[code] ?? ERROR_CODE_MESSAGES.UNKNOWN_ERROR!;
}
