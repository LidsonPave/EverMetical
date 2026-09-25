import { ComingSoon } from '../../components/feedback/ComingSoon'
import { ScreenHeader } from '../../components/ui/ScreenHeader'

export function MoreScreen() {
  return (
    <>
      <ScreenHeader title="Mais" description="Dívidas, Xitique, relatórios e configurações." />
      <ComingSoon phase="Fase 5" />
    </>
  )
}
