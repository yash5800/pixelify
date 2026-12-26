'use client';

import { useEffect, useState } from 'react';
import { Coins, Trophy, Wifi } from 'lucide-react';
import { addRewardUpdateListener, getPendingRewardCount, syncPendingRewards, type RewardUpdate } from '@/lib/visitor';
import { useTranslation } from '@/locales';

type Popup = { id: string; amount: number; status: 'pending' | 'saved' };

export default function LeaderboardRewardFeedback() {
  const { t } = useTranslation();
  const lb = t.leaderboard;
  const [popup, setPopup] = useState<Popup | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const applyUpdate = (update: RewardUpdate) => {
      setPendingCount(update.pendingCount);
      if (update.type === 'earned') {
        setPopup((previous) => ({
          id: `earned-${update.operationId}`,
          amount: previous?.status === 'pending' ? previous.amount + update.amount : update.amount,
          status: 'pending',
        }));
      } else if (update.type === 'synced') {
        setPopup((previous) => {
          if (previous?.status === 'pending') {
            return { ...previous, amount: update.amount > 0 ? update.amount : previous.amount, status: 'saved' };
          }
          return update.amount > 0 ? { id: `synced-${Date.now()}`, amount: update.amount, status: 'saved' } : previous;
        });
      }
    };

    const removeListener = addRewardUpdateListener(applyUpdate);
    let reconnectTimer: number | null = null;
    const retry = () => {
      setPendingCount(getPendingRewardCount());
      void syncPendingRewards().then(() => {
        if (getPendingRewardCount() > 0) {
          if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            void syncPendingRewards();
          }, 1500);
        }
      });
    };

    setPendingCount(getPendingRewardCount());
    void syncPendingRewards();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      removeListener();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, []);

  useEffect(() => {
    if (pendingCount === 0) return;
    const retryTimer = window.setInterval(() => void syncPendingRewards(), 15000);
    return () => window.clearInterval(retryTimer);
  }, [pendingCount]);

  useEffect(() => {
    // Hold a still-pending popup until its sync lands: dismissing it at 3s
    // flashed the "waiting to sync" pill, then the late synced event
    // resurrected a second "+1 earned" popup. A saved popup (or a pending
    // one whose queue emptied without a synced event, e.g. a dropped
    // reward) still auto-dismisses after 3s.
    if (!popup || (popup.status !== 'saved' && pendingCount > 0)) return;
    const dismissTimer = window.setTimeout(() => setPopup(null), 3000);
    return () => window.clearTimeout(dismissTimer);
  }, [popup?.id, popup?.status, pendingCount]);

  const pointLabel = popup
    ? popup.amount === 1
      ? (lb?.pointEarned || 'Point earned')
      : (lb?.pointsEarned || 'Points earned')
    : '';

  const syncUnit = pendingCount === 1 ? (lb?.pointUnit || 'point') : (lb?.pointsPluralUnit || 'points');
  const syncLabel = lb?.waitingToSync
    ? lb.waitingToSync.replace('{count}', String(pendingCount)).replace('{unit}', syncUnit)
    : `${pendingCount} ${syncUnit} waiting to sync`;

  return (
    <>
      {popup && (
        <div className="pointer-events-none fixed top-[80px] right-4 z-[130] sm:right-5" aria-live="polite">
          <div key={popup.id} role="status" className="reward-point-popup flex max-w-[min(15rem,calc(100vw-2rem))] items-center gap-2 rounded-2xl border border-[#262626] bg-[#141414]/90 px-3 py-2 text-white shadow-[0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:max-w-[min(15.5rem,calc(100vw-2rem))] sm:gap-2.5 sm:px-3.5 sm:py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#fdcb6e]/12 text-[#fdcb6e] sm:h-8 sm:w-8">
              {popup.status === 'saved' ? <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" /> : <Coins className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <p className="flex items-baseline gap-2 leading-none">
                <span className="font-mono text-base font-bold text-[#fdcb6e]">+{popup.amount}</span>
                <span className="truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-white sm:text-[10px]">
                  {pointLabel}
                </span>
              </p>
              <p className="mt-0.5 truncate text-[10px] leading-tight text-[#a4a4b8] sm:mt-1 sm:text-[11px]">
                {popup.status === 'saved'
                  ? (lb?.addedToLeaderboard || 'Added to leaderboard')
                  : (lb?.savedOnDevice || 'Saved on this device')}
              </p>
            </div>
          </div>
        </div>
      )}
      {pendingCount > 0 && !popup && (
        <div role="status" className="leaderboard-pending-enter fixed top-[80px] right-5 z-[130] flex items-center gap-1.5 rounded-2xl border border-[#262626] bg-[#141414]/90 px-3 py-2 text-[11px] font-medium text-[#c6c6d5] shadow-[0_16px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-xs">
          <Wifi size={14} className="text-[#fdcb6e]" aria-hidden="true" />
          {syncLabel}
        </div>
      )}
    </>
  );
}
