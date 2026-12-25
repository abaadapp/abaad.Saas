/** T5F — مسارات نقل المخزون بين الفروع (الطريقة والمسار وقيوده من المانيفست) */
import { registerFromManifest } from '../app/manifest/register.js'

const T = () => import('../app/t5f/controller.js')
registerFromManifest({
  'admin.inventory.transfers': [T, 'transfersIndex'],
  'admin.inventory.transfers.products': [T, 'transfersProducts'],
  'admin.inventory.transfers.store': [T, 'transfersStore'],
  'admin.inventory.transfers.show': [T, 'transfersShow'],
  'admin.inventory.transfers.approve': [T, 'transfersApprove'],
  'admin.inventory.transfers.reject': [T, 'transfersReject'],
  'admin.inventory.transfers.prepare': [T, 'transfersPrepare'],
  'admin.inventory.transfers.dispatch': [T, 'transfersDispatch'],
  'admin.inventory.transfers.receive': [T, 'transfersReceive'],
  'admin.inventory.transfers.resolve': [T, 'transfersResolve'],
  'admin.inventory.transfers.cancel': [T, 'transfersCancel'],
  'admin.inventory.supply': [T, 'supplyIndex'],
  'admin.inventory.supply.store': [T, 'supplyStore'],
  'admin.inventory.supply.show': [T, 'supplyShow'],
  'admin.inventory.supply.approve': [T, 'supplyApprove'],
  'admin.inventory.supply.reject': [T, 'supplyReject'],
  'admin.inventory.supply.cancel': [T, 'supplyCancel'],
})
