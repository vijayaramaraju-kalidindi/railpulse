export const motionTokens = {
  duration: {
    fast: 0.15,
    normal: 0.22,
    slow: 0.32,
  },
  scale: {
    press: 0.96,
    pop: 1.02,
  },
  ease: {
    out: [0.16, 1, 0.3, 1] as const,
  },
};

export const springs = {
  snappy: {
    type: 'spring' as const,
    stiffness: 420,
    damping: 34,
    mass: 0.8,
  },
  sheet: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 32,
    mass: 0.9,
  },
  gentle: {
    type: 'spring' as const,
    stiffness: 260,
    damping: 28,
    mass: 1,
  },
};
