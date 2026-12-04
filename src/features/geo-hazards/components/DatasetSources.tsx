import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import SourceOutlinedIcon from '@mui/icons-material/SourceOutlined';
import { Box, Link, Paper, Skeleton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import type { ReactNode } from 'react';
import type { GeoHazardDataset } from '@/shared/api/types';
import { isExternalHttpUrl } from '../datasets';
import { formatCheckInterval, formatDateTime } from '../format';
import { useGeoHazardDatasets } from '../hooks';

const TITLE_ID = 'geo-hazard-sources-title';
const NOT_YET = '尚未完成';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <Box component="dt" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
        {label}
      </Box>
      <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Box>
    </>
  );
}

function DatasetCard({ dataset }: { dataset: GeoHazardDataset }) {
  return (
    <Box sx={{ p: 2, borderRadius: '12px', backgroundColor: 'background.default', height: '100%' }}>
      <Typography variant="subtitle1" component="h3" sx={{ mb: 1 }}>
        {dataset.name}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.5, typography: 'body2' }}>
        <Field label="提供單位">{dataset.provider}</Field>
        <Field label="授權">{dataset.license}</Field>
        <Field label="版本">{dataset.version ?? '—'}</Field>
        <Field label="最近確認">{dataset.checkedAt ? formatDateTime(dataset.checkedAt) : NOT_YET}</Field>
        <Field label="圖資更新">{dataset.dataChangedAt ? formatDateTime(dataset.dataChangedAt) : NOT_YET}</Field>
        <Field label="自動更新">{`${formatCheckInterval(dataset.checkIntervalDays)}自動向官方確認，有變動才更新`}</Field>
      </Box>
      {!dataset.isAvailable && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          這份圖資尚未完成首次同步，暫時無法查詢。
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        使用限制：{dataset.notice}
      </Typography>
      {isExternalHttpUrl(dataset.referenceUrl) && (
        <Link
          href={dataset.referenceUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="body2"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 1 }}
        >
          官方查詢網站
          <OpenInNewIcon sx={{ fontSize: 16 }} titleAccess="另開新視窗" />
        </Link>
      )}
    </Box>
  );
}

/** 資料來源：API 文件要求結果旁一併呈現 notice 與來源。 */
export function DatasetSources() {
  const { data, isPending, isError } = useGeoHazardDatasets();

  const renderBody = () => {
    if (isPending) {
      return <Skeleton variant="rounded" height={160} />;
    }
    if (isError) {
      return (
        <Typography variant="body2" color="text.secondary">
          資料來源暫時無法載入。圖資來自經濟部地質調查及礦業管理中心的開放資料。
        </Typography>
      );
    }
    return (
      <Grid container spacing={2}>
        {data.map((dataset) => (
          <Grid key={dataset.code} size={{ xs: 12, md: 6 }}>
            <DatasetCard dataset={dataset} />
          </Grid>
        ))}
      </Grid>
    );
  };

  return (
    <Paper component="section" aria-labelledby={TITLE_ID} variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: '16px' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
        <SourceOutlinedIcon color="primary" aria-hidden />
        <Typography id={TITLE_ID} variant="h5" component="h2">
          資料來源
        </Typography>
      </Stack>
      {renderBody()}
    </Paper>
  );
}
