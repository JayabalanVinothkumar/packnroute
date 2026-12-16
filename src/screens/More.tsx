import { t } from '../lib/i18n';
import type { Trip } from '../lib/model';
import { Screen } from '../ui';

export default function More({ trip }: { trip: Trip }) {
  const links: [string, string, string][] = [
    [`#/trip/${trip.id}/map`, '🗺️', 'Map'], [`#/trip/${trip.id}/bookings`, '🏨', 'Bookings'], [`#/trip/${trip.id}/documents`, '🪪', 'Documents'],
    [`#/kid/${trip.id}`, '🧒', 'Kid mode'], ['#/settings', '⚙️', 'Settings'], ['#/', '🧳', 'All trips'],
  ];
  return (
    <Screen title={t('More')} back={`/trip/${trip.id}`}>
      <div className="grid big">{links.map(([href, icon, label]) => <a key={href} className="btn" href={href}><span aria-hidden>{icon}</span>{t(label)}</a>)}</div>
    </Screen>
  );
}
