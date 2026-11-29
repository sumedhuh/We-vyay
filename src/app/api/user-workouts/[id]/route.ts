import { NextRequest, NextResponse } from "next/server";
import { db, isDbAvailable } from "@/db";
import { mockStore } from "@/db/mock-store";
import { userWorkouts, type ExerciseRow } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { validateWorkoutUpdate } from "@/lib/schemas/profile";

export const dynamic = "force-dynamic";

/** PATCH /api/user-workouts/[id]?userId=xxx */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const validated = validateWorkoutUpdate(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const mockUpdates = {
    ...(validated.value.title !== undefined ? { title: validated.value.title } : {}),
    ...(validated.value.description !== undefined ? { description: validated.value.description } : {}),
    ...(validated.value.isPublished !== undefined ? { isPublished: validated.value.isPublished } : {}),
    ...(validated.value.exercises !== undefined ? { exercises: validated.value.exercises as ExerciseRow[] } : {}),
  };

  if (!isDbAvailable) {
    const updated = mockStore.updateUserWorkout(id, userId, mockUpdates);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(updated);
  }

  try {
    const updates: Partial<typeof userWorkouts.$inferInsert> = {
      updatedAt: new Date().toISOString(),
      ...mockUpdates,
    };

    const [row] = await db
      .update(userWorkouts)
      .set(updates)
      .where(and(eq(userWorkouts.id, id), eq(userWorkouts.userId, userId)))
      .returning();

    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(row);
  } catch (error: unknown) {
    console.error("[api/user-workouts/[id]] PATCH failed, falling back to mock store:", error);
    const updated = mockStore.updateUserWorkout(id, userId, mockUpdates);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(updated);
  }
}

/** DELETE /api/user-workouts/[id]?userId=xxx */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  if (!isDbAvailable) {
    const ok = mockStore.deleteUserWorkout(id, userId);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  try {
    await db
      .delete(userWorkouts)
      .where(and(eq(userWorkouts.id, id), eq(userWorkouts.userId, userId)));

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    console.error("[api/user-workouts/[id]] DELETE failed, falling back to mock store:", error);
    const ok = mockStore.deleteUserWorkout(id, userId);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  }
}
