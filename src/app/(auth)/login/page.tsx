import { getLang } from "@/lib/server/lang";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { SessionKeeper } from "@/components/app/SessionKeeper";
export async function generateMetadata() { return { title: (await getLang()) === "en" ? "Sign in" : "تسجيل الدخول" }; }
export default function Page() { return <><SessionKeeper mode="restore" /><Suspense><LoginForm /></Suspense></>; }
