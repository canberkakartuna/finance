export const T = {
  ink: '#1a1a1a',
  ink70: '#3d3d3d',
  ink50: '#6b6b6b',
  ink30: '#a3a3a3',
  ink10: '#d9d4cc',
  paper: '#f5f1eb',
  paperHi: '#fbf8f2',
  card: '#ffffff',
  accent: '#c96442',
  accentDk: '#a04d2f',
  gain: '#2d5a3f',
  loss: '#a13838',
  border: '#e2dcd0',
} as const;

export const fontFamily = {
  serif: 'Fraunces_500Medium',
  serifBold: 'Fraunces_600SemiBold',
  serifItalic: 'Fraunces_500Medium_Italic',
  sans: 'InterTight_500Medium',
  sansSemibold: 'InterTight_600SemiBold',
  sansBold: 'InterTight_700Bold',
  mono: 'JetBrainsMono_500Medium',
  monoSemibold: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const space = {
  pad: 22,
  gutter: 8,
  tap: 44,
} as const;

export const fontSize = [11, 12, 13, 14, 16, 18, 22, 28, 32, 42] as const;
