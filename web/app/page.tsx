import Link from 'next/link';
import { PRODUCT_SETS } from '@campon/shared';

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <p className="eyebrow">처음 캠핑을 위한 가장 단순한 방법</p>
          <h1>텐트 없이<br />시작하는 가족 캠핑</h1>
          <p className="lead">
            장비를 사 모을 필요도, 어디로 갈지 고민할 필요도 없습니다.
            꼭 필요한 것만 담은 캠핑 세트와 캠핑장 예약을 한 곳에서 준비해 드립니다.
          </p>
          <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
            <Link href="/apply" className="btn btn-solid">사전신청 하기</Link>
            <Link href="/sets" className="btn btn-line">세트 살펴보기 →</Link>
          </div>
        </div>
      </section>

      <section className="band section">
        <div className="wrap">
          <h2 className="section-title">준비는 저희가 합니다</h2>
          <div className="cards">
            <div className="card"><h3>01 · 우리 가족 알려주기</h3><p className="note">인원과 가고 싶은 지역·요일만 알려주세요. 2분이면 충분합니다.</p></div>
            <div className="card"><h3>02 · 세트와 캠핑장 고르기</h3><p className="note">가족에 맞는 캠핑 세트와 갈 만한 캠핑장을 추천해 드립니다.</p></div>
            <div className="card"><h3>03 · 받아서, 다녀오기</h3><p className="note">세트는 집 또는 캠핑장으로 배송됩니다. 도착하면 즐기기만 하세요.</p></div>
          </div>
        </div>
      </section>

      <section className="section" id="sets">
        <div className="wrap">
          <h2 className="section-title">캠핑 세트</h2>
          <p className="section-sub">군더더기 없이, 처음에 꼭 필요한 것만. 텐트 · 테이블 · 의자 · 망치로 구성했습니다.</p>
          <div className="cards">
            {PRODUCT_SETS.map((s) => (
              <article key={s.code} className={`card ${s.featured ? 'card-featured' : ''}`}>
                {s.featured && <span className="tag">가장 많이 고르는</span>}
                <h3>{s.name}</h3>
                <p className="note">{s.desc}</p>
                <ul className="spec">{s.spec.map((x) => <li key={x}>{x}</li>)}</ul>
                <div className="price">{s.priceKrw.toLocaleString()}<span className="cur">원</span></div>
                <Link href={`/sets?code=${s.code}`} className={`btn full ${s.featured ? 'btn-solid' : 'btn-line'}`}>구매하기</Link>
              </article>
            ))}
          </div>
          <p className="note" style={{ marginTop: 16 }}>구성과 가격은 출시 준비 단계의 예정 사항이며 변경될 수 있습니다.</p>
        </div>
      </section>
    </>
  );
}
