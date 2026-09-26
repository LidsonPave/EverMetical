import { RouterProvider } from 'react-router'
import { StorageGate } from './providers/StorageGate'
import { router } from './router'

export function App() {
  return (
    <StorageGate>
      <RouterProvider router={router} />
    </StorageGate>
  )
}
