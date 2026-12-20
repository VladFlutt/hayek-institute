import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import { unstable_cache } from 'next/cache'
import type { Locale } from '@/i18n/dict'
import { getPayloadClient } from './server'

// Only public metadata may be shared. Read access, progress and lesson bodies per request.
export const getCatalog = unstable_cache(
  async (locale: Locale) => {
    const payload = await getPayloadClient()
    const [levels, courses, totals] = await Promise.all([
      payload.find({
        collection: 'levels', locale, sort: 'order', limit: 20, depth: 1, overrideAccess: false,
      }),
      payload.find({
        collection: 'courses', locale, sort: 'order', limit: 100, depth: 1, overrideAccess: false,
        select: { title: true, slug: true, tagline: true, level: true, year: true, cover: true },
      }),
      payload.db.drizzle.execute<{ course_id: number; total: number }>(sql`
        SELECT course_id, count(*)::int AS total
        FROM lessons WHERE _status = 'published' GROUP BY course_id
      `),
    ])
    const counts = Object.fromEntries(totals.rows.map(({ course_id, total }) => [course_id, total]))
    return { levels, courses, counts }
  },
  ['public-catalog-v1'],
  { revalidate: 60 },
)

export const getLessonNavigation = unstable_cache(
  async (locale: Locale, courseId: number) => {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'lessons', locale, overrideAccess: false,
      where: { course: { equals: courseId } },
      sort: 'order', limit: 300, depth: 0,
      select: { title: true, slug: true },
    })
    return docs
  },
  ['public-lesson-navigation-v1'],
  { revalidate: 60 },
)
