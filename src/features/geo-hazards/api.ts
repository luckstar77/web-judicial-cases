import { apiGet } from '@/shared/api/client';
import type { ActiveFaultsResult, ActiveFaultTraceList, GeoHazardDataset, GeoPoint, ListResult, LiquefactionResult } from '@/shared/api/types';
import { API_PATHS } from '@/shared/constants/api';

export const geoHazardsApi = {
  getLiquefaction: (point: GeoPoint, signal?: AbortSignal) => apiGet<LiquefactionResult>(API_PATHS.geoLiquefaction, { lat: point.lat, lng: point.lng }, signal),
  getActiveFaults: (point: GeoPoint, radiusKm: number, signal?: AbortSignal) =>
    apiGet<ActiveFaultsResult>(API_PATHS.geoActiveFaults, { lat: point.lat, lng: point.lng, radiusKm }, signal),
  getActiveFaultTraces: (signal?: AbortSignal) => apiGet<ActiveFaultTraceList>(API_PATHS.geoActiveFaultTraces, undefined, signal),
  getDatasets: (signal?: AbortSignal) => apiGet<ListResult<GeoHazardDataset>>(API_PATHS.geoDatasets, undefined, signal),
};
