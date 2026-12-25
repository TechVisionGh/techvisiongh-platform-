import type { PrismaClient } from "@prisma/client";

/** The first two published lessons of every course become free previews; no other lesson is. */
export async function setFreeLessons(db: PrismaClient, count = 2) {
  const courses = await db.course.findMany({ select: { id: true, modules: { orderBy: { position: "asc" }, select: { lessons: { where: { published: true, body: { not: "" } }, orderBy: { position: "asc" }, select: { id: true } } } } } });
  for (const c of courses) {
    const ids = c.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const free = ids.slice(0, count);
    await db.courseLesson.updateMany({ where: { module: { courseId: c.id }, id: { notIn: free } }, data: { freePreview: false } });
    if (free.length) await db.courseLesson.updateMany({ where: { id: { in: free } }, data: { freePreview: true } });
  }
}
