export const springs = {
  snappy: { type: 'spring', stiffness: 420, damping: 34 },
  gentle: { type: 'spring', stiffness: 260, damping: 30 },
  page: { type: 'spring', stiffness: 300, damping: 32, mass: 0.9 }
} as const
