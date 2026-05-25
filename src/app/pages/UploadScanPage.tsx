import React from 'react';
import { Upload as UploadIcon, Loader2 } from 'lucide-react';
import { DoctorSidebar } from '../components/DoctorSidebar';
import { FileUpload } from '../components/FileUpload';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Progress } from '../components/ui/progress';
import { useApp } from '../context/AppContext';
import { toast } from 'sonner';

export default function UploadScanPage() {
  const { user } = useApp();

  type AnalysisResponse = {
    scan_id?: number;
    tumor_detected: boolean;
    confidence: number;
    detection_error?: string | null;
    classification?: {
      tumor_type?: string;
      confidence?: number;
      probabilities?: Record<string, number>;
      error?: string;
    } | null;
    segmentation?: {
      mask_path?: string | null;
      overlay_path?: string | null;
      tumor_volume?: number | null;
      mask_url?: string | null;
      overlay_url?: string | null;
      warning?: string;
      error?: string;
    } | null;
    brain_focus?: {
      enabled?: boolean;
      mask_path?: string | null;
      mask_url?: string | null;
      coverage?: number | null;
      error?: string | null;
    } | null;
    model_status?: {
      tensorflow_available: boolean;
      model_1_detection: boolean;
      model_2_classification: boolean;
      model_3_segmentation: boolean;
    };
  };

  const [patients, setPatients] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedPatient, setSelectedPatient] = React.useState<string>('');
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [result, setResult] = React.useState<AnalysisResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    console.log('UploadScanPage user:', user);
    setLoading(true);
    fetch(`http://localhost:5000/api/patients?doctor_id=${user.id}`)
      .then(res => res.json())
      .then(data => {
        setPatients(data);
        console.log('Fetched patients:', data);
      })
      .catch(err => {
        setPatients([]);
        console.error('Error fetching patients:', err);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
  };

  const handleRunAnalysis = async () => {
    setError(null);
    setResult(null);
    if (!user) {
      toast.error('You must be logged in to analyze scans');
      return;
    }
    if (!selectedPatient) {
      toast.error('Please select a patient');
      return;
    }
    if (!selectedFile) {
      toast.error('Please upload an MRI scan');
      return;
    }
    setIsAnalyzing(true);
    setProgress(0);
    try {
      // Progress simulation (optional, for UI feedback)
      let prog = 0;
      const interval = setInterval(() => {
        prog += 10;
        setProgress(Math.min(prog, 98));
      }, 300);

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('user_id', String(user.id));
      formData.append('patient_id', String(selectedPatient));
      formData.append('include_brain_mask', 'true');
      const response = await fetch('http://localhost:5000/api/detect', {
        method: 'POST',
        body: formData,
      });
      clearInterval(interval);
      setProgress(100);
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to analyze image');
      }
      const data: AnalysisResponse = await response.json();
      setResult(data);
      toast.success('Analysis completed successfully');
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      toast.error(err.message || 'An error occurred');
    } finally {
      setIsAnalyzing(false);
      setProgress(100);
    }
  };

  // Loading and empty state logic
  if (!user || !user.id) {
    return <div className="flex min-h-screen items-center justify-center text-xl text-red-600">Session expired. Please login again.</div>;
  }
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xl">Loading patients...</div>
    );
  }
  if (!patients || patients.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xl">No patients found for this doctor</div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <DoctorSidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl mb-2 text-slate-900">Upload MRI Scan</h1>
            <p className="text-gray-600">
              Upload and analyze brain MRI scans using AI tumor detection
            </p>
          </div>
          <Card className="border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle>New Scan Analysis</CardTitle>
              <CardDescription>
                Select a patient and upload their MRI scan for AI analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Patient Selection */}
              <div className="space-y-2">
                <Label htmlFor="patient">Select Patient *</Label>
                <Select value={selectedPatient} onValueChange={setSelectedPatient}>
                  <SelectTrigger id="patient">
                    <SelectValue placeholder="Choose a patient..." />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((patient) => (
                      <SelectItem key={patient.id} value={patient.id}>
                        {patient.name} ({patient.age}y, {patient.gender})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {/* File Upload */}
              <div className="space-y-2">
                <Label>MRI Scan Upload *</Label>
                <FileUpload
                  onFileSelect={handleFileSelect}
                  selectedFile={selectedFile}
                  onClear={handleClearFile}
                />
              </div>
              {/* Analysis Progress */}
              {isAnalyzing && (
                <div className="space-y-3 p-6 bg-blue-50 border-2 border-blue-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Loader2 className="size-5 text-blue-600 animate-spin" />
                    <div className="flex-1">
                      <p className="font-medium text-blue-900">
                        AI Model Analyzing MRI Scan...
                      </p>
                      <p className="text-sm text-blue-600">
                        This may take a few moments. Please don't close this page.
                      </p>
                    </div>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <p className="text-sm text-blue-600 text-center font-mono">
                    {progress}% Complete
                  </p>
                </div>
              )}
              {/* Action Button */}
              <Button
                onClick={handleRunAnalysis}
                disabled={!selectedPatient || !selectedFile || isAnalyzing}
                className="w-full bg-blue-600 hover:bg-blue-700"
                size="lg"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="size-5 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <UploadIcon className="size-5 mr-2" />
                    Run AI Tumor Detection
                  </>
                )}
              </Button>
              {/* Result Display */}
              {result && (
                <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg space-y-4">
                  <div>
                    <p className="text-lg font-semibold text-green-900 mb-2">
                      Tumor Detected: {result.tumor_detected ? 'Yes' : 'No'}
                    </p>
                    <p className="text-md text-green-800">
                      Detection Confidence: {(result.confidence * 100).toFixed(1)}%
                    </p>
                    {result.detection_error && (
                      <div className="mt-2 p-2 rounded bg-red-50 border border-red-200">
                        <p className="text-xs text-red-800">
                          <strong>Detection Error:</strong> {result.detection_error}
                        </p>
                      </div>
                    )}
                  </div>

                  {result.model_status && (
                    <div className="p-3 rounded-md bg-white border border-green-200">
                      <p className="font-semibold text-slate-900">Model Status</p>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                        <div>TensorFlow: {result.model_status.tensorflow_available ? 'available' : 'missing'}</div>
                        <div>Model 1: {result.model_status.model_1_detection ? 'loaded' : 'not loaded'}</div>
                        <div>Model 2: {result.model_status.model_2_classification ? 'loaded' : 'not loaded'}</div>
                        <div>Model 3: {result.model_status.model_3_segmentation ? 'loaded' : 'not loaded'}</div>
                      </div>
                    </div>
                  )}

                  {result.classification && (
                    <div className="p-3 rounded-md bg-white border border-green-200">
                      <p className="font-semibold text-slate-900">Tumor Classification</p>
                      <p className="text-sm text-slate-700">
                        Type: <span className="font-medium uppercase">{result.classification.tumor_type || 'unknown'}</span>
                      </p>
                      <p className="text-sm text-slate-700">
                        Confidence: {(((result.classification.confidence || 0) as number) * 100).toFixed(1)}%
                      </p>
                      {result.classification.error && (
                        <div className="mt-2 p-2 rounded bg-red-50 border border-red-200">
                          <p className="text-xs text-red-800">
                            <strong>Error:</strong> {result.classification.error}
                          </p>
                        </div>
                      )}
                      {result.classification.probabilities && (
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Object.entries(result.classification.probabilities).map(([label, value]) => (
                            <div key={label} className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2 py-1">
                              <span className="font-medium uppercase">{label}</span>: {(value * 100).toFixed(1)}%
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {result.segmentation && (
                    <div className="p-3 rounded-md bg-white border border-green-200 space-y-3">
                      <p className="font-semibold text-slate-900">Tumor Segmentation</p>
                      {result.segmentation.tumor_volume !== undefined && result.segmentation.tumor_volume !== null && (
                        <p className="text-sm text-slate-700">
                          Tumor Volume: {Number(result.segmentation.tumor_volume || 0).toFixed(2)} pixels
                        </p>
                      )}

                      {result.segmentation.warning && (
                        <div className="p-2 rounded bg-yellow-50 border border-yellow-200">
                          <p className="text-xs text-yellow-800">
                            <strong>Note:</strong> {result.segmentation.warning}
                          </p>
                        </div>
                      )}

                      {result.segmentation.error && (
                        <div className="p-2 rounded bg-red-50 border border-red-200">
                          <p className="text-xs text-red-800">
                            <strong>Error:</strong> {result.segmentation.error}
                          </p>
                        </div>
                      )}

                      {result.segmentation.overlay_url && result.segmentation.mask_url && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <p className="text-xs text-slate-600 mb-1">Overlay</p>
                            <img
                              src={`http://localhost:5000${result.segmentation.overlay_url}`}
                              alt="Segmentation overlay"
                              className="w-full rounded-md border border-slate-200 object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iI2VmZWZlZiIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTQiIGZpbGw9IiM2YjcyODAiPkltYWdlIG5vdCBhdmFpbGFibGU8L3RleHQ+PC9zdmc+';
                              }}
                            />
                          </div>

                          <div>
                            <p className="text-xs text-slate-600 mb-1">Mask</p>
                            <img
                              src={`http://localhost:5000${result.segmentation.mask_url}`}
                              alt="Segmentation mask"
                              className="w-full rounded-md border border-slate-200 object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjQwMCIgZmlsbD0iI2VmZWZlZiIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTQiIGZpbGw9IiM2YjcyODAiPkltYWdlIG5vdCBhdmFpbGFibGU8L3RleHQ+PC9zdmc+';
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {(!result.segmentation.overlay_url || !result.segmentation.mask_url) && !result.segmentation.warning && !result.segmentation.error && (
                        <div className="text-sm text-slate-600 italic">
                          Segmentation images not available for this scan.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Brain focus display removed per UX change: brain-focus is not shown in results */}
                </div>
              )}
              {error && (
                <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-800 font-medium">{error}</p>
                </div>
              )}
              {/* Info Box */}
              <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>Note:</strong> The AI model will analyze the uploaded MRI scan
                  for potential brain tumor detection. Results include confidence scores
                  and preliminary diagnosis. Always consult with qualified medical
                  professionals for final diagnosis.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}