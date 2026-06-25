/**
 * Minimal inline SVG icon set (stroke-based, inherits `currentColor`).
 * Keeping icons inline avoids an icon-font dependency and a stricter CSP issue.
 */
type IconProps = { size?: number; className?: string }

function svg(path: React.ReactNode) {
  return function Icon({ size = 16, className }: IconProps): React.JSX.Element {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        {path}
      </svg>
    )
  }
}

export const PlusIcon = svg(
  <>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </>
)

export const StopIcon = svg(<rect x="6" y="6" width="12" height="12" rx="1" />)

export const SidebarIcon = svg(
  <>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <line x1="9" y1="4" x2="9" y2="20" />
  </>
)

export const RestartIcon = svg(
  <>
    <path d="M21 2v6h-6" />
    <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
    <path d="M3 22v-6h6" />
    <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
  </>
)

export const PlayIcon = svg(<polygon points="6 4 20 12 6 20 6 4" />)

export const SettingsIcon = svg(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </>
)

export const FolderIcon = svg(
  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
)

export const CopyIcon = svg(
  <>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </>
)

export const DuplicateIcon = CopyIcon

export const TrashIcon = svg(
  <>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </>
)

export const EraseIcon = svg(
  <>
    <path d="M3 12h18" />
    <path d="M3 6h18" />
    <path d="M3 18h12" />
  </>
)

export const CloseIcon = svg(
  <>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </>
)

export const PencilIcon = svg(
  <>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
  </>
)

export const GridIcon = svg(
  <>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </>
)

export const FocusIcon = svg(
  <>
    <rect x="3" y="3" width="13" height="13" rx="1" />
    <rect x="18" y="3" width="3" height="6" rx="1" />
    <rect x="18" y="11" width="3" height="6" rx="1" />
    <rect x="3" y="18" width="13" height="3" rx="1" />
  </>
)

export const SplitIcon = svg(
  <>
    <rect x="3" y="3" width="18" height="18" rx="1" />
    <line x1="12" y1="3" x2="12" y2="21" />
  </>
)

export const OverviewIcon = svg(
  <>
    <rect x="3" y="3" width="8" height="5" rx="1" />
    <rect x="13" y="3" width="8" height="5" rx="1" />
    <rect x="3" y="10" width="8" height="5" rx="1" />
    <rect x="13" y="10" width="8" height="5" rx="1" />
    <rect x="3" y="17" width="8" height="4" rx="1" />
    <rect x="13" y="17" width="8" height="4" rx="1" />
  </>
)

export const SphereIcon = svg(
  <>
    <circle cx="12" cy="12" r="9" />
    <ellipse cx="12" cy="12" rx="9" ry="3.6" />
    <ellipse cx="12" cy="12" rx="3.6" ry="9" />
  </>
)

export const PinIcon = svg(
  <path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3-1-6z" />
)

export const PaletteIcon = svg(
  <>
    <circle cx="13.5" cy="6.5" r=".8" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".8" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".8" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".8" fill="currentColor" />
    <path d="M12 2a10 10 0 1 0 0 20 2.5 2.5 0 0 0 2-4 2.5 2.5 0 0 1 2-4h2a4 4 0 0 0 4-4 10 10 0 0 0-10-8z" />
  </>
)

export const MaximizeIcon = svg(
  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
)

export const MinimizeIcon = svg(
  <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3m8 0v-3a2 2 0 0 1 2-2h3" />
)

export const SearchIcon = svg(
  <>
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </>
)

export const DashboardIcon = svg(
  <>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <line x1="3" y1="8" x2="21" y2="8" />
    <line x1="12" y1="8" x2="12" y2="21" />
  </>
)

export const LogsIcon = svg(
  <>
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <circle cx="3.5" cy="6" r="1.1" fill="currentColor" />
    <circle cx="3.5" cy="12" r="1.1" fill="currentColor" />
    <circle cx="3.5" cy="18" r="1.1" fill="currentColor" />
  </>
)

export const CommandIcon = svg(
  <path d="M9 3a3 3 0 1 0 3 3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3-3z" />
)


