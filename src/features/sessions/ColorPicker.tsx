import { ACCENT_COLORS } from '../../types/session'

/** Row of accent-color swatches. */
export function ColorPicker({
  value,
  onChange
}: {
  value: string
  onChange: (color: string) => void
}): React.JSX.Element {
  return (
    <div className="color-picker">
      {ACCENT_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className={`color-swatch ${value === c ? 'active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          title={c}
          aria-label={`Accent ${c}`}
        />
      ))}
    </div>
  )
}
