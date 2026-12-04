import { Alert } from '@mui/material';
import { Component, type ReactNode } from 'react';

interface MapErrorBoundaryProps {
  children: ReactNode;
}

interface MapErrorBoundaryState {
  hasError: boolean;
}

/** 地圖程式載入失敗（例如網路中斷）時只影響地圖區塊，搜尋與目前位置仍可查詢。 */
export class MapErrorBoundary extends Component<MapErrorBoundaryProps, MapErrorBoundaryState> {
  state: MapErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Alert severity="warning" role="status">
          地圖暫時無法載入，仍可以用上方的地址搜尋或「使用目前位置」查詢。
        </Alert>
      );
    }
    return this.props.children;
  }
}
