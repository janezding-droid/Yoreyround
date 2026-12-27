export type Key = "A" | "Q" | "E" | "R";
export interface Skill {
  name: string;
  desc: string;
}
export interface Agent {
  id: string;
  name: string;
  title: string;
  weapon: string;
  colors: string[];
  faction: string;
  hp: number;
  speed: number;
  height: number;
  passive: Skill;
  skills: Record<Key, Skill>;
}
export interface ActionValue {
  av: number;
  speed: number;
}
export interface CustomState {
  gauge: string;
  phase: string;
  counters: Record<string, number>;
  stars: string[];
  last?: Key;
}
export interface Unit extends ActionValue {
  customState: CustomState;
  id: number;
  side: number;
  slot: number;
  a: Agent;
  name: string;
  hp: number;
  max: number;
  shield: number;
  energy: number;
  s: Record<string, number>;
  v: Record<string, number>;
  damage: number;
  heal: number;
  taken: number;
}
export interface Construct extends ActionValue {
  tags: ("blocking" | "destructible" | "trap")[];
  lane: number;
  gap?: number;
  id: number;
  side: number;
  owner: Unit;
  name: string;
  hp: number;
  max: number;
  life: number;
  slot: number;
}
export type Target = Unit | Construct;
export interface Command {
  reaction?: "收盾" | "引爆" | "換影" | "返身" | "追斧";
  slot?: number;
  direction?: 1 | -1;
  picks?: number[];
  structure?: number;
  option?: boolean;
  step?: number;
  actor: number;
  key: Key;
  target: number;
}
export type CommandLog = Command[];
export interface BattleEvent {
  turn: number;
  kind: string;
  actor: number;
  target: number;
  value: number;
  text: string;
}
export interface ReplayLog {
  seed: number;
  teams: string[];
  commands: CommandLog;
  events: BattleEvent[];
}
