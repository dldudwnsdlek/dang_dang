/*
 * 댕댕트립 새 디자인 시안 · 지도 그림
 * 실제 화면의 카카오맵 자리에 들어가는 단순한 SVG 지도다.
 * 위경도를 그대로 투영하므로 마커 위치와 구간 직선거리는 실제 좌표 기준이다.
 */
window.DDMap = (() => {
  const { GEO } = window.DD;
  const KM_LAT = 110.95;
  const kmLng = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);
  const r1 = (v) => Math.round(v * 10) / 10;
  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /** 두 지점의 직선거리(m). 하버사인 공식 */
  function dist(a, b) {
    const R = 6371000;
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /** 점들을 모두 담는 범위. aspect는 가로/세로 비율이다. */
  function fit(points, { aspect = 1.25, pad = 0.25, minKm = 1.2 } = {}) {
    const lats = points.map((p) => p[0]);
    const lngs = points.map((p) => p[1]);
    const n = Math.max(...lats);
    const s = Math.min(...lats);
    const e = Math.max(...lngs);
    const w = Math.min(...lngs);
    const mid = (n + s) / 2;
    let hKm = Math.max((n - s) * KM_LAT, minKm) * (1 + pad * 2);
    let wKm = Math.max((e - w) * kmLng(mid), minKm) * (1 + pad * 2);
    if (wKm / hKm < aspect) wKm = hKm * aspect;
    else hKm = wKm / aspect;
    const dLat = hKm / KM_LAT / 2;
    const dLng = wKm / kmLng(mid) / 2;
    const cLng = (e + w) / 2;
    return { n: mid + dLat, s: mid - dLat, w: cLng - dLng, e: cLng + dLng };
  }

  function frame(b, W) {
    const mid = (b.n + b.s) / 2;
    const wKm = (b.e - b.w) * kmLng(mid);
    const hKm = (b.n - b.s) * KM_LAT;
    const H = Math.round((W * hKm) / wKm);
    const px = (lat, lng) => [r1(((lng - b.w) / (b.e - b.w)) * W), r1(((b.n - lat) / (b.n - b.s)) * H)];
    return { b, W, H, px, kmPerPx: wKm / W };
  }

  // Catmull-Rom 곡선을 베지어로 바꿔 공원·하천 윤곽을 부드럽게 그린다.
  function smooth(pts, closed) {
    if (pts.length < 3) return 'M' + pts.map((p) => p.join(',')).join('L');
    const n = pts.length;
    const at = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    let d = `M${pts[0][0]},${pts[0][1]}`;
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = at(i - 1);
      const p1 = at(i);
      const p2 = at(i + 1);
      const p3 = at(i + 2);
      const c1 = [r1(p1[0] + (p2[0] - p0[0]) / 6), r1(p1[1] + (p2[1] - p0[1]) / 6)];
      const c2 = [r1(p2[0] - (p3[0] - p1[0]) / 6), r1(p2[1] - (p3[1] - p1[1]) / 6)];
      d += `C${c1} ${c2} ${p2[0]},${p2[1]}`;
    }
    return d + (closed ? 'Z' : '');
  }

  function baseLayer(f) {
    const xy = (pts) => pts.map(([la, ln]) => f.px(la, ln));
    const near = (g) => {
      // 화면에서 아주 먼 도형은 그리지 않는다.
      const [x, y] = f.px(g.pts[0][0], g.pts[0][1]);
      return Math.abs(x) < f.W * 6 && Math.abs(y) < f.H * 6;
    };
    const parks = GEO.parks.filter(near);
    const waters = GEO.waters.filter(near);
    const rivers = GEO.rivers.filter(near);
    const roads = GEO.roads.filter(near).sort((a, b) => Number(!!a.major) - Number(!!b.major));
    const line = (g, stroke, width) =>
      `<path d="${smooth(xy(g.pts), false)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const label = (g, cls) => {
      if (!g.name || !g.label) return '';
      const [x, y] = f.px(g.label[0], g.label[1]);
      return `<text class="map-label ${cls}" x="${x}" y="${y}" text-anchor="middle">${esc(g.name)}</text>`;
    };
    return `<g aria-hidden="true">
      ${waters.map((g) => `<path d="${smooth(xy(g.pts), true)}" fill="#c6d9ef"/>`).join('')}
      ${parks.map((g) => `<path d="${smooth(xy(g.pts), true)}" fill="#d9e7cf"/>`).join('')}
      ${rivers.map((g) => line(g, '#c6d9ef', g.w)).join('')}
      ${roads.map((g) => line(g, '#d6dad3', g.major ? 8.5 : 6)).join('')}
      ${roads.map((g) => line(g, '#ffffff', g.major ? 6 : 3.8)).join('')}
      ${waters.map((g) => label(g, 'map-label--water')).join('')}
      ${rivers.map((g) => label(g, 'map-label--water')).join('')}
      ${parks.map((g) => label(g, 'map-label--park')).join('')}
      ${roads.map((g) => label(g, '')).join('')}
    </g>`;
  }

  function scaleBar(f) {
    const nice = [50, 100, 200, 250, 500, 1000, 2000];
    let m = nice[0];
    for (const v of nice) if (v / 1000 / f.kmPerPx <= 92) m = v;
    const w = r1(m / 1000 / f.kmPerPx);
    return `<g aria-hidden="true" transform="translate(${r1(f.W - 16 - w)},${f.H - 14})">
      <path d="M0,-5V0H${w}V-5" fill="none" stroke="#59605c" stroke-width="1.5"/>
      <text class="map-label" x="${r1(w / 2)}" y="-9" text-anchor="middle">${m >= 1000 ? m / 1000 + 'km' : m + 'm'}</text>
    </g>`;
  }

  const km = (m) => (m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`);

  // 강아지 귀가 달린 순서 핀
  const earPin = (n) =>
    `<circle class="mk__ring" r="21"/>` +
    `<path class="mk__ear" d="M-9 -10C-15.5 -13.5 -20.5 -8 -19 -1.5C-18 3 -14.5 4.5 -11.5 2Z"/>` +
    `<path class="mk__ear" d="M9 -10C15.5 -13.5 20.5 -8 19 -1.5C18 3 14.5 4.5 11.5 2Z"/>` +
    `<circle class="mk__head" r="13.5"/><text class="mk__num" y="0.5">${n}</text>`;
  const dot = (n, r = 10.5) =>
    `<circle class="mk__ring" r="${r + 4.5}"/><circle class="mk__dot" r="${r}"/>` +
    (n != null ? `<text class="mk__num" y="0.5" style="font-size:11px">${n}</text>` : '');
  const at = (x, y) => `style="transform:translate(${x}px,${y}px)"`;

  const segPath = (a, b) => `M${a[0]},${a[1]}L${b[0]},${b[1]}`;
  const legLabel = (a, b, m) => {
    const text = km(m);
    const w = text.length * 6.6 + 14;
    const x = r1((a[0] + b[0]) / 2);
    const y = r1((a[1] + b[1]) / 2);
    return `<g class="leg-label" transform="translate(${x},${y})"><rect x="${r1(-w / 2)}" y="-10" width="${r1(w)}" height="20" rx="10"/><text y="0.5">${text}</text></g>`;
  };

  /** 코스 지도. points: [{order, lat, lng, name}] */
  function course({ points, bounds, W = 560, label }) {
    const b = bounds || fit(points.map((p) => [p.lat, p.lng]), { aspect: 1.24, pad: 0.3, minKm: 1.3 });
    const f = frame(b, W);
    const xy = points.map((p) => f.px(p.lat, p.lng));
    const segs = points
      .slice(1)
      .map(
        (p, i) =>
          `<g data-seg="${p.order}"><path class="route-case" d="${segPath(xy[i], xy[i + 1])}"/><path class="route-line" d="${segPath(xy[i], xy[i + 1])}"/></g>`,
      )
      .join('');
    const legs = points
      .slice(1)
      .map((p, i) => `<g data-leg="${p.order}">${legLabel(xy[i], xy[i + 1], dist(points[i], p))}</g>`)
      .join('');
    const markers = points
      .map((p, i) => `<g class="mk" data-mk="${p.order}" ${at(...xy[i])}><title>${p.order}번 ${esc(p.name)}</title>${earPin(p.order)}</g>`)
      .join('');
    return `<svg viewBox="0 0 ${f.W} ${f.H}" data-bounds="${[b.n, b.s, b.w, b.e].join(',')}" role="img" aria-label="${esc(label)}">
      ${baseLayer(f)}
      <g data-layer="route">${segs}</g>
      <g data-layer="legs">${legs}</g>
      <g data-layer="markers">${markers}</g>
      ${scaleBar(f)}
    </svg>`;
  }

  /** 한 순서의 마커와 앞뒤 연결선만 새 위치로 옮긴다. */
  function moveStop(svg, points, order) {
    const [n, s, w, e] = svg.dataset.bounds.split(',').map(Number);
    const vb = svg.viewBox.baseVal;
    const f = frame({ n, s, w, e }, vb.width);
    const idx = points.findIndex((p) => p.order === order);
    const xy = points.map((p) => f.px(p.lat, p.lng));
    const mk = svg.querySelector(`[data-mk="${order}"]`);
    if (mk) {
      mk.style.transform = `translate(${xy[idx][0]}px,${xy[idx][1]}px)`;
      mk.querySelector('title').textContent = `${order}번 ${points[idx].name}`;
    }
    for (const i of [idx, idx + 1]) {
      if (i < 1 || i >= points.length) continue;
      const seg = svg.querySelector(`[data-seg="${points[i].order}"]`);
      seg?.querySelectorAll('path').forEach((p) => p.setAttribute('d', segPath(xy[i - 1], xy[i])));
      const leg = svg.querySelector(`[data-leg="${points[i].order}"]`);
      if (leg) {
        leg.innerHTML = legLabel(xy[i - 1], xy[i], dist(points[i - 1], points[i]));
        leg.classList.remove('is-updated');
        void leg.getBoundingClientRect();
        leg.classList.add('is-updated');
      }
    }
  }

  /** 장소 찾기 지도. 판정 색 점과 목록 번호를 함께 쓴다. */
  function search({ places, selected, W = 420 }) {
    const pts = places.length ? places.map((p) => [p.lat, p.lng]) : [[37.5759, 126.9768]];
    const f = frame(fit(pts, { aspect: 0.74, pad: 0.1, minKm: 1.5 }), W);
    const order = places.map((p, i) => ({ p, i })).sort((a, b) => Number(a.p.id === selected) - Number(b.p.id === selected));
    const markers = order
      .map(({ p, i }) => {
        const [x, y] = f.px(p.lat, p.lng);
        return `<g class="mk mk--${p.status}${p.id === selected ? ' is-selected' : ''}" data-mk="${p.id}" ${at(x, y)}><title>${i + 1}. ${esc(p.name)}</title>${dot(i + 1)}</g>`;
      })
      .join('');
    return `<svg viewBox="0 0 ${f.W} ${f.H}" preserveAspectRatio="xMidYMid meet" style="overflow:visible" role="img" aria-label="검색 결과 ${places.length}곳의 위치. 목록에서 같은 번호를 고를 수 있어요.">
      ${baseLayer(f)}
      <g data-layer="markers">${markers}</g>
    </svg>`;
  }

  /** 장소 상세 지도. 이 장소와 1km 안 다른 종류 장소 */
  function place({ place, nearby = [], W = 560 }) {
    const pts = [place, ...nearby].map((p) => [p.lat, p.lng]);
    const f = frame(fit(pts, { aspect: 1.3, pad: 0.32, minKm: 1.1 }), W);
    const [x, y] = f.px(place.lat, place.lng);
    const others = nearby
      .map((p, i) => {
        const [nx, ny] = f.px(p.lat, p.lng);
        return `<g class="mk mk--${p.status}" ${at(nx, ny)}><title>${i + 1}. ${esc(p.name)}</title>${dot(i + 1, 9.5)}</g>`;
      })
      .join('');
    return `<svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="${esc(place.name)} 위치와 1km 안 다른 종류 장소 ${nearby.length}곳">
      ${baseLayer(f)}
      ${others}
      <g class="mk mk--place" ${at(x, y)}><circle class="mk__dot" r="11"/><circle r="4" fill="#fff"/></g>
      <text class="map-label" x="${x}" y="${r1(y + 27)}" text-anchor="middle" style="fill:#151917;font-size:12.5px;font-weight:720">${esc(place.name)}</text>
      ${scaleBar(f)}
    </svg>`;
  }

  return { dist, fit, frame, course, moveStop, search, place, km };
})();
