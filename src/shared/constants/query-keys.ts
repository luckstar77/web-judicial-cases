import type { CaseListParams, GeoPoint, WarningNameParams } from '@/shared/api/types';

export type EngagementKind = 'judgment' | 'case';

/** 所有 TanStack Query key 集中管理，方便 invalidate。 */
export const queryKeys = {
  stats: ['stats'] as const,
  me: ['users', 'me'] as const,
  judgments: {
    all: ['judgments'] as const,
    search: (keyword: string, page: number) => ['judgments', 'search', { keyword, page }] as const,
    detail: (id: string) => ['judgments', 'detail', id] as const,
    warningNames: (params: WarningNameParams) => ['judgments', 'warning-names', params] as const,
    cityStats: ['judgments', 'city-stats'] as const,
  },
  cases: {
    all: ['cases'] as const,
    feed: (filters: Omit<CaseListParams, 'page'>) => ['cases', 'feed', filters] as const,
    search: (keyword: string) => ['cases', 'search', keyword] as const,
    detail: (id: number) => ['cases', 'detail', id] as const,
  },
  geoHazards: {
    all: ['geo-hazards'] as const,
    liquefaction: (point: GeoPoint | null) => ['geo-hazards', 'liquefaction', point?.lat ?? null, point?.lng ?? null] as const,
    activeFaults: (point: GeoPoint | null, radiusKm: number) => ['geo-hazards', 'active-faults', point?.lat ?? null, point?.lng ?? null, radiusKm] as const,
    activeFaultTraces: ['geo-hazards', 'active-fault-traces'] as const,
    datasets: ['geo-hazards', 'datasets'] as const,
  },
  engagement: {
    all: ['engagement'] as const,
    likesAll: ['engagement', 'likes'] as const,
    likes: (kind: EngagementKind, id: string | number) => ['engagement', 'likes', kind, String(id)] as const,
    comments: (kind: EngagementKind, id: string | number) => ['engagement', 'comments', kind, String(id)] as const,
  },
} as const;
