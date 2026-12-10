import { createContext, useContext, useState } from 'react'

const AnalysisSessionContext = createContext(null)

export function AnalysisSession({ children }) {
  const [result, setResult] = useState(null)
  return <AnalysisSessionContext.Provider value={{ result, setResult }}>{children}</AnalysisSessionContext.Provider>
}

export function useAnalysisSession() {
  return useContext(AnalysisSessionContext)
}
