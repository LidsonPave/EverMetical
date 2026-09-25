import { ComingSoon } from '../../components/feedback/ComingSoon'
import { ScreenHeader } from '../../components/ui/ScreenHeader'

export function HomeScreen() {
  return (
    <>
      <ScreenHeader title="Início" description="Cada metical com um propósito." />
      <ComingSoon phase="Fase 4" />
    </>
  )
}
