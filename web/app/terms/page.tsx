export const metadata = { title: '이용약관 — campon' };

export default function TermsPage() {
  return (
    <section className="section">
      <div className="wrap legal" style={{ maxWidth: 760 }}>
        <h2 className="section-title">이용약관</h2>
        <p className="note">시행일: 2026-07-06 · 출시 준비 단계의 약관으로 정식 서비스 개시 전 변경될 수 있습니다.</p>
        <h3>제1조 (목적)</h3>
        <p>본 약관은 campon(이하 “회사”)이 제공하는 캠핑 세트 판매 및 캠핑장 예약 대행 서비스(이하 “서비스”)의
          이용 조건과 절차, 회사와 이용자의 권리·의무를 규정함을 목적으로 합니다.</p>
        <h3>제2조 (서비스의 내용)</h3>
        <p>회사는 캠핑 세트의 판매, 캠핑장 자리 확인·예약 접수 대행, 국립자연휴양림 등 외부 예약처의 빈자리 정보
          제공을 합니다. 국립자연휴양림 등 외부 예약처의 실제 예약·결제는 해당 기관(예: 숲나들e)에서 이루어집니다.</p>
        <h3>제3조 (예약 접수와 확정)</h3>
        <p>이용자의 예약 신청은 “접수”이며, 운영자의 자리 확인 후 “확정” 및 결제 안내가 진행됩니다. 접수만으로는
          자리가 보장되지 않습니다.</p>
        <h3>제4조 (취소·환불)</h3>
        <p>결제 전 예약은 마이페이지에서 직접 취소할 수 있습니다. 결제 후 취소·환불은 이용일까지의 잔여일수에 따른
          환불 규정에 따르며, 자세한 기준은 예약 확정 시 안내합니다.</p>
        <p className="note" style={{ marginTop: 24 }}>문의: rhaps1dy@gmail.com</p>
      </div>
    </section>
  );
}
