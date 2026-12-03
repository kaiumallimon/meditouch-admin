import { redirect } from "next/navigation";

export default function AddNurseRedirectPage() {
  redirect("/nurses?register=1");
}
