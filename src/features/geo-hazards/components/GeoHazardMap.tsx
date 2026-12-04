import 'leaflet/dist/leaflet.css';
import { Box, Stack, Typography } from '@mui/material';
import { circleMarker, layerGroup, map as createMap, type Map as LeafletMap, polyline, tileLayer } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { isApiErrorCode } from '@/shared/api/api-error';
import type { GeoPoint } from '@/shared/api/types';
import { API_CODES } from '@/shared/constants/api';
import { FAULT_CATEGORY_COLORS, INFERRED_FAULT_DASH, MAP_CONFIG, MAP_HEIGHT_PX } from '../constants';
import { isWithinBounds, roundPoint, toLatLngs } from '../coordinates';
import { createTextElement } from '../dom';
import { useActiveFaultTraces } from '../hooks';
import { MapLegend } from './MapLegend';

/** 圖磚載入失敗時顯示透明圖，不出現破圖示（靜默處理）。 */
const TRANSPARENT_TILE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const SELECTED_PANE = 'selected-point';
const SELECTED_PANE_Z_INDEX = '650';
const LEAFLET_PREFIX = '<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>';
const COARSE_POINTER_QUERY = '(pointer: coarse)';
const LIQUEFACTION_Z_INDEX = 2;

interface GeoHazardMapProps {
  point: GeoPoint | null;
  onSelect: (point: GeoPoint) => void;
  /** 官方液化潛勢圖磚樣板；沒有就不顯示液化圖層 */
  liquefactionTileUrl?: string;
}

const isCoarsePointer = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia(COARSE_POINTER_QUERY).matches;

const faultStatusOf = (traces: ReturnType<typeof useActiveFaultTraces>): string | undefined => {
  if (traces.isPending && traces.fetchStatus !== 'idle') {
    return '活動斷層資料載入中…';
  }
  if (isApiErrorCode(traces.error, API_CODES.notFound)) {
    return '活動斷層圖資尚未完成同步，暫時無法在地圖上顯示。';
  }
  if (traces.isError) {
    return '活動斷層暫時無法在地圖上顯示，查詢結果不受影響。';
  }
  return undefined;
};

/**
 * 地質風險地圖（直接使用 Leaflet；此檔與 leaflet CSS 只在地質風險頁 lazy 載入）。
 * 觸控裝置關閉單指拖曳：單指維持頁面捲動、雙指移動縮放地圖、點一下選位置，避免手機上被地圖「卡住」。
 */
export function GeoHazardMap({ point, onSelect, liquefactionTileUrl }: GeoHazardMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);
  const initialPointRef = useRef(point);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [showLiquefaction, setShowLiquefaction] = useState(true);
  const [showFaults, setShowFaults] = useState(true);
  const [isTouch] = useState(isCoarsePointer);
  const traces = useActiveFaultTraces(showFaults);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    const instance = createMap(container, {
      preferCanvas: true,
      minZoom: MAP_CONFIG.minZoom,
      maxZoom: MAP_CONFIG.maxZoom,
      maxBounds: MAP_CONFIG.maxBounds,
      maxBoundsViscosity: 1,
      dragging: !isTouch,
      touchZoom: true,
      // 滾輪縮放要先點一下地圖才啟用，避免捲動頁面時被地圖攔截
      scrollWheelZoom: false,
    });
    instance.attributionControl.setPrefix(LEAFLET_PREFIX);
    const selectedPane = instance.createPane(SELECTED_PANE);
    selectedPane.style.zIndex = SELECTED_PANE_Z_INDEX;
    // 這一層的畫布蓋住整張地圖：不讓它接收滑鼠事件，底下的斷層線才收得到（滑過顯示斷層名稱）
    selectedPane.style.pointerEvents = 'none';
    tileLayer(MAP_CONFIG.basemapUrl, {
      maxZoom: MAP_CONFIG.maxZoom,
      maxNativeZoom: MAP_CONFIG.basemapMaxZoom,
      attribution: MAP_CONFIG.basemapAttribution,
      errorTileUrl: TRANSPARENT_TILE,
    }).addTo(instance);

    const initialPoint = initialPointRef.current;
    if (initialPoint) {
      instance.setView([initialPoint.lat, initialPoint.lng], MAP_CONFIG.selectedZoom);
    } else {
      instance.fitBounds(MAP_CONFIG.defaultBounds);
    }

    instance.on('focus', () => instance.scrollWheelZoom.enable());
    instance.on('blur', () => instance.scrollWheelZoom.disable());
    instance.on('click', (event) => {
      const selected = roundPoint({ lat: event.latlng.lat, lng: event.latlng.lng });
      if (isWithinBounds(selected)) {
        onSelectRef.current(selected);
      }
    });

    setMap(instance);
    return () => {
      instance.remove();
      setMap(null);
    };
  }, [isTouch]);

  useEffect(() => {
    if (!map || !showLiquefaction || !liquefactionTileUrl) {
      return undefined;
    }
    const layer = tileLayer(liquefactionTileUrl, {
      maxZoom: MAP_CONFIG.maxZoom,
      maxNativeZoom: MAP_CONFIG.liquefactionMaxNativeZoom,
      bounds: MAP_CONFIG.liquefactionBounds,
      opacity: MAP_CONFIG.liquefactionOpacity,
      attribution: MAP_CONFIG.liquefactionAttribution,
      errorTileUrl: TRANSPARENT_TILE,
      zIndex: LIQUEFACTION_Z_INDEX,
    }).addTo(map);
    return () => {
      layer.remove();
    };
  }, [map, showLiquefaction, liquefactionTileUrl]);

  const traceList = traces.data?.list;
  useEffect(() => {
    if (!map || !showFaults || !traceList) {
      return undefined;
    }
    const group = layerGroup(
      traceList.flatMap((fault) =>
        fault.lines.map((line) =>
          polyline(toLatLngs(line), {
            color: FAULT_CATEGORY_COLORS[fault.category],
            weight: MAP_CONFIG.faultLineWeight,
            dashArray: fault.certainty === 'inferred' ? INFERRED_FAULT_DASH : undefined,
          }).bindTooltip(createTextElement(`${fault.name}（${fault.categoryLabel}・${fault.certaintyLabel}）`), { sticky: true }),
        ),
      ),
    ).addTo(map);
    return () => {
      group.remove();
    };
  }, [map, showFaults, traceList]);

  useEffect(() => {
    if (!map || !point) {
      return undefined;
    }
    const marker = circleMarker([point.lat, point.lng], {
      pane: SELECTED_PANE,
      radius: MAP_CONFIG.selectedRadius,
      color: MAP_CONFIG.selectedColor,
      weight: MAP_CONFIG.selectedWeight,
      fillColor: MAP_CONFIG.selectedFill,
      fillOpacity: 1,
      interactive: false,
    }).addTo(map);
    map.setView([point.lat, point.lng], Math.max(map.getZoom(), MAP_CONFIG.selectedZoom));
    return () => {
      marker.remove();
    };
  }, [map, point]);

  return (
    <Stack spacing={1}>
      <Box
        ref={containerRef}
        role="application"
        aria-label="地圖：用滑鼠或觸控點一下即可選擇位置；使用鍵盤時請改用上方的地址搜尋或目前位置"
        aria-describedby="geo-hazard-map-hint"
        data-testid="geo-hazard-map"
        sx={{ height: MAP_HEIGHT_PX, width: '100%', borderRadius: '12px', overflow: 'hidden', border: 1, borderColor: 'divider', zIndex: 0 }}
      />
      <Typography id="geo-hazard-map-hint" variant="caption" color="text.secondary">
        {isTouch ? '單指點一下地圖即可選擇位置；用兩指移動或縮放地圖。' : '點一下地圖即可選擇位置；點過地圖後可用滾輪縮放。'}
      </Typography>
      <MapLegend
        hasLiquefactionLayer={Boolean(liquefactionTileUrl)}
        showLiquefaction={showLiquefaction}
        onShowLiquefactionChange={setShowLiquefaction}
        showFaults={showFaults}
        onShowFaultsChange={setShowFaults}
        faultStatus={faultStatusOf(traces)}
      />
    </Stack>
  );
}
