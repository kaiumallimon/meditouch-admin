import { getAdminServerSession } from "@/core/rbac/guard";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const admin = await getAdminServerSession();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Administrator session &amp; platform configuration overview.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Admin Account</CardTitle>
          <CardDescription>
            Authenticated via Better Auth with strict web_admin RBAC.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Name</span>
            <span className="font-medium">{admin?.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{admin?.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Role</span>
            <Badge>{admin?.role}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Infrastructure Stack</CardTitle>
          <CardDescription>
            Configured via server-side environment variables (.env).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Database</span>
            <Badge variant="secondary">MongoDB</Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Authentication</span>
            <Badge variant="secondary">Better Auth (Cookie + Bearer)</Badge>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">CDN &amp; Media Storage</span>
            <Badge variant="secondary">Cloudflare R2</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
