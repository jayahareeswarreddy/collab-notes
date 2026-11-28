import { authProviders, currentUser, json } from "@/lib/server/request";

export async function GET() {
  return json({ user: await currentUser(), providers: authProviders() });
}
