import { useEffect, useState } from 'react';
import { t } from '../lib/i18n';

let deferred: any;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; dispatchEvent(new Event('pnr-installable')); });

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function InstallHint({ always }: { always?: boolean }) {
  const [, rerender] = useState(0);
  const [hidden, setHidden] = useState(() => !always && localStorage.getItem('pnr-install-hidden') === '1');
  useEffect(() => {
    const on = () => rerender((n) => n + 1);
    addEventListener('pnr-installable', on);
    return () => removeEventListener('pnr-installable', on);
  }, []);
  if (standalone()) return always ? <p className="muted">{t('Installed on this phone.')}</p> : null;
  if (hidden || (!isIos() && !deferred && !always)) return null;
  return (
    <div className="notice">
      {isIos() ? (
        <p><strong>{t('Add to Home Screen')}</strong>: {t('in Safari tap the Share button, then “Add to Home Screen”. Do this before entering data: the installed app keeps its own storage.')}</p>
      ) : deferred ? (
        <button className="primary" onClick={async () => { await deferred.prompt(); deferred = undefined; rerender((n) => n + 1); }}>{t('Install app')}</button>
      ) : (
        <p>{t('In Chrome, open the ⋮ menu and tap “Install app” or “Add to Home screen”.')}</p>
      )}
      {!always && <button className="link" onClick={() => { localStorage.setItem('pnr-install-hidden', '1'); setHidden(true); }}>{t('Hide')}</button>}
    </div>
  );
}
