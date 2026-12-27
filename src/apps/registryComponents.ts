import type { ComponentType } from 'react';
import { AboutMeApp } from '@/apps/about-me/AboutMeApp';
import { CalculatorApp } from '@/apps/calculator/CalculatorApp';
import { CmdApp } from '@/apps/cmd/CmdApp';
import { DisplayPropertiesApp } from '@/apps/display-properties/DisplayPropertiesApp';
import { ExplorerApp } from '@/apps/explorer/ExplorerApp';
import { Ie6App } from '@/apps/ie6/Ie6App';
import { MinesweeperApp } from '@/apps/minesweeper/MinesweeperApp';
import { NotepadApp } from '@/apps/notepad/NotepadApp';
import { PaintApp } from '@/apps/paint/PaintApp';
import { PhotoViewerApp } from '@/apps/photo-viewer/PhotoViewerApp';
import { RecapApp } from '@/apps/recap/RecapApp';
import { RunDialogApp } from '@/apps/run/RunDialogApp';
import { SettingsApp } from '@/apps/settings/SettingsApp';
import { DateTimeApp } from '@/apps/system/DateTimeApp';
import { FilePropertiesApp } from '@/apps/system/FilePropertiesApp';
import { NetworkStatusApp } from '@/apps/system/NetworkStatusApp';
import { TaskbarPropertiesApp } from '@/apps/system/TaskbarPropertiesApp';
import { VolumeMixerApp } from '@/apps/system/VolumeMixerApp';
import { TaskManagerApp } from '@/apps/task-manager/TaskManagerApp';
import { VlcPlayerApp } from '@/apps/vlc/VlcPlayerApp';
import { VscodeAppLazy } from '@/apps/vscode/VscodeAppLazy';
import { WinampApp } from '@/apps/winamp/WinampApp';
import { WordPadApp } from '@/apps/wordpad/WordPadApp';
import type { AppId, WindowState } from '@/types/os';

export interface AppComponentProps {
  window: WindowState;
}

export const APP_COMPONENTS: Record<AppId, ComponentType<AppComponentProps>> = {
  'about-me': AboutMeApp,
  explorer: ExplorerApp,
  notepad: NotepadApp,
  wordpad: WordPadApp,
  cmd: CmdApp,
  paint: PaintApp,
  'photo-viewer': PhotoViewerApp,
  minesweeper: MinesweeperApp,
  winamp: WinampApp,
  ie6: Ie6App,
  'display-properties': DisplayPropertiesApp,
  'task-manager': TaskManagerApp,
  run: RunDialogApp,
  calculator: CalculatorApp,
  'volume-mixer': VolumeMixerApp,
  'network-status': NetworkStatusApp,
  'date-time': DateTimeApp,
  'file-properties': FilePropertiesApp,
  'taskbar-properties': TaskbarPropertiesApp,
  settings: SettingsApp,
  recap: RecapApp,
  vlc: VlcPlayerApp,
  vscode: VscodeAppLazy,
};
