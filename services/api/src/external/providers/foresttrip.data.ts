/**
 * 숲나들e(국립자연휴양림 통합예약, foresttrip.go.kr) 큐레이션 마스터.
 *
 * 출처/성격: 실존 국립자연휴양림의 공개 기본정보(명칭·소재지·구성)를 정리한 것.
 * 빈자리(remaining/status)는 이 파일이 아니라 배치 동기화로 생성되는 캐시다.
 * 실제 예약은 reserveUrl(숲나들e) 딥링크로 위임한다 — 인앱 예약이 아니다.
 *
 * ⚠️ 좌표·구역 구성은 대표값이며, 운영 채택 전 숲나들e 최신 정보로 재검증한다
 *   (DATA §2 "필드명은 대표 예시, 단정 표현 금지" 원칙 준수).
 */
import type { ProviderCampground } from './provider.interface';

// 숲나들e 자연휴양림 예약 포털(FRIP). 휴양림명으로 검색해 실제 예약을 진행한다.
export const FORESTTRIP_RESERVE_BASE = 'https://www.foresttrip.go.kr/main.do?hmpgId=FRIP';
export const FORESTTRIP_HOME = 'https://www.foresttrip.go.kr/index.jsp';

// 무료 상업이용 가능 이미지(Unsplash License). 브라우저가 직접 로드, 실패해도 UI는 폴백.
const IMG = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;

export const FORESTTRIP_CAMPGROUNDS: ProviderCampground[] = [
  {
    externalId: 'daegwallyeong',
    name: '국립대관령자연휴양림',
    region: '강원',
    category: '국립',
    addr: '강원 강릉시 성산면 대관령옛길 999',
    lat: 37.6866,
    lng: 128.7515,
    intro: '우리나라 1호 자연휴양림. 아름드리 금강소나무 숲과 시원한 계곡이 어우러진 곳.',
    imageUrl: IMG('1441974231531-c6227db76b6e'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 12 },
      { name: '산림문화휴양관', kind: '숙박', totalUnits: 20 },
      { name: '야영데크', kind: '야영', totalUnits: 15 },
    ],
  },
  {
    externalId: 'cheongtaesan',
    name: '국립청태산자연휴양림',
    region: '강원',
    category: '국립',
    addr: '강원 횡성군 둔내면 청태산로 610',
    lat: 37.5069,
    lng: 128.2661,
    intro: '해발 1,200m 청태산 자락. 잣나무·낙엽송 숲길과 무장애 데크로드로 사계절 인기.',
    imageUrl: IMG('1518495973542-4542c06a5843'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 10 },
      { name: '산림문화휴양관', kind: '숙박', totalUnits: 16 },
      { name: '야영데크', kind: '야영', totalUnits: 20 },
    ],
  },
  {
    externalId: 'yumyeongsan',
    name: '국립유명산자연휴양림',
    region: '경기',
    category: '국립',
    addr: '경기 가평군 설악면 유명산길 79-53',
    lat: 37.5622,
    lng: 127.4869,
    intro: '수도권에서 가장 가까운 국립휴양림. 유명계곡과 활공장 전망으로 가족 단위에 좋다.',
    imageUrl: IMG('1487730116645-74489c95b41b'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 14 },
      { name: '산림문화휴양관', kind: '숙박', totalUnits: 12 },
      { name: '야영데크', kind: '야영', totalUnits: 18 },
    ],
  },
  {
    externalId: 'bangtaesan',
    name: '국립방태산자연휴양림',
    region: '강원',
    category: '국립',
    addr: '강원 인제군 기린면 방태산길 377',
    lat: 37.9403,
    lng: 128.3547,
    intro: '원시림에 가까운 깊은 숲과 적가리골 계곡. 여름 물놀이와 가을 단풍 명소.',
    imageUrl: IMG('1476231682828-37e571bc172f'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 9 },
      { name: '야영데크', kind: '야영', totalUnits: 22 },
    ],
  },
  {
    externalId: 'deogyusan',
    name: '국립덕유산자연휴양림',
    region: '전북',
    category: '국립',
    addr: '전북 무주군 무풍면 구천동로 530-62',
    lat: 35.8497,
    lng: 127.7402,
    intro: '덕유산 국립공원 자락의 청정 숲. 겨울 설경과 여름 계곡을 모두 품은 사계절 휴양지.',
    imageUrl: IMG('1500534623283-312aade485b7'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 11 },
      { name: '산림문화휴양관', kind: '숙박', totalUnits: 18 },
      { name: '야영데크', kind: '야영', totalUnits: 16 },
    ],
  },
  {
    externalId: 'hurisan',
    name: '국립희리산해송자연휴양림',
    region: '충남',
    category: '국립',
    addr: '충남 서천군 종천면 희리산길 206',
    lat: 36.1083,
    lng: 126.6494,
    intro: '바다가 보이는 해송 숲. 서해안 일몰과 해무가 어우러지는 이색 휴양림.',
    imageUrl: IMG('1504280390367-361c6d9f38f4'),
    reserveUrl: FORESTTRIP_RESERVE_BASE,
    sourceUrl: FORESTTRIP_HOME,
    zones: [
      { name: '숲속의집', kind: '숙박', totalUnits: 8 },
      { name: '산림문화휴양관', kind: '숙박', totalUnits: 14 },
      { name: '야영데크', kind: '야영', totalUnits: 12 },
    ],
  },
];
