import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import { Alert, Box, Paper, Skeleton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import type { GeoPoint } from '@/shared/api/types';
import { EmptyState } from '@/shared/components/EmptyState';
import { PageContainer } from '@/shared/components/PageContainer';
import { Seo } from '@/shared/components/Seo';
import { ActiveFaultResult } from './components/ActiveFaultResult';
import { CurrentLocationButton } from './components/CurrentLocationButton';
import { DatasetSources } from './components/DatasetSources';
import { LiquefactionResult } from './components/LiquefactionResult';
import { LocationSearch } from './components/LocationSearch';
import { MapErrorBoundary } from './components/MapErrorBoundary';
import { GEO_HAZARD_DISCLAIMER, MAP_HEIGHT_PX } from './constants';
import { formatPoint } from './coordinates';
import { getLiquefactionTileUrl } from './datasets';
import { useGeoHazardDatasets, useSelectedPoint } from './hooks';

// leaflet 與其 CSS 只在這個頁面需要，不進首頁 bundle
const GeoHazardMap = lazy(async () => ({ default: (await import('./components/GeoHazardMap')).GeoHazardMap }));

const PICK_TITLE_ID = 'geo-hazard-pick-title';
const RESULT_TITLE_ID = 'geo-hazard-result-title';
const MAP_SELECTED_LABEL = '地圖上選擇的位置';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** 捲到結果區時避開固定在頂端的導覽列 */
const RESULTS_SCROLL_MARGIN_TOP = '80px';

const prefersReducedMotion = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;

const pointKey = (point: GeoPoint) => formatPoint(point);

function SelectedPlace({ point, label }: { point: GeoPoint; label?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: '16px' }} aria-live="polite">
      <Typography variant="caption" color="text.secondary" component="p">
        查詢地點
      </Typography>
      {label && (
        <Typography variant="subtitle2" component="p" sx={{ overflowWrap: 'anywhere' }}>
          {label}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatPoint(point)}
      </Typography>
    </Paper>
  );
}

function Disclaimer() {
  return (
    <Stack direction="row" spacing={1} sx={{ p: 2, borderRadius: '12px', backgroundColor: 'background.paper', border: 1, borderColor: 'divider' }}>
      <InfoOutlinedIcon fontSize="small" color="action" aria-hidden sx={{ mt: 0.25 }} />
      <Typography variant="body2" color="text.secondary">
        {GEO_HAZARD_DISCLAIMER}
      </Typography>
    </Stack>
  );
}

export function GeoHazardsPage() {
  const { parsed, point, selectPoint } = useSelectedPoint();
  const datasets = useGeoHazardDatasets();
  const [labels, setLabels] = useState<Record<string, string>>({});
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleSelect = useCallback(
    (selected: GeoPoint, label: string = MAP_SELECTED_LABEL) => {
      setLabels((current) => ({ ...current, [pointKey(selected)]: label }));
      selectPoint(selected);
    },
    [selectPoint],
  );

  const handleMapSelect = useCallback((selected: GeoPoint) => handleSelect(selected), [handleSelect]);

  /**
   * 手機上結果區排在地圖下方：用搜尋或定位選點後捲到結果區，使用者才看得到查詢有了結果。
   * 結果區已經在畫面上（桌機並排）時不捲；在地圖上點選時也不捲，方便繼續在地圖上微調位置。
   */
  const handleSearchSelect = useCallback(
    (selected: GeoPoint, label: string) => {
      handleSelect(selected, label);
      const results = resultsRef.current;
      if (!results || typeof results.scrollIntoView !== 'function' || results.getBoundingClientRect().top < window.innerHeight) {
        return;
      }
      results.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    },
    [handleSelect],
  );

  const renderResults = () => {
    if (parsed.status === 'invalid') {
      return (
        <Alert severity="warning" role="status">
          連結中的座標格式不正確，請重新搜尋地址或在地圖上點選。
        </Alert>
      );
    }
    if (parsed.status === 'out-of-range') {
      return (
        <Alert severity="warning" role="status">
          這個座標（{formatPoint(parsed.point)}）超出查詢範圍。目前只能查詢臺灣本島與離島（北緯 20～27 度、東經 116～124 度）。
        </Alert>
      );
    }
    if (!point) {
      return (
        <EmptyState
          compact
          icon={<TravelExploreIcon />}
          title="先選一個地點"
          description="搜尋地址或地標、使用目前位置，或直接在地圖上點一下，就會顯示這個地點的土壤液化潛勢與鄰近的活動斷層。"
        />
      );
    }
    return (
      <>
        <SelectedPlace point={point} label={labels[pointKey(point)]} />
        <LiquefactionResult point={point} />
        <ActiveFaultResult point={point} />
      </>
    );
  };

  return (
    <PageContainer title="地質風險查詢" subtitle="租屋、看房前，順手查一下這個地點的土壤液化潛勢與鄰近活動斷層">
      <Seo
        title="地質風險查詢"
        description="輸入地址或在地圖上點選，查詢該地點的土壤液化潛勢與鄰近活動斷層，資料來自經濟部地質調查及礦業管理中心公開圖資，租屋、看房前先看一眼。"
      />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper component="section" aria-labelledby={PICK_TITLE_ID} variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: '16px' }}>
            <Stack spacing={2}>
              <Typography id={PICK_TITLE_ID} variant="h5" component="h2">
                選擇地點
              </Typography>
              <LocationSearch onSelect={handleSearchSelect} />
              <CurrentLocationButton onSelect={handleSearchSelect} />
              <MapErrorBoundary>
                <Suspense fallback={<Skeleton variant="rounded" sx={{ height: MAP_HEIGHT_PX }} aria-label="地圖載入中" />}>
                  <GeoHazardMap point={point} onSelect={handleMapSelect} liquefactionTileUrl={getLiquefactionTileUrl(datasets.data)} />
                </Suspense>
              </MapErrorBoundary>
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack ref={resultsRef} component="section" aria-labelledby={RESULT_TITLE_ID} spacing={2} sx={{ scrollMarginTop: RESULTS_SCROLL_MARGIN_TOP }}>
            <Typography id={RESULT_TITLE_ID} variant="h5" component="h2">
              查詢結果
            </Typography>
            {renderResults()}
            <Disclaimer />
          </Stack>
        </Grid>
        <Grid size={12}>
          <Box>
            <DatasetSources />
          </Box>
        </Grid>
      </Grid>
    </PageContainer>
  );
}
