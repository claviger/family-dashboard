import { eventColorStyle, type ColorChoice } from './eventColor.js';

/** Whose color the event shows in: a radio for each person and for Everyone, named in words beside its swatch. */
export function ColorPicker({ choices, value, onChange }: { choices: ColorChoice[]; value: number | null; onChange: (id: number | null) => void }) {
  return (
    <fieldset className="event-colors">
      <legend>Color</legend>
      {choices.map((c) => (
        <label key={c.id ?? 'everyone'}>
          <input type="radio" name="event-color" checked={c.id === value} onChange={() => onChange(c.id)} />
          <ColorSwatch color={c.color} />
          {c.name}
        </label>
      ))}
    </fieldset>
  );
}

/** A dot in a person's color, or the neutral one. The name beside it says whose, so it's hidden from assistive tech. */
export function ColorSwatch({ color }: { color: string | null }) {
  return <span className="color-swatch" style={eventColorStyle({ color })} aria-hidden="true" />;
}
