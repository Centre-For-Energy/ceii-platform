import { read, type Snapshot, type SourceStatus } from './engine'
import { ALL_SOURCES, crude, eiaIntl, eiaWeekly, fuel, fx, fxHistory, news, solar, worldbank } from './sources'
import { ember, equities, fred, retailFuel } from './extra'
import { entsoe } from './entsoe'
import { events } from './events'
import { finance } from './finance'

export type { Snapshot, SourceStatus }
export { ALL_SOURCES }

export const getNews = () => read(news)
export const getFx = () => read(fx)
export const getFxHistory = () => read(fxHistory)
export const getSolar = () => read(solar)
export const getCrude = () => read(crude)
export const getFuel = () => read(fuel)
export const getIndicators = () => read(worldbank)
export const getWeekly = () => read(eiaWeekly)
export const getIntl = () => read(eiaIntl)
export const getEmber = () => read(ember)
export const getFred = () => read(fred)
export const getEquities = () => read(equities)
export const getRetailFuel = () => read(retailFuel)
export const getEntsoe = () => read(entsoe)
export const getEvents = () => read(events)
export const getFinance = () => read(finance)

/** Status of every source without blocking on cold ones for long. */
export async function getAllStatus() {
  return Promise.all(ALL_SOURCES.map((s) => read(s as Parameters<typeof read>[0])))
}

export const STATUS_LABEL: Record<SourceStatus, string> = {
  live: 'Current',
  stale: 'Last known',
  unavailable: 'Unavailable',
  'not-configured': 'Not connected',
}
