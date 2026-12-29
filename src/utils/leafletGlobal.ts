import * as L from 'leaflet';

// leaflet.markercluster UMD 플러그인은 전역 `L` 을 참조하므로, 플러그인 import 전에 설정한다.
(window as unknown as { L: typeof L }).L = L;

export default L;
