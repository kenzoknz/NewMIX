import type { Issue, IssueCode } from '../engine/model';

const ISSUE_MESSAGES: Record<IssueCode, string> = {
  EMPTY_EXAM: 'Không tìm thấy câu hỏi nào. Hãy tự gõ "Câu 1." ở đầu mỗi câu. Số do Word tự đánh (Numbering) thì NewMIX không đọc được.',
  MISSING_OPTIONS: 'Chưa đủ bốn đáp án. Hãy tự gõ đủ A. B. C. D., mỗi đáp án một dòng, không dùng đánh chữ tự động của Word.',
  NO_CORRECT_ANSWER: 'Chưa đánh dấu đáp án đúng (cần gạch chân nhãn A., B., C. hoặc D.).',
  MULTIPLE_CORRECT_ANSWERS: 'Có nhiều hơn một nhãn được gạch chân. Hãy bỏ gạch chân ở các đáp án sai.',
  UNSUPPORTED_GROUP_RULE: 'Bản này chỉ nhận nhóm <g3>. Nếu chấp nhận đảo cả câu hỏi và đáp án, hãy đổi ký hiệu <g0>, <g1>, <g2> thành <g3>.',
  UNSUPPORTED_PINNED_GROUP: 'Bản này chưa giữ được vị trí nhóm. Hãy bỏ dấu # trong ký hiệu nhóm.',
  UNSUPPORTED_PART: 'Bản này chỉ trộn được Phần I. Hãy tách Phần II trở đi sang file khác.',
  UNSUPPORTED_OPTION_MARKER: 'Bản này chưa nhận dấu * hoặc # trước nhãn. Hãy xóa dấu đó, rồi gạch chân nhãn của đáp án đúng.',
  UNSUPPORTED_RED_OPTION: 'Bản này chưa nhận đáp án tô đỏ. Hãy đổi nhãn về màu đen và gạch chân nhãn của đáp án đúng.',
  UNSUPPORTED_MULTILINE_OPTION: 'Có đáp án dài hơn một đoạn. Hãy gộp mỗi đáp án thành một đoạn, không nhấn Enter ở giữa.',
  UNSUPPORTED_SPACE_SEPARATED_OPTIONS: 'Các đáp án chung dòng đang cách nhau bằng dấu cách. Hãy thay bằng phím Tab hoặc xuống dòng.',
  UNSUPPORTED_SECTION_BREAK: 'Có dấu ngắt section (Section Break) nằm giữa câu hỏi. Hãy bật ¶ trong Word rồi xóa dấu đó.',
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
    'Có câu hỏi không nhận ra được, nằm trước câu đầu tiên của đề hoặc của nhóm. Hãy tự gõ đúng dạng "Câu 1." hoặc "Câu 1:", không dùng đánh số tự động của Word.',
  CONTENT_ON_MARKER_LINE:
    'Dòng ký hiệu nhóm hoặc tiêu đề phần có câu hỏi hay hình đi kèm. Hãy nhấn Enter để tách thành dòng riêng.',
  CONTENT_MISMATCH:
    'Nội dung sau khi trộn không khớp đề gốc nên đã dừng xuất file. Hãy gõ lại câu này trong Word, mỗi đáp án một dòng.',
  TRAILING_CONTENT_AFTER_OPTIONS: 'Có nội dung nằm sau đáp án D. Hãy chuyển lên trước đáp án A hoặc xóa đi. Nếu đó là câu mới, hãy tự gõ "Câu" và số ở đầu.',
  INVALID_OPTION_ORDER: 'Nhãn đáp án không theo thứ tự. Hãy sửa lại thành A. B. C. D.',
  INVALID_VARIANT_COUNT: 'Số lượng mã đề phải từ 1 đến 24.',
  EMPTY_VARIANT_CODE: 'Có mã đề đang để trống.',
  INVALID_VARIANT_CODE: 'Mã đề phải gồm 3 hoặc 4 chữ số.',
  DUPLICATE_VARIANT_CODE: 'Các mã đề không được trùng nhau.',
  LEAK_DETECTED: 'Đề học sinh còn sót dấu đáp án nên đã dừng xuất file. Hãy kiểm tra trong Word: chỉ gạch chân nhãn của đáp án đúng.',
};

const ERROR_CODE_MESSAGES: Record<string, string> = {
  FILE_TOO_LARGE: 'File vượt quá 30 MB. Hãy nén ảnh trong Word (Picture Format > Compress Pictures) rồi lưu lại.',
  LEGACY_DOC_OR_ENCRYPTED: 'File là định dạng .doc cũ hoặc có đặt mật khẩu. Hãy lưu lại dạng .docx không mật khẩu.',
  INVALID_ZIP: 'File này không phải .docx hoặc đã hỏng. Hãy mở bằng Word, chọn Save As và lưu lại dạng .docx.',
  TOO_MANY_ENTRIES: 'File chứa quá nhiều thành phần bên trong (vượt 5.000 mục).',
  UNCOMPRESSED_TOO_LARGE: 'Dung lượng giải nén của file vượt quá giới hạn 200 MB.',
  MACRO_NOT_ALLOWED: 'NewMIX không nhận file có macro. Hãy mở bằng Word, chọn Save As và lưu dạng .docx.',
  MISSING_DOCUMENT_XML: 'File DOCX bị thiếu nội dung chính (word/document.xml).',
  DOCTYPE_NOT_ALLOWED: 'File chứa khai báo XML không an toàn (DOCTYPE) nên đã bị từ chối.',
  XML_PARSE_ERROR: 'Nội dung XML bên trong file DOCX bị lỗi cấu trúc.',
  EXAM_HAS_ERRORS: 'Đề gốc còn lỗi nên chưa thể trộn.',
  INVALID_VARIANT_CODES: 'Danh sách mã đề chưa hợp lệ.',
  CONTENT_MISMATCH:
    'Nội dung sau khi trộn không khớp đề gốc nên đã dừng xuất file. Hãy xem các câu được báo lỗi.',
  LEAK_DETECTED: 'Đề học sinh còn sót dấu đáp án nên đã dừng xuất file.',
  NO_EXAM_LOADED: 'Chưa có đề nào được nạp.',
  CANCELLED: 'Đã hủy thao tác trộn đề.',
  WORKER_CRASHED: 'Bộ xử lý gặp sự cố đột ngột. Vui lòng thử lại.',
  UNKNOWN_ERROR: 'Có lỗi không xác định khi xử lý file.',
};

/** The message alone; the page shows the question number next to it. */
export function formatIssueText(issue: Issue): string {
  return ISSUE_MESSAGES[issue.code];
}

export function formatErrorCode(code: string): string {
  return ERROR_CODE_MESSAGES[code] ?? ERROR_CODE_MESSAGES.UNKNOWN_ERROR!;
}
