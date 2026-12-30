"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authApi, projectApi, clearAuthToken, UserProfile, ProjectData } from "@/lib/api";
import { Pencil, Trash2 } from "lucide-react";
import { BetaQuotaBadge } from "@/components/BetaQuotaBadge";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // New Project Form state
  const [topic, setTopic] = useState("");
  const [documentType, setDocumentType] = useState<"tieu_luan" | "khoa_luan" | "luan_van">("tieu_luan");
  const [field, setField] = useState("");
  const [university, setUniversity] = useState("");
  const [citationStyle, setCitationStyle] = useState<"apa7" | "ieee" | "bgddt">("apa7");
  const [additionalRequirements, setAdditionalRequirements] = useState("");

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const me = await authApi.getMe();
        setUser(me);

        const projectList = await projectApi.list().catch(() => []);
        setProjects(projectList);
      } catch {
        router.replace("/auth/signin");
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [router]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      clearAuthToken();
    }
    router.push("/auth/signin");
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setModalError("Vui lòng nhập tên đề tài nghiên cứu");
      return;
    }

    setCreating(true);
    setModalError(null);

    try {
      const newProj = await projectApi.create({
        topic: topic.trim(),
        document_type: documentType,
        field: field.trim() || undefined,
        university: university.trim() || undefined,
        citation_style: citationStyle,
        additional_requirements: additionalRequirements.trim() || undefined,
      });

      setIsModalOpen(false);
      router.push(`/workspace?projectId=${newProj.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Không thể tạo dự án. Hãy thử lại.";
      setModalError(msg);
      setCreating(false);
    }
  };

  const handleDeleteProject = async (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Bạn có chắc chắn muốn xóa dự án này?")) return;
    try {
      await projectApi.delete(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Xóa thất bại";
      alert("Xóa thất bại: " + msg);
    }
  };

  const handleEditProjectTopic = async (proj: ProjectData, e: React.MouseEvent) => {
    e.stopPropagation();
    const newTopic = window.prompt("Nhập tên mới cho đề tài:", proj.topic);
    if (!newTopic || !newTopic.trim() || newTopic.trim() === proj.topic) return;
    try {
      const updated = await projectApi.update(proj.id, { topic: newTopic.trim() });
      setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, topic: updated.topic } : p)));
    } catch (err: unknown) {
      alert("Đổi tên đề tài thất bại: " + (err instanceof Error ? err.message : ""));
    }
  };

  const getDocTypeBadge = (type: string) => {
    switch (type) {
      case "khoa_luan":
        return <span className="bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium px-2 py-0.5 rounded">Khóa luận</span>;
      case "luan_van":
        return <span className="bg-slate-100 text-slate-900 border border-slate-300 text-xs font-semibold px-2 py-0.5 rounded">Luận văn</span>;
      default:
        return <span className="bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium px-2 py-0.5 rounded">Tiểu luận</span>;
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col font-sans text-slate-800">
      {/* Top Navigation */}
      <header className="bg-white h-16 border-b border-slate-200 flex items-center justify-between px-6 sm:px-8 sticky top-0 z-30">
        <div className="flex items-center space-x-3">
          <Link href="/" className="flex items-center space-x-2.5">
            <div className="w-8 h-8 bg-slate-900 rounded-md flex items-center justify-center text-white">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path>
              </svg>
            </div>
            <span className="font-semibold text-base text-slate-900 tracking-tight">AI Academic Coach</span>
          </Link>
        </div>

        <div className="flex items-center space-x-4">
          <BetaQuotaBadge used={user?.mvp_usage_count} limit={user?.mvp_usage_limit} />
          <Link
            href="/user/profile"
            className="flex items-center space-x-3 border-l border-slate-200 pl-4 hover:opacity-90 transition-opacity group cursor-pointer"
            title="Xem hồ sơ & Trung tâm AI"
          >
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900 group-hover:text-slate-700 transition">
                {user?.name || "Người dùng"}
              </div>
              <div className="text-[11px] text-slate-500">{user?.email || "student@edu.vn"}</div>
            </div>
            <div className="w-8 h-8 bg-slate-900 rounded-md flex items-center justify-center text-white font-medium text-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>
          </Link>
          <button
            onClick={handleLogout}
            title="Đăng xuất"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-md hover:bg-slate-100 transition"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 sm:p-8 max-w-6xl mx-auto w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Dự án nghiên cứu của bạn</h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1">Quản lý tiểu luận, khóa luận và luận văn đang thực hiện cùng AI Coach.</p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-md text-xs sm:text-sm font-medium shadow-none flex items-center justify-center transition-colors"
          >
            <span className="mr-1.5 text-base leading-none">+</span> Tạo dự án mới
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-xs text-slate-500">Đang tải danh sách dự án...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-lg mx-auto mt-8">
            <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center text-slate-700 mx-auto mb-4 text-xl">
              📝
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Chưa có dự án nào</h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Bắt đầu bài nghiên cứu đầu tiên của bạn. AI Coach sẽ hỗ trợ bạn xây dựng đề cương, dàn ý chi tiết và tra cứu tài liệu học thuật.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-md text-xs font-medium transition-colors"
            >
              + Tạo dự án đầu tiên
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                onClick={() => router.push(`/workspace?projectId=${proj.id}`)}
                className="bg-white border border-slate-200 rounded-lg p-5 hover:border-slate-300 transition-colors cursor-pointer relative group flex flex-col justify-between shadow-none"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    {getDocTypeBadge(proj.document_type)}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={(e) => handleEditProjectTopic(proj, e)}
                        title="Đổi tên đề tài"
                        className="text-slate-400 hover:text-slate-900 p-1 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteProject(proj.id, e)}
                        title="Xóa dự án"
                        className="text-slate-400 hover:text-red-600 p-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-semibold text-slate-900 text-sm mb-2 leading-snug line-clamp-2">
                    {proj.topic}
                  </h3>
                  {proj.field && (
                    <p className="text-xs text-slate-500 font-medium mb-3">
                      Ngành: {proj.field}
                    </p>
                  )}
                </div>

                <div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 mb-2.5 mt-4">
                    <div
                      className={`h-1.5 rounded-full ${
                        proj.status === "completed" ? "bg-emerald-600 w-full" : "bg-slate-900 w-1/3"
                      }`}
                    ></div>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>{proj.status === "completed" ? "Hoàn thành" : "Bước 1: Dàn ý"}</span>
                    <span>{new Date(proj.created_at).toLocaleDateString("vi-VN")}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal Tạo Dự Án Mới */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 border border-slate-200 shadow-none">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Tạo dự án nghiên cứu mới</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-lg p-1"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên đề tài nghiên cứu <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Nghiên cứu ứng dụng Blockchain trong Truy xuất nguồn gốc nông sản"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-xs outline-none focus:border-slate-900 text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Loại bài viết</label>
                  <select
                    value={documentType}
                    onChange={(e) => setDocumentType(e.target.value as "tieu_luan" | "khoa_luan" | "luan_van")}
                    className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-xs outline-none focus:border-slate-900 text-slate-800 bg-white"
                  >
                    <option value="tieu_luan">Tiểu luận (15-25 trang)</option>
                    <option value="khoa_luan">Khóa luận tốt nghiệp (40-60 trang)</option>
                    <option value="luan_van">Luận văn thạc sĩ (70-100 trang)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Chuẩn trích dẫn</label>
                  <select
                    value={citationStyle}
                    onChange={(e) => setCitationStyle(e.target.value as "apa7" | "ieee" | "bgddt")}
                    className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-xs outline-none focus:border-slate-900 text-slate-800 bg-white"
                  >
                    <option value="apa7">APA 7th Edition</option>
                    <option value="ieee">IEEE Standard</option>
                    <option value="bgddt">Bộ GD & ĐT Việt Nam</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Chuyên ngành / Lĩnh vực</label>
                  <input
                    type="text"
                    placeholder="VD: CNTT, Quản trị kinh doanh..."
                    value={field}
                    onChange={(e) => setField(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs outline-none focus:border-slate-900 text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trường đại học</label>
                  <input
                    type="text"
                    placeholder="VD: ĐH Sư Phạm, ĐH Bách Khoa..."
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-xs outline-none focus:border-slate-900 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Yêu cầu bổ sung của giảng viên (nếu có)</label>
                <textarea
                  rows={2}
                  placeholder="VD: Phải có chương khảo sát thực trạng năm 2024-2025..."
                  value={additionalRequirements}
                  onChange={(e) => setAdditionalRequirements(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-xs outline-none focus:border-slate-900 text-slate-900 resize-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 text-xs font-medium rounded-md shadow-none transition flex items-center"
                >
                  {creating ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5"></div>
                      Đang khởi tạo...
                    </>
                  ) : (
                    "Bắt đầu dự án"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
