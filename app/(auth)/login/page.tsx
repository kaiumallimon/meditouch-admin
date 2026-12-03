"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          panel: "web_admin",
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: { code?: string; message?: string };
      };

      if (!res.ok || !json.success) {
        setErrorMsg(
          json.error?.message || "Invalid credentials or unauthorized role."
        );
        return;
      }

      toast.success("Welcome back to MediTouch Admin");
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#5C05AE]/15 via-background to-[#FF9500]/10 p-6">
      <Card className="w-full max-w-[440px] shadow-2xl border-primary/20 [--card-spacing:--spacing(6)]">
        <CardHeader className="space-y-3 text-center pb-2">
          <div className="mx-auto flex flex-col items-center justify-center gap-2 py-1">
            <Image
              src="/images/meditouch-standalone-logo.svg"
              alt="MediTouch Logo"
              width={56}
              height={56}
              className="object-contain"
              priority
            />
            <span className="font-heading text-xl font-bold tracking-tight text-foreground">
              MediTouch
            </span>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-primary">
            Admin Portal
          </CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            Restricted to authorized MediTouch administrators. Patient and
            doctor accounts are forbidden on this portal.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-2">
          {errorMsg && (
            <Alert variant="destructive" className="mb-5">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Access Denied</AlertTitle>
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Admin Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@meditouch.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="h-10 px-3"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="h-10 px-3"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full h-10 mt-2 font-semibold"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Sign In to Admin
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
