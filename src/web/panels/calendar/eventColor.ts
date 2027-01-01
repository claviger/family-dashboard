import type { CSSProperties } from 'react';
import type { CalendarColorPerson } from '../../../shared/calendar.js';
import { avatarInk } from '../../avatarInk.js';

/** The neutral choice: an event that isn't one person's. Its color is the `--everyone` token. */
export const EVERYONE = 'Everyone';

export interface ColorChoice {
  id: number | null;
  name: string;
  /** Null for Everyone, whose color is the stylesheet's. */
  color: string | null;
}

/**
 * What the form's Color offers: everyone active, then Everyone. Someone deactivated is offered only
 * while editing an event that already has them (`current`), so saving it doesn't change it.
 */
export function colorChoices(people: CalendarColorPerson[] | undefined, current: CalendarColorPerson | null): ColorChoice[] {
  const active = people ?? [];
  const kept = current && !active.some((p) => p.id === current.id) ? [current] : [];
  return [...active, ...kept, { id: null, name: EVERYONE, color: null }];
}

/**
 * An event's color as the custom properties `.calendar-event` and `.color-swatch` read: the
 * person's own color and whichever ink reads on it. Undefined for Everyone, where the stylesheet's
 * own colors apply, so they follow the light or dark setting.
 */
export function eventColorStyle(person: { color: string | null } | null | undefined): CSSProperties | undefined {
  if (!person?.color) return undefined;
  return { '--event': person.color, '--event-ink': avatarInk(person.color) } as CSSProperties;
}
