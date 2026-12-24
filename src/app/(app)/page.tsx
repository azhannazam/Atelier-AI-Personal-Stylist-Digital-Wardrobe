import { TodayView } from "@/components/today-view";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "Today's Outfit" };

export default async function HomePage() {
  const user = await requireUser();
  return <TodayView name={user.name} />;
}
