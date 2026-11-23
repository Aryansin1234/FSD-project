import { Sidebar } from '@/components/layout/Sidebar';
import { SimulationController } from '@/components/SimulationController';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 min-h-screen overflow-y-auto">
        {children}
      </main>
      <SimulationController />
    </div>
  );
}
