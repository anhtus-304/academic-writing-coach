"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi, userApi } from "@/lib/api";
import {
  Globe,
  Sliders,
  LogOut,
  AlertTriangle,
  Trash2,
  Shield,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";

interface SettingsTabProps {
  userEmail: string;
}

export function SettingsTab({ userEmail }: SettingsTabProps) {
  const router = useRouter();
  const [defaultCitation, setDefaultCitation] = useState("apa7");
  const [defaultA4Mode, setDefaultA4Mode] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleSavePreferences = () => {
    toast.success("Đã lưu các tùy chọn cấu hình!");
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
      toast.success("Đã đăng xuất");
      router.push("/");
    } catch {
      toast.error("Có lỗi khi đăng xuất");
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmText !== userEmail) {
      toast.error("Email xác nhận không khớp.");
      return;
    }

    setDeleting(true);
    try {
      await userApi.deleteAccount();
      toast.success("Tài khoản của bạn đã được xóa.");
      router.push("/");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Có lỗi khi xóa tài khoản.";
      toast.error(msg);
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Preferences Section */}
      <div className="bg-white rounded-md border border-slate-200 p-6 md:p-8 space-y-6">
        <div>
          <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-slate-900" />
            Tùy chọn Môi trường Soạn thảo
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Cấu hình giao diện và tiêu chuẩn học thuật mặc định khi mở tài liệu mới.
          </p>
        </div>

        <div className="space-y-4 pt-2">
          {/* Default Citation Style */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-gray-100 gap-2">
            <div>
              <span className="text-sm font-semibold text-gray-800 block">
                Chuẩn trích dẫn mặc định
              </span>
              <span className="text-xs text-gray-500">
                Áp dụng cho mọi đề tài mới khi sinh mục tham khảo và dàn ý.
              </span>
            </div>
            <select
              value={defaultCitation}
              onChange={(e) => setDefaultCitation(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-500"
            >
              <option value="apa7">APA 7th Edition (Khoa học xã hội, kinh tế)</option>
              <option value="ieee">IEEE Format (Kỹ thuật, công nghệ, toán)</option>
              <option value="bgddt">Bộ GD&ĐT Việt Nam (Quy chuẩn truyền thống)</option>
            </select>
          </div>

          {/* Default A4 View */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div>
              <span className="text-sm font-semibold text-gray-800 block">
                Chế độ trang A4 Google Docs
              </span>
              <span className="text-xs text-gray-500">
                Tự động hiển thị các trang giấy A4 rời có khoảng cách và canh lề chuẩn NĐ 30/2020.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={defaultA4Mode}
                onChange={(e) => setDefaultA4Mode(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-slate-900"></div>
            </label>
          </div>

          {/* Language */}
          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-gray-800 block flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-gray-400" />
                Ngôn ngữ giao diện
              </span>
              <span className="text-xs text-gray-500">
                Ngôn ngữ hệ thống hiển thị và phản hồi từ AI Agents.
              </span>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
              Tiếng Việt (Mặc định)
            </span>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleSavePreferences}
            className="bg-slate-900 hover:bg-slate-800 active:scale-98 text-white px-5 py-2 rounded-md text-xs font-semibold transition cursor-pointer"
          >
            Lưu tùy chọn
          </button>
        </div>
      </div>

      {/* Account & Session Management */}
      <div className="bg-white rounded-md border border-slate-200 p-6 md:p-8 space-y-4">
        <div>
          <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-900" />
            Phiên đăng nhập & Bảo mật
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Quản lý quyền truy cập và phiên xác thực OAuth 2.0.
          </p>
        </div>

        <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-200/80">
          <div>
            <span className="text-xs font-semibold text-gray-800 block">Đăng xuất tài khoản</span>
            <span className="text-[11px] text-gray-500">
              Kết thúc phiên làm việc trên trình duyệt hiện tại.
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-xs font-semibold transition flex items-center gap-2 shadow-2xs cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>

      {/* Danger Zone: Account Deletion */}
      <div className="bg-white rounded-2xl border border-red-200 shadow-2xs p-6 md:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-red-100 text-red-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-red-900">Vùng nguy hiểm</h3>
            <p className="text-xs text-red-700 mt-0.5">
              Hành động này không thể hoàn tác. Mọi đề tài, dàn ý và tài liệu tra cứu sẽ bị xóa vĩnh viễn khỏi máy chủ.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={() => setShowDeleteModal(true)}
            className="bg-red-600 hover:bg-red-700 active:scale-98 text-white px-5 py-2 rounded-xl text-xs font-semibold transition shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa tài khoản vĩnh viễn</span>
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h4 className="text-base font-bold text-gray-900">Xác nhận xóa tài khoản</h4>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Bạn có chắc chắn muốn xóa tài khoản này không? Để xác nhận, vui lòng nhập chính xác email của bạn:
            </p>

            <div className="bg-gray-100 p-2 rounded-lg font-mono text-xs text-gray-800 text-center select-all">
              {userEmail}
            </div>

            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Nhập email vào đây để xác nhận..."
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-red-500/20 focus:border-red-600"
            />

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setConfirmText("");
                }}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={confirmText !== userEmail || deleting}
                className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 transition"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xóa vĩnh viễn</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
