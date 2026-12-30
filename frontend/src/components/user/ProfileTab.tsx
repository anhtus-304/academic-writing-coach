"use client";

import React, { useState, useEffect } from "react";
import { UserProfileFull, userApi } from "@/lib/api";
import { BetaQuotaBadge } from "@/components/BetaQuotaBadge";
import { User, Mail, Phone, GraduationCap, Building2, Hash, FileText, CheckCircle2, Save, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

interface ProfileTabProps {
  user: UserProfileFull;
  onUserUpdated: (updatedUser: UserProfileFull) => void;
}

export function ProfileTab({ user, onUserUpdated }: ProfileTabProps) {
  const [formData, setFormData] = useState({
    display_name: user.display_name || user.name || "",
    phone: user.phone || "",
    university: user.university || "",
    faculty: user.faculty || "",
    student_id: user.student_id || "",
    bio: user.bio || "",
  });

  const [saving, setSaving] = useState(false);

  

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await userApi.updateProfile(formData);
      onUserUpdated(updated);
      toast.success("Đã lưu cập nhật thông tin thành công!");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Có lỗi xảy ra khi lưu thông tin.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  const formattedDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString("vi-VN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Gần đây";

  return (
    <div className="bg-white rounded-md border border-slate-200 p-6 md:p-8 space-y-8">
      {/* Header Profile Summary */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-gray-100 gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar_url}
                alt={user.display_name || "User Avatar"}
                className="w-20 h-20 rounded-full object-cover border-2 border-slate-200"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-2xl border-2 border-slate-200">
                {getInitials(user.display_name || user.name)}
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full p-1 text-white border-2 border-white" title="Tài khoản đã xác thực">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              {user.display_name || user.name || "Nhà nghiên cứu"}
            </h2>
            <p className="text-sm text-gray-500">{user.email}</p>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
              <span>Tham gia từ {formattedDate}</span>
              <span>•</span>
              <BetaQuotaBadge
                used={user.mvp_usage_count}
                limit={user.mvp_usage_limit}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-1">Thông tin cá nhân</h3>
          <p className="text-xs text-gray-500 mb-4">
            Thông tin này được sử dụng để cá nhân hóa đề tài nghiên cứu và mẫu bìa luận văn chuẩn.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-gray-400" />
                Họ và tên hiển thị
              </label>
              <input
                type="text"
                name="display_name"
                value={formData.display_name}
                onChange={handleChange}
                placeholder="Nguyễn Văn A"
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
              />
            </div>

            {/* Email (Read-only) */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-gray-400" />
                Email tài khoản
              </label>
              <input
                type="email"
                value={user.email}
                disabled
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>

            {/* Phone Number */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-gray-400" />
                Số điện thoại liên hệ
              </label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="0912 345 678"
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
              />
            </div>

            {/* Student ID */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-gray-400" />
                Mã sinh viên / Học viên
              </label>
              <input
                type="text"
                name="student_id"
                value={formData.student_id}
                onChange={handleChange}
                placeholder="VD: 20210001"
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
              />
            </div>
          </div>
        </div>

        {/* Academic Details */}
        <div className="pt-4 border-t border-gray-100">
          <h3 className="text-base font-semibold text-gray-900 mb-1">Cơ sở đào tạo & Chuyên ngành</h3>
          <p className="text-xs text-gray-500 mb-4">
            Giúp AI áp dụng đúng định dạng trích dẫn và cấu trúc chương của trường bạn.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* University */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-gray-400" />
                Trường Đại học / Học viện
              </label>
              <input
                type="text"
                name="university"
                value={formData.university}
                onChange={handleChange}
                placeholder="VD: ĐH Bách Khoa, ĐH Kinh tế Quốc dân..."
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
              />
            </div>

            {/* Faculty / Major */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-gray-400" />
                Khoa / Bộ môn / Ngành học
              </label>
              <input
                type="text"
                name="faculty"
                value={formData.faculty}
                onChange={handleChange}
                placeholder="VD: Khoa Công nghệ Thông tin..."
                className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
              />
            </div>
          </div>
        </div>

        {/* Bio / Research Goals */}
        <div className="pt-4 border-t border-gray-100">
          <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-gray-400" />
            Giới thiệu & Hướng nghiên cứu quan tâm
          </label>
          <textarea
            name="bio"
            rows={3}
            value={formData.bio}
            onChange={handleChange}
            placeholder="Chia sẻ ngắn gọn về lĩnh vực nghiên cứu, mục tiêu luận văn hoặc phong cách viết học thuật của bạn..."
            className="w-full text-sm px-3.5 py-2.5 rounded-md border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-slate-500 focus:border-slate-500 transition"
          />
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={saving}
            className="bg-slate-900 hover:bg-slate-800 active:scale-98 text-white px-6 py-2.5 rounded-md text-sm font-semibold transition flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Lưu thay đổi</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
