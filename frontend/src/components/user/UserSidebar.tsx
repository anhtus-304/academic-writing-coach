"use client";

import React from "react";
import { User, Activity, Settings, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type UserTabType = "profile" | "ai-log" | "settings";

interface UserSidebarProps {
  activeTab: UserTabType;
  onTabChange: (tab: UserTabType) => void;
}

export function UserSidebar({ activeTab, onTabChange }: UserSidebarProps) {
  const tabs: Array<{
    id: UserTabType;
    label: string;
    description: string;
    icon: typeof User;
    badge?: string;
  }> = [
    {
      id: "profile",
      label: "Hồ sơ cá nhân",
      description: "Thông tin cơ bản & trường viện",
      icon: User,
    },
    {
      id: "ai-log",
      label: "Nhật ký Sử dụng AI",
      description: "Minh bạch chi tiêu token & agent",
      icon: Activity,
    },
    {
      id: "settings",
      label: "Cài đặt tài khoản",
      description: "Tùy chọn & bảo mật",
      icon: Settings,
    },
  ];

  return (
    <aside className="w-full md:w-72 shrink-0 space-y-2">
      <div className="bg-white rounded-md border border-slate-200 p-3 space-y-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "w-full flex items-center justify-between p-3 rounded-md text-left transition-all duration-150 group",
                isActive
                  ? "bg-slate-900 text-white font-medium"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    "w-8 h-8 rounded-md flex items-center justify-center transition-colors",
                    isActive
                      ? "bg-slate-800 text-white"
                      : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-900"
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight truncate flex items-center gap-2">
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {tab.description}
                  </div>
                </div>
              </div>
              <ChevronRight
                className={cn(
                  "w-4 h-4 transition-transform group-hover:translate-x-0.5",
                  isActive ? "text-white" : "opacity-0 group-hover:opacity-100 text-slate-400"
                )}
              />
            </button>
          );
        })}
      </div>
    </aside>
  );
}
