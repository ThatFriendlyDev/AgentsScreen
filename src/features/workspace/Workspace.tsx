import { useStore } from '../../state/store'
import { DashboardView } from '../dashboard/DashboardView'
import { LogsView } from '../logs/LogsView'
import { SphereView } from '../sphere/SphereView'
import { GridWorkspace } from './GridWorkspace'
import { FocusWorkspace } from './FocusWorkspace'
import { SplitWorkspace } from './SplitWorkspace'

/** Routes the active layout mode to its view. */
export function Workspace(): React.JSX.Element {
  const mode = useStore((s) => s.mode)
  switch (mode) {
    case 'dashboard':
      return <DashboardView />
    case 'logs':
      return <LogsView />
    case 'sphere':
      return <SphereView />
    case 'focus':
      return <FocusWorkspace />
    case 'split':
      return <SplitWorkspace />
    case 'grid':
    default:
      return <GridWorkspace />
  }
}
