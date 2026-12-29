import { z } from 'zod'

export const SimulateSchema = z.object({
  action: z.enum(['approve', 'decline', 'cancel'], 'Use approve, decline ou cancel.'),
})

export type SimulatorAction = z.infer<typeof SimulateSchema>['action']
