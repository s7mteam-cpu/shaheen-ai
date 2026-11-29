import { redirect } from "next/navigation";

/** The old start screen of the app. The app now opens straight on the home page (a visitor browses first, and signs in when he presses something).
 *  Kept only so an installed app that still points here lands in the right place. */
export default function Welcome() {
  redirect("/app");
}
