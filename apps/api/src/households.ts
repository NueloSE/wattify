import { NotFoundException } from "@nestjs/common";
import { households, type Db } from "@wattify/db";
import { eq } from "drizzle-orm";

export async function householdOf(db: Db, userId: string) {
  const [household] = await db.select().from(households).where(eq(households.userId, userId));
  if (!household) throw new NotFoundException("No household for this account");
  return household;
}
