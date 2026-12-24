import { useEffect } from 'react'

// Sets the browser tab title without patient names or sensitive identifiers
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}
