/** CrmLeads::displayName */
import { str, truthy, type Row } from './ctx.js'
export const displayName = (l: Row): string => str(truthy(l.name) ? l.name : truthy(l.business_name) ? l.business_name : truthy(l.phone_raw) ? l.phone_raw : l.phone)
