import { APP_COMPONENTS } from '@/apps/registryComponents';
import type { WindowState } from '@/types/os';

export interface AppRendererProps {
  windowState: WindowState;
}

export function AppRenderer({ windowState }: AppRendererProps) {
  const Component = APP_COMPONENTS[windowState.appId];
  return <Component window={windowState} />;
}
