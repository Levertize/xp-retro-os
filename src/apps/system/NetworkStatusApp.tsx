import React, { useEffect, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import { useWindowStore } from '@/stores/useWindowStore';

type NetworkTab = 'general' | 'support';

function formatDuration(secondsTotal: number): string {
  const safe = Math.max(0, Math.floor(secondsTotal));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function NetworkStatusApp({ window: win }: AppComponentProps): React.ReactElement {
  const networkEnabled = useSystemStore((s) => s.networkEnabled);
  const networkConnectedAt = useSystemStore((s) => s.networkConnectedAt);
  const networkPacketsSent = useSystemStore((s) => s.networkPacketsSent);
  const networkPacketsReceived = useSystemStore((s) => s.networkPacketsReceived);
  const setNetworkEnabled = useSystemStore((s) => s.setNetworkEnabled);
  const repairNetwork = useSystemStore((s) => s.repairNetwork);
  const closeWindow = useWindowStore((s) => s.closeWindow);

  const [activeTab, setActiveTab] = useState<NetworkTab>('general');
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [repairing, setRepairing] = useState<boolean>(false);
  const [repairStep, setRepairStep] = useState<string>('');
  const [repairProgress, setRepairProgress] = useState<number>(0);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
      timersRef.current = [];
    };
  }, []);

  const isConnected = browserOnline && networkEnabled;
  const elapsedSeconds = isConnected ? Math.max(0, (nowMs - networkConnectedAt) / 1000) : 0;

  const handleToggleAdapter = () => {
    retroAudio.playClick();
    setNetworkEnabled(!networkEnabled);
  };

  const handleRepair = () => {
    if (repairing) return;
    retroAudio.playClick();
    setRepairing(true);
    setRepairStep('Renewing IP address...');
    setRepairProgress(32);

    const t1 = window.setTimeout(() => {
      setRepairStep('Flushing DNS cache...');
      setRepairProgress(70);
    }, 450);

    const t2 = window.setTimeout(() => {
      repairNetwork();
      setRepairStep('Finished repairing connection!');
      setRepairProgress(100);
      setRepairing(false);
      setNowMs(Date.now());
      retroAudio.playDing();
    }, 1200);

    timersRef.current.push(t1, t2);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between bg-[var(--xp-surface)] p-3 text-[var(--xp-ink)]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" aria-label="Network Status Tabs" className="xp-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'general'}
            onClick={() => {
              retroAudio.playClick();
              setActiveTab('general');
            }}
            className={`xp-tab ${activeTab === 'general' ? 'xp-tab--active' : ''}`}
          >
            General
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'support'}
            onClick={() => {
              retroAudio.playClick();
              setActiveTab('support');
            }}
            className={`xp-tab ${activeTab === 'support' ? 'xp-tab--active' : ''}`}
          >
            Support
          </button>
        </div>

        <div role="tabpanel" className="xp-tabpanel xp-scrollbar flex-1 space-y-3 overflow-y-auto text-[12px]">
          {activeTab === 'general' && (
            <>
              <fieldset className="xp-fieldset bg-[var(--xp-surface-lowest)]">
                <legend>Connection</legend>
                <dl className="m-0 grid grid-cols-[92px_1fr] gap-y-1.5">
                  <dt className="text-[var(--xp-ink-muted)]">Status:</dt>
                  <dd
                    className={`m-0 font-bold ${
                      isConnected ? 'text-[#2A7B1C]' : 'text-[var(--xp-error)]'
                    }`}
                  >
                    {isConnected
                      ? 'Connected'
                      : !networkEnabled
                        ? 'Disabled'
                        : 'Disconnected (Offline)'}
                  </dd>
                  <dt className="text-[var(--xp-ink-muted)]">Duration:</dt>
                  <dd className="m-0 tabular-nums">{formatDuration(elapsedSeconds)}</dd>
                  <dt className="text-[var(--xp-ink-muted)]">Speed:</dt>
                  <dd className="m-0 tabular-nums">{isConnected ? '100.0 Mbps' : '0.0 Mbps'}</dd>
                </dl>
              </fieldset>

              <fieldset className="xp-fieldset bg-[var(--xp-surface-lowest)]">
                <legend>Activity</legend>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1 text-center">
                  <div>
                    <div className="text-[11px] font-bold text-[var(--xp-ink-muted)]">Sent</div>
                    <div className="mt-1 tabular-nums font-bold">
                      {networkPacketsSent.toLocaleString()}
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-1 px-2">
                    <XpIcon
                      name={isConnected ? 'network' : 'network-disconnected'}
                      size={32}
                    />
                    <span className="text-[10px] text-[var(--xp-ink-muted)]">Packets</span>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold text-[var(--xp-ink-muted)]">
                      Received
                    </div>
                    <div className="mt-1 tabular-nums font-bold">
                      {networkPacketsReceived.toLocaleString()}
                    </div>
                  </div>
                </div>
              </fieldset>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[var(--xp-ink-muted)]">
                  Adapter: Realtek RTL8139 Portfolio NIC
                </span>
                <button
                  type="button"
                  onClick={handleToggleAdapter}
                  className="xp-button min-w-[84px]"
                >
                  {networkEnabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            </>
          )}

          {activeTab === 'support' && (
            <>
              <fieldset className="xp-fieldset bg-[var(--xp-surface-lowest)]">
                <legend>Connection Status</legend>
                <dl className="m-0 grid grid-cols-[118px_1fr] gap-y-1.5">
                  <dt className="text-[var(--xp-ink-muted)]">Address Type:</dt>
                  <dd className="m-0">Assigned by DHCP</dd>
                  <dt className="text-[var(--xp-ink-muted)]">IP Address:</dt>
                  <dd className="m-0 tabular-nums">
                    {isConnected ? '192.168.1.104 (Simulated)' : '0.0.0.0'}
                  </dd>
                  <dt className="text-[var(--xp-ink-muted)]">Subnet Mask:</dt>
                  <dd className="m-0 tabular-nums">255.255.255.0</dd>
                  <dt className="text-[var(--xp-ink-muted)]">Default Gateway:</dt>
                  <dd className="m-0 tabular-nums">192.168.1.1</dd>
                  <dt className="text-[var(--xp-ink-muted)]">Browser Online:</dt>
                  <dd className="m-0 font-bold">{browserOnline ? 'Yes' : 'No'}</dd>
                </dl>
              </fieldset>

              <fieldset className="xp-fieldset space-y-2 bg-[var(--xp-surface-lowest)]">
                <legend>Diagnostics</legend>
                <p className="m-0 text-[11px] text-[var(--xp-ink-muted)]">
                  Repair refreshes the simulated DHCP lease, clears DNS cache, and re-enables the
                  network adapter.
                </p>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={repairing}
                    onClick={handleRepair}
                    className="xp-button min-w-[84px]"
                  >
                    {repairing ? 'Repairing...' : 'Repair'}
                  </button>
                  <span className="truncate text-[11px] font-bold text-[var(--xp-primary-dark)]">
                    {repairStep}
                  </span>
                </div>

                {(repairing || repairProgress > 0) && (
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={repairProgress}
                    className="xp-bevel-inset h-3.5 w-full overflow-hidden bg-white p-[1px]"
                  >
                    <div
                      className="h-full bg-[#3C9E28] transition-[width] duration-200"
                      style={{ width: `${repairProgress}%` }}
                    />
                  </div>
                )}
              </fieldset>
            </>
          )}
        </div>
      </div>

      <footer className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            retroAudio.playClick();
            closeWindow(win.id);
          }}
          className="xp-button xp-button--primary min-w-[78px]"
        >
          Close
        </button>
      </footer>
    </div>
  );
}

export default NetworkStatusApp;
