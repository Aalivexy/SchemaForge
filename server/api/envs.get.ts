import { getAppConfig } from '~~/server/utils/config'
import { requireRegularUser } from '~~/server/utils/guards'
import { listUserEnvironments } from '~~/server/utils/oracle'

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event)

  return {
    maxPerUser: getAppConfig().environment.maxPerUser,
    environments: await listUserEnvironments(user.id)
  }
})
