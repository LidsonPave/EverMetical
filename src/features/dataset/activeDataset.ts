import { createContext, useContext } from 'react'
import { LOCAL_DATASET } from './datasetResolver'

/** Nome do dataset que a app tem aberto neste momento. */
export const ActiveDatasetContext = createContext<string>(LOCAL_DATASET)

export function useActiveDataset(): string {
  return useContext(ActiveDatasetContext)
}
