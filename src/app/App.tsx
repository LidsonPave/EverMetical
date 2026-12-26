import { PwaUpdatePrompt } from './providers/PwaUpdatePrompt'
import { DatasetGate } from '../features/dataset/DatasetGate'

/** A conta é opcional: a app abre os dados deste telemóvel sem depender de Internet. */
export function App() {
  return (
    <>
      <DatasetGate />
      <PwaUpdatePrompt />
    </>
  )
}
