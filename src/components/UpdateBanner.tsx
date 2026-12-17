import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useStore } from '../store/StoreProvider';
import { Icon } from './Icon';

/**
 * Перевірка оновлень під час запуску (лише Android зі збірки з Google Play).
 * Google Play сам питає дозвіл і завантажує оновлення у фоні; коли воно готове — показуємо кнопку «Перезапустити».
 * Будь-яка помилка (немає Play, збірка не з магазину, немає мережі) мовчки ігнорується: редагування CV не страждає.
 */
export function UpdateBanner() {
  const { t } = useStore();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let off: (() => void) | undefined;
    let dead = false;
    void (async () => {
      try {
        const { AppUpdate, AppUpdateAvailability, FlexibleUpdateInstallStatus } = await import('@capawesome/capacitor-app-update');
        const handle = await AppUpdate.addListener('onFlexibleUpdateStateChange', (s) => {
          if (s.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) setReady(true);
        });
        off = () => void handle.remove();
        if (dead) return off();
        const info = await AppUpdate.getAppUpdateInfo();
        if (info.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) setReady(true);
        else if (info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE && info.flexibleUpdateAllowed) await AppUpdate.startFlexibleUpdate();
      } catch {
        /* оновлення необов'язкове */
      }
    })();
    return () => {
      dead = true;
      off?.();
    };
  }, []);

  if (!ready) return null;
  const restart = () => {
    void import('@capawesome/capacitor-app-update').then(({ AppUpdate }) => AppUpdate.completeFlexibleUpdate()).catch(() => setReady(false));
  };
  return (
    <div className="update-banner" role="status">
      <Icon name="check" size={18} />
      <span>{t('update_ready')}</span>
      <button type="button" className="btn primary" onClick={restart}>
        {t('update_restart')}
      </button>
    </div>
  );
}
