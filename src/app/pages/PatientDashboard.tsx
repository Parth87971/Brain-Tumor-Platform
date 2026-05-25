import React from 'react';
import { Brain, LogOut, Activity, Calendar } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { useApp } from '../context/AppContext';
import { format } from 'date-fns';

export function PatientDashboard() {
  const { user, scans, logout } = useApp();

  // For patient view, show only their scans (mock: show all for demo)
  const patientScans = scans
    .filter(scan => scan.patientId === 'p1') // Mock: using first patient
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navigation */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Brain className="size-6 text-white" />
              </div>
              <div>
                <h1 className="font-semibold text-slate-900">NeuroVision</h1>
                <p className="text-xs text-gray-600">Patient Portal</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Logged in as</p>
                <p className="font-medium text-slate-900">{user?.name}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={logout}
                className="border-gray-300"
              >
                <LogOut className="size-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl mb-2 text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="text-gray-600">
            View your MRI scan results and analysis history
          </p>
        </div>

        {/* Info Card */}
        <Card className="mb-6 bg-blue-50 border-blue-200">
          <CardContent className="p-6">
            <div className="flex gap-3">
              <Activity className="size-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-blue-900 mb-1">
                  Read-Only Access
                </p>
                <p className="text-sm text-blue-700">
                  You can view your scan results and history. For new scans or questions
                  about your results, please contact your healthcare provider.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scans List */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle>Your Scan History</CardTitle>
            <CardDescription>
              All your MRI scans and AI analysis results
            </CardDescription>
          </CardHeader>
          <CardContent>
            {patientScans.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Calendar className="size-12 mx-auto mb-3 opacity-50" />
                <p className="mb-2">No scans available</p>
                <p className="text-sm">
                  Contact your doctor to schedule an MRI scan
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {patientScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <StatusBadge status={scan.result} />
                          <span className="text-sm text-gray-600">
                            {format(scan.date, 'MMMM dd, yyyy')}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">
                          Scan performed on {format(scan.date, 'EEEE')} at{' '}
                          {format(scan.date, 'HH:mm')}
                        </p>
                      </div>
                    </div>

                    {/* Confidence Score */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">AI Confidence Score</span>
                        <span className="font-mono text-slate-900">
                          {scan.confidence}%
                        </span>
                      </div>
                      <Progress value={scan.confidence} className="h-2" />
                    </div>

                    {/* Result Details */}
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-700">
                        {scan.result === 'No Tumor Detected' ? (
                          <>
                            <strong>Good News:</strong> The AI analysis did not detect
                            any signs of brain tumors in this scan. Please consult with
                            your doctor for a complete evaluation.
                          </>
                        ) : (
                          <>
                            <strong>Important:</strong> The AI analysis has detected
                            potential abnormalities. Please schedule an appointment with
                            your healthcare provider for further evaluation and discussion
                            of next steps.
                          </>
                        )}
                      </p>
                    </div>

                    {/* MRI Preview (if available) */}
                    {scan.imageData && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <p className="text-sm text-gray-600 mb-2">MRI Scan</p>
                        <img
                          src={scan.imageData}
                          alt="MRI Scan"
                          className="w-32 h-32 object-cover rounded-lg border border-gray-200"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-sm text-amber-900">
            <strong>Medical Disclaimer:</strong> These AI-generated results are for
            preliminary analysis only and should not replace professional medical advice,
            diagnosis, or treatment. Always consult with qualified healthcare
            professionals for final diagnosis and treatment decisions.
          </p>
        </div>
      </main>
    </div>
  );
}