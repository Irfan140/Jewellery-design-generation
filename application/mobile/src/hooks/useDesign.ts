import { useQuery } from '@tanstack/react-query'
import { designs } from '@/services/designs'
export function useDesign(id: string) {
  return useQuery({ queryKey: ['design', id], queryFn: () => designs.get(id) })
}
