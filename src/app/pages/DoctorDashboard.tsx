import React from 'react';
import { Users, Activity, CheckCircle, AlertCircle } from 'lucide-react';
import { DoctorSidebar } from '../components/DoctorSidebar';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { useApp } from '../context/AppContext';
import { format } from 'date-fns';

export function DoctorDashboard() {
  const { user, patients, scans } = useApp();

  const totalPatients = patients.length;
  const totalScans = scans.length;
  const tumorDetected = scans.filter(s => s.result === 'Tumor Detected').length;
  const healthyCases = scans.filter(s => s.result === 'No Tumor Detected').length;

  // Get recent activity (last 5 scans)
  const recentScans = [...scans]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 5);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <DoctorSidebar />
      
      <main className="flex-1 ml-64 p-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl mb-2 text-slate-900">
            Welcome back, {user?.name}
          </h1>
          <p className="text-gray-600">
            Here's what's happening with your patients today.
          </p>
        </div>

        {/* Statistics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Patients"
            value={totalPatients}
            icon={Users}
            iconColor="text-blue-600"
            iconBg="bg-blue-50"
          />
          <StatCard
            title="Total Scans"
            value={totalScans}
            icon={Activity}
            iconColor="text-purple-600"
            iconBg="bg-purple-50"
          />
          <StatCard
            title="Tumor Detected"
            value={tumorDetected}
            icon={AlertCircle}
            iconColor="text-red-600"
            iconBg="bg-red-50"
          />
          <StatCard
            title="Healthy Cases"
            value={healthyCases}
            icon={CheckCircle}
            iconColor="text-emerald-600"
            iconBg="bg-emerald-50"
          />
        </div>

        {/* Recent Activity */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest MRI scan results and analyses</CardDescription>
          </CardHeader>
          <CardContent>
            {recentScans.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Activity className="size-12 mx-auto mb-3 opacity-50" />
                <p>No recent scans available</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-slate-900">{scan.patientName}</p>
                      <p className="text-sm text-gray-600">
                        {format(scan.date, 'MMM dd, yyyy • HH:mm')}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm text-gray-600 mb-1">Confidence</p>
                        <p className="font-mono text-slate-900">{scan.confidence}%</p>
                      </div>
                      <StatusBadge status={scan.result} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
