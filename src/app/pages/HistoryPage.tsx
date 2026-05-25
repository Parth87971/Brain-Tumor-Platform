
import React from 'react';
import { Search, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { DoctorSidebar } from '../components/DoctorSidebar';
import { useApp } from '../context/AppContext';
import { Input } from '../components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Progress } from '../components/ui/progress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';

export default function HistoryPage() {
  const { user } = useApp();
  const [scans, setScans] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterResult, setFilterResult] = React.useState<string>('all');

  React.useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);
    fetch(`http://localhost:5000/api/history?user_id=${user.id}&role=${encodeURIComponent(user.role)}`)
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch history');
        return res.json();
      })
      .then(data => setScans(data))
      .catch(err => setError(err.message || 'Error'))
      .finally(() => setLoading(false));
  }, [user]);

  const filteredScans = scans
    .filter(scan => {
      const matchesResult = filterResult === 'all' ||
        (filterResult === 'tumor' && !!scan.tumor_detected) ||
        (filterResult === 'healthy' && !scan.tumor_detected);

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch = !query || String(scan.id).includes(query) || String(scan.patient_id || '').includes(query);

      return matchesResult && matchesSearch;
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div className="flex min-h-screen bg-gray-50">
      <DoctorSidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl mb-2 text-slate-900">Scan History</h1>
          <p className="text-gray-600">
            Complete timeline of all MRI scans and analysis results
          </p>
        </div>
        <div className="mb-6 flex gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-3 size-4 text-gray-400" />
            <Input
              placeholder="Search by patient name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filterResult} onValueChange={setFilterResult}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Results</SelectItem>
              <SelectItem value="tumor">Tumor Detected</SelectItem>
              <SelectItem value="healthy">No Tumor</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {/* History List */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle>Analysis History</CardTitle>
            <CardDescription>
              {filteredScans.length} scan{filteredScans.length !== 1 ? 's' : ''} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12 text-gray-500">Loading...</div>
            ) : error ? (
              <div className="text-center py-12 text-red-500">{error}</div>
            ) : filteredScans.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Calendar className="size-12 mx-auto mb-3 opacity-50" />
                <p>No scans found</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredScans.map((scan, index) => (
                  <div
                    key={scan.id}
                    className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-medium text-slate-900">
                            Scan #{scan.id}
                          </h3>
                          <span className={scan.tumor_detected ? 'bg-red-100 text-red-700 px-2 py-1 rounded' : 'bg-emerald-100 text-emerald-700 px-2 py-1 rounded'}>
                            {scan.tumor_detected ? 'Tumor Detected' : 'No Tumor Detected'}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-600">
                          <div className="flex items-center gap-1">
                            <Calendar className="size-4" />
                            {scan.timestamp ? format(new Date(scan.timestamp), 'MMM dd, yyyy • HH:mm') : ''}
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Confidence Score */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">AI Confidence Score</span>
                        <span className="font-mono text-slate-900">{(scan.confidence * 100).toFixed(1)}%</span>
                      </div>
                      <Progress value={scan.confidence * 100} className="h-2" />
                    </div>
                    {/* MRI Preview (if available) */}
                    {scan.image_path && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <p className="text-sm text-gray-600 mb-2">MRI Scan Path</p>
                        <span className="text-xs font-mono text-gray-500">{scan.image_path}</span>
                      </div>
                    )}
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
