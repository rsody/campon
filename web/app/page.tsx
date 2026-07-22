import Link from 'next/link';
import { PRODUCT_SETS } from '@campon/shared';

// 무료 상업 이용 가능(Unsplash License) 캠핑 사진. 사용자 브라우저가 직접 로드.
// 사진이 안 떠도 globals.css 의 background-color 로 자연스럽게 폴백된다.
const U = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
const IMG = {
  hero: U('1504280390367-361c6d9f38f4'),       // 들판의 텐트들
  entry: U('1487730116645-74489c95b41b', 800), // 숲속 텐트
  standard: U('1504851149312-7a075b496cc7', 800), // 캠핑 야경
  premium: U('1537565266759-34bbc16b2e0b', 800),  // 글램핑
  booking: U('1496545672447-f699b503d270'),    // 호숫가 자연
  brand: U('1470246973918-29a93221c455'),       // 숲
};
const setImg: Record<string, string> = { ENTRY: IMG.entry, STANDARD: IMG.standard, PREMIUM: IMG.premium };

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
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
          <div className="hero-media" role="img" aria-label="캠핑 세트와 캠핑장 사진"
            style={{ backgroundImage: `url(${IMG.hero})` }} />
        </div>
      </section>

      {/* HOW */}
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

      {/* SETS */}
      <section className="section" id="sets">
        <div className="wrap">
          <h2 className="section-title">캠핑 세트</h2>
          <p className="section-sub">군더더기 없이, 처음에 꼭 필요한 것만. 텐트 · 테이블 · 의자 · 망치로 구성했습니다.</p>
          <div className="cards">
            {PRODUCT_SETS.map((s) => (
              <article key={s.code} className={`card ${s.featured ? 'card-featured' : ''}`}>
                <div className="card-media" role="img" aria-label={`${s.name} 세트 사진`}
                  style={{ backgroundImage: `url(${setImg[s.code]})` }} />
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

      {/* BOOKING */}
      <section className="band section">
        <div className="wrap split">
          <div className="split-media" role="img" aria-label="캠핑장 사진"
            style={{ backgroundImage: `url(${IMG.booking})` }} />
          <div>
            <h2 className="section-title">갈 만한 곳을, 갈 만한 날에</h2>
            <p className="lead">전국 캠핑장 정보와 날씨를 함께 봅니다. 이번 주 가기 좋은 곳,
              비 걱정 적은 날을 가족 취향에 맞춰 추천합니다. 예약이 어려운 자리는 대신 알아봐 드립니다.</p>
            <p className="lead" style={{ marginTop: 10 }}>예약 경쟁이 치열한 <b>국립자연휴양림</b>은 날짜별 빈자리를
              한눈에 모아 보여드립니다. 원하는 날을 고르면 숲나들e에서 바로 예약하세요.</p>
            <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/forest" className="btn btn-solid">자연휴양림 빈자리 보기 →</Link>
              <Link href="/booking" className="btn btn-line">캠핑장 예약 →</Link>
            </div>
          </div>
        </div>
      </section>

      {/* BRAND */}
      <section className="section brand-band"
        style={{ backgroundImage: `linear-gradient(rgba(255,255,255,.93), rgba(255,255,255,.95)), url(${IMG.brand})` }}>
        <div className="wrap" style={{ textAlign: 'center', maxWidth: 680 }}>
          <p className="eyebrow">브랜드</p>
          <h2 className="section-title">꼭 필요한 것만. 군더더기 없이.</h2>
          <p className="lead" style={{ margin: '0 auto' }}>
            화려한 기능도, 과한 포장도 덜어냈습니다. 처음 캠핑에 정말 필요한 것만 적정한 품질로 직접 만듭니다.
            그래서 가격은 합리적이고, 쓰임은 분명합니다.
          </p>
        </div>
      </section>
    </>
  );
}
