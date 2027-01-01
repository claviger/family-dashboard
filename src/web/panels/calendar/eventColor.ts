import type { CSSProperties } from 'react';
import type { CalendarColorPerson } from '../../../shared/calendar.js';
import { avatarInk, contrastRatio } from '../../avatarInk.js';

/** The neutral choice: an event that isn't one person's. Its color is the `--everyone` token. */
export const EVERYONE = 'Everyone';

export interface ColorChoice {
  id: number | null;
  name: string;
  /** Null for Everyone, whose color is the stylesheet's. */
  color: string | null;
}

/**
 * What the form's Color offers: Everyone, then everyone active by name. Someone deactivated is offered only
 * while editing an event that already has them (`current`), so saving it doesn't change it.
 */
export function colorChoices(people: CalendarColorPerson[] | undefined, current: CalendarColorPerson | null): ColorChoice[] {
  const active = people ?? [];
  const kept = current && !active.some((p) => p.id === current.id) ? [current] : [];
  const byName = [...active, ...kept].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  return [{ id: null, name: EVERYONE, color: null }, ...byName];
}

/** WCAG 2's least contrast for text this size. */
const MIN_CONTRAST = 4.5;

/**
 * The text color on a person's color: an avatar's ink, unless it's too faint to read at an event's
 * size. People's colors are free-form, and a mid gray misses with both of the design system's inks;
 * black or white always reaches 4.5:1.
 */
function eventInk(background: string): string {
  const ink = avatarInk(background);
  if (contrastRatio(background, ink) >= MIN_CONTRAST) return ink;
  return contrastRatio(background, '#000000') > contrastRatio(background, '#ffffff') ? '#000000' : '#ffffff';
}

/**
 * An event's color as the custom properties `.calendar-event` and `.color-swatch` read: the
 * person's own color and whichever ink reads on it. Undefined for Everyone, where the stylesheet's
 * own colors apply, so they follow the light or dark setting.
 */
export function eventColorStyle(person: { color: string | null } | null | undefined): CSSProperties | undefined {
  if (!person?.color) return undefined;
  return { '--event': person.color, '--event-ink': eventInk(person.color) } as CSSProperties;
}
