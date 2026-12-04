import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import type { GeoPoint } from '@/shared/api/types';
import { SearchField } from '@/shared/components/SearchField';
import { GEOCODER_ATTRIBUTION, type GeocodeOutcome, type GeocodeResult, isGeocoderError } from '../geocoder';
import { useGeocode } from '../hooks';

interface LocationSearchProps {
  onSelect: (point: GeoPoint, label: string) => void;
}

const errorMessageOf = (error: unknown): string => {
  if (isGeocoderError(error) && error.kind === 'timeout') {
    return '地址搜尋逾時，請稍後再試，或直接在地圖上點選位置。';
  }
  return '地址搜尋暫時無法使用，請稍後再試，或直接在地圖上點選位置。';
};

function SearchMessage({ outcome, submittedQuery, chosenId }: { outcome: GeocodeOutcome; submittedQuery: string; chosenId: string | null }) {
  if (outcome.match === 'none') {
    return (
      <Alert severity="warning" role="status">
        找不到「{submittedQuery}」。可以試試地標名稱（例如：台北101、板橋車站）或「縣市＋區＋路名」，也可以直接在地圖上點選。
      </Alert>
    );
  }
  if (outcome.match === 'street') {
    return (
      <Alert severity="info" role="status">
        找不到門牌，已定位到所在路段，請在地圖上點選確切位置。
      </Alert>
    );
  }
  const chosen = outcome.results.find((item) => item.id === chosenId);
  if (!chosen) {
    return null;
  }
  return (
    <Typography variant="body2" color="text.secondary">
      已定位到：{chosen.label}
    </Typography>
  );
}

/** 地址／地標搜尋：只在送出時查詢，多筆結果讓使用者自己選。 */
export function LocationSearch({ onSelect }: LocationSearchProps) {
  const geocode = useGeocode();
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [chosenId, setChosenId] = useState<string | null>(null);

  const choose = (result: GeocodeResult) => {
    setChosenId(result.id);
    onSelect(result.point, result.label);
  };

  const handleSubmit = (query: string) => {
    // 查詢進行中不重複送出（Nominatim 每秒最多 1 個請求）
    if (geocode.isPending) {
      return;
    }
    setSubmittedQuery(query);
    setChosenId(null);
    geocode.mutate(query, {
      onSuccess: (outcome) => {
        if (outcome.results.length === 1) {
          choose(outcome.results[0]);
        }
      },
    });
  };

  const outcome = geocode.data;
  const showChoices = outcome !== undefined && outcome.results.length > 1;

  return (
    <Stack spacing={1.5}>
      <SearchField label="輸入地址或地標" placeholder="例如：台北101、高雄市前鎮區中山二路" buttonLabel="搜尋" onSubmit={handleSubmit} />
      <Typography variant="caption" color="text.secondary">
        地址搜尋由 {GEOCODER_ATTRIBUTION.providerName} 提供（
        <Link href={GEOCODER_ATTRIBUTION.copyrightUrl} target="_blank" rel="noopener noreferrer">
          {GEOCODER_ATTRIBUTION.copyright}
        </Link>
        ），輸入的文字會送到該服務查詢；門牌號碼可能查不到，查到路段後可再到地圖上點選。
      </Typography>
      <Box aria-live="polite">
        {geocode.isPending && (
          <Typography variant="body2" color="text.secondary">
            搜尋中…
          </Typography>
        )}
        {geocode.isError && (
          <Alert severity="error" role="status">
            {errorMessageOf(geocode.error)}
          </Alert>
        )}
        {outcome && <SearchMessage outcome={outcome} submittedQuery={submittedQuery} chosenId={chosenId} />}
      </Box>
      {showChoices && (
        <Box>
          <Typography variant="subtitle2" component="p">
            找到 {outcome.results.length} 個地點，請選擇：
          </Typography>
          {/* 用 Button 而非 MUI List：List 系列元件只有這裡用，會被拉進每頁都載入的 MUI chunk */}
          <Box
            component="ul"
            aria-label="搜尋結果"
            sx={{ m: 0, mt: 0.75, p: 0, listStyle: 'none', border: 1, borderColor: 'divider', borderRadius: '12px', overflow: 'hidden' }}
          >
            {outcome.results.map((result) => (
              <Box component="li" key={result.id} sx={{ '&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' } }}>
                <Button
                  fullWidth
                  color="inherit"
                  aria-pressed={result.id === chosenId}
                  startIcon={<PlaceOutlinedIcon fontSize="small" color={result.id === chosenId ? 'primary' : 'action'} />}
                  onClick={() => choose(result)}
                  sx={{
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    fontWeight: result.id === chosenId ? 700 : 400,
                    borderRadius: 0,
                    py: 1,
                    backgroundColor: result.id === chosenId ? 'action.selected' : undefined,
                  }}
                >
                  {result.label}
                </Button>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}
