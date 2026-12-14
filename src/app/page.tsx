import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/session";

export default async function Root() {
  redirect((await getCurrentUser()) ? "/home" : "/login");
}
