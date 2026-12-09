import { auth } from "decentraland-gatsby/dist/entities/Auth/middleware"
import { withAuthProfile } from "decentraland-gatsby/dist/entities/Profile/middleware"
import RequestError from "decentraland-gatsby/dist/entities/Route/error"
import handle from "decentraland-gatsby/dist/entities/Route/handle"
import { withCors } from "decentraland-gatsby/dist/entities/Route/middleware"
import routes from "decentraland-gatsby/dist/entities/Route/routes"
import { NextFunction, Request, Response } from "express"

import {
  adminDeleteEvent,
  adminServiceProfile,
  createEventAdmin,
  patchEventAdmin,
} from "./admin"
import { createEvent } from "./createEvent"
import { deleteEvent } from "./deleteEvent"
import { getAttendingEventList } from "./getAttendingEventList"
import { getEvent, getEventWithOptions } from "./getEvent"
import { getEventList } from "./getEventList"
import { WithAdminBearer, adminBearer } from "./middleware/adminBearer"
import { updateEvent } from "./updateEvent"

type MaybeAdminRequest = Request & WithAdminBearer & { auth?: string }

function requireAuthOrAdmin(req: MaybeAdminRequest): void {
  if (!req.auth && !req.isAdminBearer) {
    throw new RequestError("Unauthorized", RequestError.Unauthorized)
  }
}

async function getEventRoute(req: MaybeAdminRequest) {
  if (req.isAdminBearer) {
    return getEventWithOptions(
      req as unknown as Parameters<typeof getEventWithOptions>[0],
      {
        includePending: true,
        includeRejected: true,
        profileForEvent: (event) => adminServiceProfile(event.user),
      }
    )
  }
  return getEvent(req as Parameters<typeof getEvent>[0])
}

async function getEventListRoute(req: MaybeAdminRequest) {
  if (req.isAdminBearer) {
    return getEventList(req as Parameters<typeof getEventList>[0], {
      admin: true,
    })
  }
  return getEventList(req as Parameters<typeof getEventList>[0])
}

async function createEventRoute(req: MaybeAdminRequest) {
  requireAuthOrAdmin(req)
  if (req.isAdminBearer) {
    return createEventAdmin(req as Parameters<typeof createEventAdmin>[0])
  }
  return createEvent(req as Parameters<typeof createEvent>[0])
}

async function patchEventRoute(req: MaybeAdminRequest) {
  requireAuthOrAdmin(req)
  if (req.isAdminBearer) {
    return patchEventAdmin(req as Parameters<typeof patchEventAdmin>[0])
  }
  return updateEvent(req as Parameters<typeof updateEvent>[0])
}

async function deleteEventRoute(req: MaybeAdminRequest) {
  requireAuthOrAdmin(req)
  if (req.isAdminBearer) {
    return adminDeleteEvent(req as Parameters<typeof adminDeleteEvent>[0])
  }
  return deleteEvent(req as Parameters<typeof deleteEvent>[0])
}

// `withAuthProfile` requires a signed user; skip it for admin-bearer requests.
const withProfile = withAuthProfile()
function withAuthProfileUnlessAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if ((req as MaybeAdminRequest).isAdminBearer) {
    return next()
  }
  return withProfile(req as any, res, next)
}

export default routes((router) => {
  const withAuth = auth()
  const withOptionalAuth = auth({ optional: true })
  const withPublicAccess = withCors({ cors: "*" })
  router.get(
    "/events",
    withPublicAccess,
    withOptionalAuth,
    adminBearer,
    handle(getEventListRoute as any)
  )
  router.post(
    "/events",
    withOptionalAuth,
    adminBearer,
    withAuthProfileUnlessAdmin,
    handle(createEventRoute as any)
  )
  router.post(
    "/events/search",
    withPublicAccess,
    withOptionalAuth,
    adminBearer,
    handle(getEventListRoute as any)
  )
  router.get(
    "/events/attending",
    withPublicAccess,
    withAuth,
    handle(getAttendingEventList)
  )
  router.get(
    "/events/:event_id",
    withPublicAccess,
    withOptionalAuth,
    adminBearer,
    handle(getEventRoute as any)
  )
  router.patch(
    "/events/:event_id",
    withOptionalAuth,
    adminBearer,
    handle(patchEventRoute as any)
  )
  router.delete(
    "/events/:event_id",
    withOptionalAuth,
    adminBearer,
    handle(deleteEventRoute as any)
  )
})
