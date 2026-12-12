import type { TrainLoad, TrainingFocus } from '../../game/model'

/* keys, not words - see docs/i18n.md */
export const FOCUSES: { id: TrainingFocus; name: string; desc: string }[] = [
  { id: 'balanced', name: 'training.focusBalanced', desc: 'training.focusBalancedDesc' },
  { id: 'scrum', name: 'training.focusScrum', desc: 'training.focusScrumDesc' },
  { id: 'lineout', name: 'training.focusLineout', desc: 'training.focusLineoutDesc' },
  { id: 'attack', name: 'training.focusAttack', desc: 'training.focusAttackDesc' },
  { id: 'defence', name: 'training.focusDefence', desc: 'training.focusDefenceDesc' },
  { id: 'fitness', name: 'training.focusFitness', desc: 'training.focusFitnessDesc' },
  { id: 'kicking', name: 'training.focusKicking', desc: 'training.focusKickingDesc' },
]

/** the mark each focus wears on the board */
export const FOCUS_MARK: Record<TrainingFocus, string> = { balanced: 'scales', scrum: 'tight', lineout: 'target', attack: 'attack', defence: 'wall', fitness: 'gym', kicking: 'kicking' }

export const LOADS: { id: TrainLoad; name: string; desc: string }[] = [
  { id: 'light', name: 'training.loadLight', desc: 'training.loadLightDesc' },
  { id: 'normal', name: 'training.loadNormal', desc: 'training.loadNormalDesc' },
  { id: 'hard', name: 'training.loadHard', desc: 'training.loadHardDesc' },
]

