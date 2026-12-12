/**
 * THE MENU KIT (2.0). Every shared part a menu screen is built from; the
 * guide is docs/2.0-menu-kit.md.
 *
 * Import from '../kit/index' (the folder): a bare '../kit' is src/ui/kit.ts,
 * the match screen's kit colours, which was here first.
 */
export { Help, type HelpProps } from './Help'
export { Sheet, Section, Sec, type SectionProps } from './Sheet'
export { Figure, FigureRow, StatGrid, type FigureProps, type FigureRowProps, type FigureTone } from './Figure'
export { Reading, ReadingRow, Ring, RingRow, Bar, Strip, RatingStrip, Pips, Meter, Timeline, type Tone, type ReadingProps, type BarProps, type StripItem, type TimelinePoint } from './Gauges'
export { Tag, TagRow, Code, PlayerRow, DiscRow, CrestRow, type TagItem, type TagTone, type PlayerItem, type DiscItem, type CrestItem } from './Rows'
export { SceneHeader, type SceneHeaderProps, type SceneFact } from './SceneHeader'
export { Tabs, Notes, Band } from './Extras'
export { StepMeter, StepGrid, Choices, Line, HalfPitch, pitchAt, ROLE_SPOTS, PITCH_LINES, DotMeter, RadioRow, type StepMeterProps } from './Lines'
