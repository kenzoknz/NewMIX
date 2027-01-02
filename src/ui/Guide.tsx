import type { ReactNode } from 'react';

const RULES: readonly { readonly title: string; readonly detail: ReactNode }[] = [
  { title: 'Bắt đầu mỗi câu bằng chữ “Câu”', detail: 'Ví dụ: Câu 1. Câu 2. Hãy tự gõ số, không dùng đánh số tự động của Word.' },
  { title: 'Nhấn Enter trước khi gõ đáp án', detail: 'Đáp án không nằm chung dòng với câu hỏi.' },
  {
    title: 'Đáp án bắt đầu bằng A. B. C. D.',
    detail: 'Nên gõ mỗi đáp án một dòng. Nếu gõ chung dòng, cách nhau bằng phím Tab.',
  },
  {
    title: 'Gạch chân nhãn của đáp án đúng',
    detail: (
      <>
        Ví dụ: <u>B.</u> Đề học sinh sẽ không còn dấu này.
      </>
    ),
  },
  { title: 'Đặt hình ở chế độ In Line with Text', detail: 'Để hình đi theo đúng câu khi trộn.' },
  {
    title: 'Lời giải để ở cuối file',
    detail: (
      <>
        Gõ dòng <span className="nowrap">---Giải thích---</span> trước lời giải. Từ dòng này trở đi không có trong đề
        học sinh.
      </>
    ),
  },
];

/** Keep `supported` in step with what readExam accepts. */
const GROUP_TAGS = [
  { tag: '<g3>', effect: 'Đảo cả câu hỏi và đáp án', supported: true },
  { tag: '<g2>', effect: 'Chỉ đảo đáp án', supported: false },
  { tag: '<g1>', effect: 'Chỉ đảo câu hỏi', supported: false },
  { tag: '<g0>', effect: 'Giữ nguyên, ví dụ bài nghe Tiếng Anh', supported: false },
] as const;

export function Guide() {
  return (
    <div className="guide">
      <h2>Cách soạn đề gốc</h2>
      <div className="guide-main">
        <ol className="guide-rules">
          {RULES.map((rule) => (
            <li key={rule.title}>
              <h3>{rule.title}</h3>
              <p>{rule.detail}</p>
            </li>
          ))}
        </ol>
        <div className="guide-sample" role="img" aria-label="Câu mẫu: 2 + 2 bằng mấy? Nhãn B được gạch chân vì B là đáp án đúng.">
          <p>
            <strong>Câu 1.</strong> 2 + 2 bằng mấy?
          </p>
          <p>A. 3</p>
          <p>
            <u>B.</u> 4
          </p>
          <p>C. 5</p>
          <p>D. 6</p>
        </div>
      </div>

      <h3 className="guide-groups-title">Trộn theo nhóm câu</h3>
      <p>
        Gõ ký hiệu vào dòng ngay trên nhóm câu. Không ghi gì thì NewMIX trộn như <strong>{'<g3>'}</strong>.
      </p>
      <table className="guide-groups">
        <tbody>
          {GROUP_TAGS.map(({ tag, effect, supported }) => (
            <tr key={tag}>
              <th scope="row">{tag}</th>
              <td>{effect}</td>
              <td>{!supported && <span className="tag-off">chưa hỗ trợ</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="guide-note">
        <strong>Bản này chưa nhận:</strong> Phần II, III, IV, chữ “Question”, đáp án tô đỏ, dấu # để cố định đáp án (#A.)
        hoặc nhóm ({'<#g3>'}).
      </p>
    </div>
  );
}

/** The same guide, reachable while an exam is on screen. */
export function GuidePopover() {
  return (
    <>
      <button type="button" className="btn btn-quiet" popoverTarget="guide">
        Cách soạn đề
      </button>
      <div id="guide" popover="auto" className="guide-popover" role="dialog" aria-label="Cách soạn đề gốc">
        <Guide />
        <button type="button" className="btn btn-secondary" popoverTarget="guide" popoverTargetAction="hide">
          Đóng
        </button>
      </div>
    </>
  );
}
