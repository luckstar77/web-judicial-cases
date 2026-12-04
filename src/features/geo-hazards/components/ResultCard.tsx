import { Alert, Paper, Skeleton, Stack, Typography } from '@mui/material';
import type { UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { isApiErrorCode } from '@/shared/api/api-error';
import { ErrorState } from '@/shared/components/ErrorState';
import { API_CODES } from '@/shared/constants/api';

interface ResultCardProps<T> {
  title: string;
  icon: ReactNode;
  query: UseQueryResult<T>;
  /** 圖資尚未完成首次同步（20400）時的說明 */
  unavailableMessage: string;
  children: (data: T) => ReactNode;
}

const SKELETON_LINES = 3;

/** 單一查詢結果卡片：各自顯示載入、錯誤、20400 與結果，互不影響。 */
export function ResultCard<T>({ title, icon, query, unavailableMessage, children }: ResultCardProps<T>) {
  const titleId = useId();

  const renderBody = () => {
    if (query.isPending) {
      return (
        <Stack spacing={1} aria-busy="true" aria-label={`${title}查詢中`}>
          <Skeleton variant="rounded" width={120} height={32} />
          {Array.from({ length: SKELETON_LINES }, (_, index) => (
            <Skeleton key={index} variant="text" />
          ))}
        </Stack>
      );
    }
    if (query.isError) {
      if (isApiErrorCode(query.error, API_CODES.notFound)) {
        return (
          <Alert severity="info" role="status">
            {unavailableMessage}
          </Alert>
        );
      }
      return <ErrorState compact error={query.error} title={`${title}資料載入失敗`} onRetry={() => void query.refetch()} />;
    }
    return children(query.data);
  };

  return (
    <Paper component="section" aria-labelledby={titleId} variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: '16px' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5, color: 'primary.main' }}>
        {icon}
        <Typography id={titleId} variant="h5" component="h2" color="text.primary">
          {title}
        </Typography>
      </Stack>
      <div aria-live="polite">{renderBody()}</div>
    </Paper>
  );
}
