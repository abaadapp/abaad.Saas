import { world, id } from './world.mjs'
const t = Date.now(); await world([], async () => { console.log(Date.now() - t, 'ms', JSON.stringify(id)) })
