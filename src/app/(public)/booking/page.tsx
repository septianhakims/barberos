import { redirect } from "next/navigation";
import { BOOKING_HREF } from "@/components/public/nav-links";

export default function BookingIndexPage() {
  redirect(BOOKING_HREF);
}
