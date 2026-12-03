import Link from "next/link";
import {
  DollarSign,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  Users,
  Clock,
} from "lucide-react";
import { AnalyticsService } from "@/modules/analytics/analytics.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RevenueChart } from "@/components/admin/revenue-chart";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  let summary = {
    totalRevenue: 0,
    totalAgents: 0,
    totalUsers: 0,
    totalDoctors: 0,
    pendingEmergencies: 0,
    pendingOrders: 0,
    dailyRevenue: [] as { date: string; revenue: number }[],
  };
  let dbError: string | null = null;

  try {
    summary = await new AnalyticsService().getDashboardSummary();
  } catch (err) {
    dbError =
      err instanceof Error ? err.message : "Failed to connect to MongoDB";
  }

  const kpis = [
    {
      title: "Total Revenue (bKash)",
      value: `৳${summary.totalRevenue.toLocaleString()}`,
      icon: DollarSign,
      color: "text-primary",
    },
    {
      title: "Total Agents",
      value: summary.totalAgents.toString(),
      icon: UserCheck,
      color: "text-amber-500",
    },
    {
      title: "Total Users",
      value: summary.totalUsers.toString(),
      icon: Users,
      color: "text-emerald-600",
    },
    {
      title: "Total Doctors",
      value: summary.totalDoctors.toString(),
      icon: Stethoscope,
      color: "text-blue-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-sm text-muted-foreground">
          Real-time operations, revenue, and staff metrics across MediTouch.
        </p>
      </div>

      {dbError && (
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Database Connection Issue</AlertTitle>
          <AlertDescription>{dbError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {kpi.title}
              </CardTitle>
              <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{kpi.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-destructive/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Emergency Requests
            </CardTitle>
            <ShieldAlert className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-bold">
              {summary.pendingEmergencies}
            </span>
            <Button variant="outline" size="sm" render={<Link href="/emergency" />}>
              View Emergencies
            </Button>
          </CardContent>
        </Card>

        <Card className="border-amber-500/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Pharmacy Orders
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-bold">{summary.pendingOrders}</span>
            <Button variant="outline" size="sm" render={<Link href="/orders" />}>
              Manage Orders
            </Button>
          </CardContent>
        </Card>
      </div>

      <RevenueChart data={summary.dailyRevenue} />
    </div>
  );
}
