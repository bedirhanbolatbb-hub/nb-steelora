import { uyeTalebi } from '@/lib/account/orderRequestsApi'

/** Üyenin iade talebi — bkz. lib/iade/talepAc. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return uyeTalebi(request, (await params).id, 'return')
}
