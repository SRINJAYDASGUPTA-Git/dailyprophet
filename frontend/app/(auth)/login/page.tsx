import { AuthSplitShell } from "@/components/auth-split-shell";
import { LoginForm } from "@/components/login-form";
import {Metadata} from "next";

export const metadata: Metadata = {
    title: "Login",
    description:
        "Login to your account.",
};
export default function LoginPage() {
    return (
        <AuthSplitShell>
            <LoginForm />
        </AuthSplitShell>
    );
}