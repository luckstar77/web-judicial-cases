import { skipToken, useMutation, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { GeoPoint } from '@/shared/api/types';
import { queryKeys } from '@/shared/constants/query-keys';
import { geoHazardsApi } from './api';
import { GEO_HAZARD_STALE_TIME_MS, NEARBY_FAULT_RADIUS_KM } from './constants';
import { parseRawPoint, toRawPoint } from './coordinates';
import { geocoder } from './geocoder';
import { readPointState, toPointState } from './point-link';

export const useLiquefaction = (point: GeoPoint | null) =>
  useQuery({
    queryKey: queryKeys.geoHazards.liquefaction(point),
    queryFn: point ? ({ signal }) => geoHazardsApi.getLiquefaction(point, signal) : skipToken,
    staleTime: GEO_HAZARD_STALE_TIME_MS.lookup,
  });

export const useActiveFaults = (point: GeoPoint | null) =>
  useQuery({
    queryKey: queryKeys.geoHazards.activeFaults(point, NEARBY_FAULT_RADIUS_KM),
    queryFn: point ? ({ signal }) => geoHazardsApi.getActiveFaults(point, NEARBY_FAULT_RADIUS_KM, signal) : skipToken,
    staleTime: GEO_HAZARD_STALE_TIME_MS.lookup,
  });

export const useGeoHazardDatasets = () =>
  useQuery({
    queryKey: queryKeys.geoHazards.datasets,
    queryFn: ({ signal }) => geoHazardsApi.getDatasets(signal),
    select: (data) => data.list,
    staleTime: GEO_HAZARD_STALE_TIME_MS.datasets,
  });

/** 全臺斷層跡（100～200KB）：只在地圖要畫斷層時才載入。 */
export const useActiveFaultTraces = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.geoHazards.activeFaultTraces,
    queryFn: ({ signal }) => geoHazardsApi.getActiveFaultTraces(signal),
    enabled,
    staleTime: GEO_HAZARD_STALE_TIME_MS.faultTraces,
  });

/** 送出搜尋才查詢（不做逐字 autocomplete，Nominatim 使用政策禁止）。 */
export const useGeocode = () => useMutation({ mutationFn: (query: string) => geocoder.search(query) });

/**
 * 選定的位置只放在、也只讀瀏覽紀錄的 state：重新整理、上一頁都還在，但不會出現在網址列（見 README「查詢的座標不進網址」）。
 * 站內要帶著位置過來，請用 `navigate(ROUTES.geoHazards, { state: toPointState(...) })`；寫在網址上的座標這裡不認。
 */
export const useSelectedPoint = () => {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const parsed = useMemo(() => parseRawPoint(readPointState(state)), [state]);
  const hasPoint = parsed.status === 'valid';
  // 用 ref 而不是閉包裡的值：連點兩下時，第二下發生在重新渲染之前，仍要知道已經選過點
  const hasPointRef = useRef(hasPoint);

  useEffect(() => {
    hasPointRef.current = hasPoint;
  }, [hasPoint]);

  const selectPoint = useCallback(
    (point: GeoPoint) => {
      // 第一次選點新增一筆瀏覽紀錄；之後在地圖上改點只取代，避免上一頁要按很多次。
      // preventScrollReset：不要讓全站的 ScrollRestoration 把頁面捲回頂端（手機上點地圖時地圖會跳出畫面）
      navigate({ pathname, search, hash }, { replace: hasPointRef.current, preventScrollReset: true, state: toPointState(toRawPoint(point)) });
      hasPointRef.current = true;
    },
    [pathname, search, hash, navigate],
  );

  return { parsed, point: parsed.status === 'valid' ? parsed.point : null, selectPoint };
};
