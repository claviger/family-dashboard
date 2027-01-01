import { useState } from 'react';
import type { SessionUser } from '../../shared/api.js';
import { Avatar } from './Avatar.js';

/**
 * The signed-in person's badge in the top bar: their Google photo, or their initial (`Avatar`)
 * when there's no photo or it doesn't load. Everywhere else people are shown by initial and
 * color, because there the color says whose item it is. Decorative, as `Avatar` is.
 */
export function ProfileBadge({ user }: { user: SessionUser }) {
  // The URL that failed, not a flag, so a new photo gets its own try.
  const [failed, setFailed] = useState<string | null>(null);
  if (user.pictureUrl === null || user.pictureUrl === failed) return <Avatar person={user} size="md" />;
  return (
    <img
      className="avatar avatar-md avatar-photo"
      src={user.pictureUrl}
      alt=""
      // Google can refuse a photo asked for with another site's address in the Referer.
      referrerPolicy="no-referrer"
      onError={() => setFailed(user.pictureUrl)}
    />
  );
}
