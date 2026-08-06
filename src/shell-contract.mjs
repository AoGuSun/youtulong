export const shellContracts = {
  background: {
    source: 'src/shell-contract.mjs#background',
    output: 'background.js',
    kind: 'js',
    label: 'background shell',
    stage: 'S1',
    status: 'shell-only',
    legacyPlaceholder: 'src/background/index.ts',
  },
}

export const backgroundShellContract = shellContracts.background
