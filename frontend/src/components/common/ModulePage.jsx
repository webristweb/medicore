import { Layers } from 'lucide-react';

export default function ModulePage({ title, description }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">{title}</h1>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-12 text-center shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto mb-4">
          <Layers className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#0F172A]">{title} Module Ready</h2>
        <p className="text-sm text-slate-500 mt-1">
          This route is connected to the MediCore sidebar. Backend API and CRUD forms will be added next.
        </p>
      </div>
    </div>
  );
}
