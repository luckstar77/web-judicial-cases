import MyLocationIcon from '@mui/icons-material/MyLocation';
import { Alert, Box, Button, Stack } from '@mui/material';
import { useState } from 'react';
import type { GeoPoint } from '@/shared/api/types';
import { GEOLOCATION_ERROR_MESSAGES, GeolocationError, getCurrentPoint } from '../geolocation';

const CURRENT_LOCATION_LABEL = '目前位置';

interface CurrentLocationButtonProps {
  onSelect: (point: GeoPoint, label: string) => void;
}

export function CurrentLocationButton({ onSelect }: CurrentLocationButtonProps) {
  const [isLocating, setIsLocating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLocating(true);
    setErrorMessage(null);
    try {
      onSelect(await getCurrentPoint(), CURRENT_LOCATION_LABEL);
    } catch (error) {
      setErrorMessage(error instanceof GeolocationError ? error.message : GEOLOCATION_ERROR_MESSAGES.unavailable);
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <Stack spacing={1}>
      <Box>
        <Button variant="outlined" startIcon={<MyLocationIcon />} onClick={() => void handleClick()} disabled={isLocating}>
          {isLocating ? '定位中…' : '使用目前位置'}
        </Button>
      </Box>
      <Box aria-live="polite">
        {errorMessage && (
          <Alert severity="warning" role="status">
            {errorMessage}
          </Alert>
        )}
      </Box>
    </Stack>
  );
}
