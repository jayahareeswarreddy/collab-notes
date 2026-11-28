import { redirect } from "next/navigation";
import { nanoid } from "nanoid";

export function GET() {
  redirect(`/n/${nanoid(10)}`);
}
