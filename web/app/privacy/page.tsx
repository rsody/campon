export const metadata = { title: '개인정보 처리방침 — campon' };

export default function PrivacyPage() {
  return (
    <section className="section">
      <div className="wrap legal" style={{ maxWidth: 760 }}>
        <h2 className="section-title">개인정보 수집·이용 안내</h2>
        <p className="note">시행일: 2026-07-06 · 출시 준비 단계 안내로 정식 서비스 개시 전 변경될 수 있습니다.</p>
        <h3>1. 수집 항목</h3>
        <p>회원가입 시 이메일, 비밀번호(암호화 저장), 연락처(선택). 예약 시 희망 지역·날짜·인원 범위.</p>
        <h3>2. 수집·이용 목적</h3>
        <p>회원 식별 및 로그인, 예약 접수·자리 확인 안내, 결제 안내, 고객 문의 응대.</p>
        <h3>3. 보유·이용 기간</h3>
        <p>회원 탈퇴 시 지체 없이 파기합니다. 단, 관계 법령에 따라 보관이 필요한 경우 해당 기간 동안 보관합니다.</p>
        <h3>4. 제3자 제공</h3>
        <p>캠핑장 자리 확인·예약을 위해 필요한 최소한의 정보를 해당 캠핑장·예약처에 제공할 수 있으며, 그 외에는
          법령에 근거하지 않는 한 제공하지 않습니다.</p>
        <h3>5. 이용자의 권리</h3>
        <p>이용자는 언제든지 본인의 개인정보 열람·정정·삭제·처리정지를 요청할 수 있습니다.</p>
        <p className="note" style={{ marginTop: 24 }}>개인정보 문의: rhaps1dy@gmail.com</p>
      </div>
    </section>
  );
}
