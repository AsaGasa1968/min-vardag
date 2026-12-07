export type Priority = 1 | 2 | 3 | 4 | 5

export type Recurrence =
  | { kind: 'none' }
  | { kind: 'daily' }
  | { kind: 'weekly' }
  | { kind: 'biweekly' }
  | { kind: 'monthly' }
  | { kind: 'weekdays'; days: number[] } // 0 = måndag … 6 = söndag
  | { kind: 'interval'; days: number }

export interface Deadline {
  date: string // YYYY-MM-DD
  time?: string // HH:MM, bara om tiden är viktig
}

export interface Step {
  id: string
  text: string
  detail?: string
  waitMinutes?: number
  reminderText?: string // t.ex. "Nu är det dags att hänga tvätten"
  alarm?: boolean // larm med ljud när väntetiden är slut (t.ex. ta ut tvätten)
}

export interface Activity {
  id: string
  name: string
  category: string
  person: string
  priority: Priority
  minutes: number
  startDate: string // tidigast / första gången
  time?: string // klockslag, krävs för prioritet 1
  notes?: boolean // visa anteckningsfält (t.ex. vad man ska ta upp på terapin); saknas: på för kategorin Terapi
  icon?: string // symbol (emoji); saknas den gissar appen en utifrån namnet
  recurrence: Recurrence
  deadline?: Deadline
  steps: Step[]
  paused?: boolean
}

export type InstanceStatus = 'open' | 'done' | 'missed' | 'removed'

export interface Instance {
  id: string
  activityId: string
  date: string // dagen den tidigast får göras
  deadline?: Deadline
  status: InstanceStatus
  moves: number
  notBefore?: string
  pinnedDay?: string // "Gör den idag" eller "Planera in den"
  plannedDate?: string
  doneSteps: string[]
  timers: Record<string, string> // stepId -> ISO-tid när väntan är slut
  withOrder?: number // ordning inne i rutan
  withId?: string // görs tillsammans med en annan uppgift samma dag (visas i dess ruta)
  alarmsOff?: string[] // steg vars larm har stängts av
  note?: string // anteckning för just det här tillfället
  time?: string // klockslag just den här dagen (när man dragit uppgiften till en ny plats)
  doneAt?: string
  notTodayAt?: string
}

export interface Settings {
  dailyMinutes?: number // används inte längre
  dayStart?: string // HH:MM, när dagen börjar
  dayEnd?: string // HH:MM, när dagen slutar
  migrations?: string[]
  translations?: Partial<Record<'en' | 'de' | 'es', Record<string, string>>> // egna rättade översättningar: svensk text -> översättning
  pin?: string
  categories: string[]
  people: string[]
}

export interface State {
  activities: Activity[]
  instances: Instance[]
  settings: Settings
}
