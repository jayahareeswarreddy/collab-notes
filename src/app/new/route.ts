import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { createNote } from "@/lib/server/db";
import { currentUser } from "@/lib/server/request";

export async function GET() {
  const user = await currentUser();
  const id = nanoid(10);
  createNote(id, user?.id ?? null);
  redirect(`/n/${id}`);
}
