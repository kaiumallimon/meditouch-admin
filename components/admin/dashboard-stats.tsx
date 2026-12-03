"use client";

import {
  RiCoinsFill,
  RiGroupFill,
  RiStethoscopeFill,
  RiUserStarFill,
} from "@remixicon/react";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";

interface DashboardStatsProps {
  totalRevenue: number;
  totalAgents: number;
  totalUsers: number;
  totalDoctors: number;
}

export function DashboardStats({
  totalRevenue,
  totalAgents,
  totalUsers,
  totalDoctors,
}: DashboardStatsProps) {
  const stats: Stat[] = [
    {
      icon: RiCoinsFill,
      label: "Total Revenue (bKash)",
      value: `৳${totalRevenue.toLocaleString()}`,
      delta: "Live",
      deltaColor: "lime",
      tone: "purple",
      caption: "Completed bKash transactions",
    },
    {
      icon: RiUserStarFill,
      label: "Total Agents",
      value: totalAgents.toString(),
      delta: "Active",
      deltaColor: "neutral",
      tone: "orange",
      caption: "Field assistance agents",
    },
    {
      icon: RiGroupFill,
      label: "Total Users",
      value: totalUsers.toString(),
      delta: "Patients",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Registered patient accounts",
    },
    {
      icon: RiStethoscopeFill,
      label: "Total Doctors",
      value: totalDoctors.toString(),
      delta: "Verified",
      deltaColor: "neutral",
      tone: "blue",
      caption: "Registered medical specialists",
    },
  ];

  return <StatCards variant="footer" stats={stats} />;
}
