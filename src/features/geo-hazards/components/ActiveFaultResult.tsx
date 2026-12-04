import LandslideIcon from '@mui/icons-material/Landslide';
import { Alert, AlertTitle, Box, Divider, Stack, Typography } from '@mui/material';
import type { ActiveFaultDistance, ActiveFaultsResult, GeoPoint } from '@/shared/api/types';
import { FAULT_CATEGORY_COLORS, FAULT_CATEGORY_HINTS } from '../constants';
import { formatDistance } from '../format';
import { useActiveFaults } from '../hooks';
import { ResultCard } from './ResultCard';

const UNAVAILABLE_MESSAGE = '活動斷層圖資正在準備中（系統還在向官方下載第一份圖資），請稍後再查詢。土壤液化潛勢的結果不受影響。';

function FaultZoneWarning({ halfWidthMeters }: { halfWidthMeters: number }) {
  return (
    <Alert severity="warning">
      <AlertTitle>這個地點距離活動斷層跡 {halfWidthMeters} 公尺內</AlertTitle>
      這是依斷層跡位置估算「距斷層跡 {halfWidthMeters}{' '}
      公尺內」的結果，非政府公告的地質敏感區。若正在考慮這個物件，建議查詢主管機關公告的活動斷層地質敏感區範圍，並留意建物結構與耐震能力。
    </Alert>
  );
}

function NearestFault({ fault }: { fault: ActiveFaultDistance }) {
  return (
    <Box>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        最近的活動斷層
      </Typography>
      <Typography variant="h4" component="h3" sx={{ fontSize: '1.125rem' }}>
        {fault.name}
      </Typography>
      <Box component="dl" sx={{ m: 0, mt: 0.5, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.25, typography: 'body2' }}>
        <Box component="dt" sx={{ color: 'text.secondary' }}>
          類別
        </Box>
        <Box component="dd" sx={{ m: 0 }}>
          {fault.categoryLabel}（{FAULT_CATEGORY_HINTS[fault.category]}）
        </Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>
          斷層跡
        </Box>
        <Box component="dd" sx={{ m: 0 }}>
          {fault.certaintyLabel}
        </Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>
          距離
        </Box>
        <Box component="dd" sx={{ m: 0, fontWeight: 700 }}>
          約 {formatDistance(fault.distanceMeters)}
        </Box>
      </Box>
    </Box>
  );
}

function NearbyFaults({ result }: { result: ActiveFaultsResult }) {
  const title = `${result.radiusKm} 公里內的活動斷層`;
  if (result.nearbyFaults.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {result.radiusKm} 公里內沒有活動斷層。
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>
        {title}（{result.nearbyFaults.length} 條）
      </Typography>
      <Box component="ul" aria-label={title} sx={{ m: 0, pl: 0, listStyle: 'none' }}>
        {result.nearbyFaults.map((fault) => (
          <Box component="li" key={fault.name} sx={{ display: 'flex', alignItems: 'baseline', gap: 1, py: 0.5, typography: 'body2' }}>
            <Box
              component="span"
              aria-hidden
              sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: '50%', backgroundColor: FAULT_CATEGORY_COLORS[fault.category] }}
            />
            <span>
              <strong>{fault.name}</strong>・{fault.categoryLabel}・{fault.certaintyLabel}・約 {formatDistance(fault.distanceMeters)}
            </span>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export function ActiveFaultResult({ point }: { point: GeoPoint }) {
  const query = useActiveFaults(point);

  return (
    <ResultCard title="活動斷層" icon={<LandslideIcon aria-hidden />} query={query} unavailableMessage={UNAVAILABLE_MESSAGE}>
      {(result) => (
        <Stack spacing={1.5}>
          {result.isWithinFaultZone && <FaultZoneWarning halfWidthMeters={result.faultZoneHalfWidthMeters} />}
          {result.nearest ? (
            <NearestFault fault={result.nearest} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              查無活動斷層資料。
            </Typography>
          )}
          <Divider />
          <NearbyFaults result={result} />
        </Stack>
      )}
    </ResultCard>
  );
}
