'use client';
import Link from 'next/link';
import { Toaster } from 'react-hot-toast';

export default function LandingPage() {
  return (
    <div className="bg-white text-slate-900 antialiased overflow-x-hidden min-h-screen md:h-screen md:overflow-hidden flex flex-col">
      <Toaster position="bottom-right" reverseOrder={false} />

      {/* Navbar */}
      <nav className="shrink-0 w-full z-50 bg-white/90 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center h-16">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 bg-slate-900 rounded-md flex items-center justify-center text-white">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path>
              </svg>
            </div>
            <span className="font-semibold text-lg text-slate-900 tracking-tight">Agentic Writer</span>
          </div>
          <div className="hidden md:flex space-x-8 text-sm font-medium text-slate-600">
            <Link href="#" className="hover:text-slate-900 transition-colors">Tính năng</Link>
            <Link href="#" className="hover:text-slate-900 transition-colors">Tài liệu hướng dẫn</Link>
          </div>

          <div className="flex items-center space-x-3">
            <Link href="/auth/signin" className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors px-3 py-1.5">
              Đăng nhập
            </Link>
            <Link href="/auth/signup" className="bg-slate-900 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-slate-800 transition-colors">
              Bắt đầu miễn phí
            </Link>
          </div>
        </div>
      </nav>

      {/* Single-screen Main Content */}
      <main className="flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 gap-8 min-h-0">
        {/* Hero Section */}
        <section className="flex flex-col items-center text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-tight mb-4 max-w-4xl">
            Nghiên cứu khoa học chuẩn mực với{' '}
            <span className="text-slate-900 underline decoration-slate-300 decoration-2 underline-offset-8">
              AI Academic Coach
            </span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mb-6 max-w-2xl leading-relaxed">
            Đồng hành và hướng dẫn bạn trong từng giai đoạn: Lập dàn ý chuẩn mực, tra cứu tài liệu học thuật thực chứng và chuẩn hóa trích dẫn theo thể thức quốc tế.
          </p>

          <Link
            href="/dashboard"
            className="bg-slate-900 text-white px-6 py-2.5 rounded-md text-sm font-medium hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2"
          >
            <span>Bắt đầu nghiên cứu ngay</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
        </section>

        {/* Compact 3-Agent Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors">
            <div className="w-7 h-7 rounded-md bg-slate-100 flex items-center justify-center text-slate-700 text-xs font-bold mb-2.5">
              01
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Outline Agent</h3>
            <p className="text-slate-600 text-xs leading-relaxed">
              Tự động sinh dàn ý chuẩn hóa theo thể thức và yêu cầu của từng cơ sở đào tạo đại học.
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors">
            <div className="w-7 h-7 rounded-md bg-slate-100 flex items-center justify-center text-slate-700 text-xs font-bold mb-2.5">
              02
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Literature Agent</h3>
            <p className="text-slate-600 text-xs leading-relaxed">
              Tra cứu và lập danh mục bài báo khoa học từ các cơ sở dữ liệu học thuật quốc tế (Semantic Scholar, arXiv, OpenAlex).
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors">
            <div className="w-7 h-7 rounded-md bg-slate-100 flex items-center justify-center text-slate-700 text-xs font-bold mb-2.5">
              03
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Citation Agent</h3>
            <p className="text-slate-600 text-xs leading-relaxed">
              Định dạng trích dẫn trong bài và danh mục tài liệu tham khảo theo đúng chuẩn APA 7 hoặc IEEE.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="shrink-0 border-t border-slate-200 bg-slate-50 py-3 px-4 text-center text-xs text-slate-500">
        <p>© 2026 AI Academic Writing Coach. Phát triển theo triết lý Tối giản & Tập trung Học thuật.</p>
      </footer>
    </div>
  );
}
