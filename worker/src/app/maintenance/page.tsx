import { SoonScreen } from "../app/soon/SoonScreen";

export const metadata = { title: "شاهين — قريباً", robots: { index: false, follow: false } };

/** Shown to every visitor (except the admin team) while «وضع الصيانة» is on: logo, name, «قريباً» and a «notify me» phone form. */
export default function Maintenance() {
  return <SoonScreen />;
}
