import { NextRequest, NextResponse } from "next/server";
import { db, isDbAvailable } from "@/db";
import { mockStore } from "@/db/mock-store";
import { profiles, userWorkouts, type ExerciseRow } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import { validateWorkoutCreate } from "@/lib/schemas/profile";

export const dynamic = "force-dynamic";

/** GET /api/user-workouts?userId=xxx[&published=true] */
export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });
  const publishedOnly = req.nextUrl.searchParams.get("published") === "true";

  if (!isDbAvailable) {
    return NextResponse.json(mockStore.getUserWorkouts(userId, publishedOnly));
  }

  try {
    // Ensure profile exists first (backward compat)
    const existing = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    if (existing.length === 0) {
      await db.insert(profiles).values({ userId }).onConflictDoNothing();
    }

    const conditions = publishedOnly
      ? and(eq(userWorkouts.userId, userId), eq(userWorkouts.isPublished, true))
      : eq(userWorkouts.userId, userId);

    const rows = await db
      .select()
      .from(userWorkouts)
      .where(conditions)
      .orderBy(desc(userWorkouts.createdAt));

    return NextResponse.json(rows);
  } catch (error: unknown) {
    console.error("[api/user-workouts] GET failed, falling back to mock store:", error);
    return NextResponse.json(mockStore.getUserWorkouts(userId, publishedOnly));
  }
}

/** POST /api/user-workouts?userId=xxx — create a new custom workout */
export async function POST(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const validated = validateWorkoutCreate(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const { title, description = "", isPublished = false, exercises = [] } = validated.value;
  const typedExercises = exercises as ExerciseRow[];

  if (!isDbAvailable) {
    return NextResponse.json(
      mockStore.addUserWorkout({ userId, title, description, isPublished, exercises: typedExercises }),
      { status: 201 },
    );
  }

  try {
    // Ensure profile exists
    await db.insert(profiles).values({ userId }).onConflictDoNothing();

    const [row] = await db
      .insert(userWorkouts)
      .values({ userId, title, description, isPublished, exercises: typedExercises })
      .returning();

    return NextResponse.json(row, { status: 201 });
  } catch (error: unknown) {
    console.error("[api/user-workouts] POST failed, falling back to mock store:", error);
    return NextResponse.json(
      mockStore.addUserWorkout({ userId, title, description, isPublished, exercises: typedExercises }),
      { status: 201 },
    );
  }
}
