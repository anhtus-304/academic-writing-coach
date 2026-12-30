"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { userApi, UserProfileFull } from "@/lib/api";
import { UserSidebar, UserTabType } from "@/components/user/UserSidebar";
import { ProfileTab } from "@/components/user/ProfileTab";
import { AIUseLogTab } from "@/components/user/AIUseLogTab";
import { SettingsTab } from "@/components/user/SettingsTab";
import { BetaQuotaBadge } from "@/components/BetaQuotaBadge";
import {
  ArrowLeft,
  GraduationCap,
  LayoutDashboard,
} from "lucide-react";
import { Toaster } from "react-hot-toast";

function UserProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const initialTab: UserTabType =
    rawTab === "ai-log" || rawTab === "settings" ? rawTab : "profile";

  const [activeTab, setActiveTab] = useState<UserTabType>(initialTab);
  const [user, setUser] = useState<UserProfileFull | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      setLoading(true);
      try {
        const data = await userApi.getProfile();
        setUser(data);
      } catch {
        // If not authenticated or error, redirect to signin
        router.push("/auth/signin");
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [router]);

  const handleTabChange = (tab: UserTabType) => {
    setActiveTab(tab);
    // Update URL query param without full page reload
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", url.toString());
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-gray-800 flex flex-col antialiased">
      <Toaster position="bottom-right" reverseOrder={false} />

      {/* Top Header Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-gray-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition shadow-2xs"
              title="Quay lại Bảng điều khiển"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-slate-900 flex items-center justify-center text-white">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-gray-900 text-sm sm:text-base leading-tight block">
                  Agentic Writer
                </span>
                <span className="text-[10px] text-slate-700 font-semibold uppercase tracking-wider block">
                  Cài đặt tài khoản
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <BetaQuotaBadge
                used={user.mvp_usage_count}
                limit={user.mvp_usage_limit}
              />
            )}

            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-gray-700 transition flex items-center gap-1.5"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-gray-500" />
              <span className="hidden sm:inline">Bảng điều khiển</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {/* Banner Title */}
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Quản Lý Tài Khoản & Trung Tâm AI
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Theo dõi minh bạch nhật ký sử dụng AI, hạn mức Beta, thông tin học thuật và tùy chọn hệ thống.
          </p>
        </div>

        {loading ? (
          <div className="py-24 text-center">
            <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm font-medium text-gray-500">Đang tải thông tin tài khoản...</p>
          </div>
        ) : !user ? (
          <div className="py-24 text-center">
            <p className="text-sm text-gray-500">Không tìm thấy thông tin tài khoản.</p>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row items-start gap-6">
            {/* Left Column: Sidebar */}
            <UserSidebar
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />

            {/* Right Column: Tab Content */}
            <div className="flex-1 w-full min-w-0">
              {activeTab === "profile" && (
                <ProfileTab
                  user={user}
                  onUserUpdated={(updated) => setUser(updated)}
                />
              )}

              {activeTab === "ai-log" && <AIUseLogTab />}

              {activeTab === "settings" && (
                <SettingsTab userEmail={user.email} />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function UserProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <UserProfileContent />
    </Suspense>
  );
}
