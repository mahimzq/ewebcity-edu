/**
 * Drop-in replacement for the idb-keyval functions the app uses (get / set / del / keys).
 * Values live in the active school's own browser store and every write is synced to the server.
 */
export { kvGet as get, kvSet as set, kvDel as del, kvKeys as keys } from './sync';
