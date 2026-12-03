import { redirect } from "next/navigation";

export default function RegisterDoctorRedirectPage() {
  redirect("/doctors?register=1");
}
