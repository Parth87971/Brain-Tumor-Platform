import React, { useState } from 'react';
import { useEffect } from 'react';
import { Plus, Search, Eye } from 'lucide-react';
import { DoctorSidebar } from '../components/DoctorSidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { useApp } from '../context/AppContext';
import { format } from 'date-fns';
import { toast } from 'sonner';

export function PatientsPage() {
  const { user, patients, addPatient, scans, fetchPatients } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // New patient form
  const [newPatient, setNewPatient] = useState({
    name: '',
    age: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    notes: ''
  });

  // Guard: if user is missing or user.id is undefined, show session expired
  if (!user || !user.id) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xl text-red-600">
        Session expired. Please login again.
      </div>
    );
  }

  useEffect(() => {
    if (user && user.id) {
      fetchPatients(user.id);
    }
  }, [user]);

  const filteredPatients = patients.filter(patient =>
    patient.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getPatientScanCount = (patientId: string) => {
    return scans.filter(scan => scan.patientId === patientId).length;
  };

  const getLastScanDate = (patientId: string) => {
    const patientScans = scans.filter(scan => scan.patientId === patientId);
    if (patientScans.length === 0) return null;
    return patientScans.sort((a, b) => b.date.getTime() - a.date.getTime())[0].date;
  };

  const handleAddPatient = async () => {
    if (!newPatient.name || !newPatient.age) {
      toast.error('Please fill in required fields');
      return;
    }
    // Send doctor_id from logged-in user
    console.log('Creating patient with doctor_id:', user.id, 'user:', user);
    try {
      const res = await fetch('http://localhost:5000/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPatient.name,
          age: parseInt(newPatient.age),
          gender: newPatient.gender,
          notes: newPatient.notes,
          doctor_id: user.id
        })
      });
      if (!res.ok) throw new Error('Failed to create patient');
      toast.success('Patient added successfully');
      setIsDialogOpen(false);
      setNewPatient({ name: '', age: '', gender: 'Male', notes: '' });
      // refetch patients for this doctor
      fetchPatients(user.id);
    } catch (err) {
      toast.error('Error creating patient');
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-50">
      <DoctorSidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2 text-slate-900">Patient Management</h1>
            <p className="text-gray-600">View and manage your patient records</p>
          </div>
          
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="size-4 mr-2" />
                Add New Patient
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add New Patient</DialogTitle>
                <DialogDescription>
                  Enter patient information to create a new record
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="patientName">Patient Name *</Label>
                  <Input
                    id="patientName"
                    placeholder="John Doe"
                    value={newPatient.name}
                    onChange={(e) => setNewPatient({ ...newPatient, name: e.target.value })}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="age">Age *</Label>
                    <Input
                      id="age"
                      type="number"
                      placeholder="45"
                      value={newPatient.age}
                      onChange={(e) => setNewPatient({ ...newPatient, age: e.target.value })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={newPatient.gender}
                      onValueChange={(value: 'Male' | 'Female' | 'Other') => 
                        setNewPatient({ ...newPatient, gender: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Additional notes..."
                    value={newPatient.notes}
                    onChange={(e) => setNewPatient({ ...newPatient, notes: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                  onClick={handleAddPatient}
                >
                  Add Patient
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-3 size-4 text-gray-400" />
            <Input
              placeholder="Search patients by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Patients List */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle>All Patients</CardTitle>
            <CardDescription>
              {filteredPatients.length} patient{filteredPatients.length !== 1 ? 's' : ''} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredPatients.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <p>No patients found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPatients.map((patient) => {
                  const scanCount = getPatientScanCount(patient.id);
                  const lastScan = getLastScanDate(patient.id);
                  
                  return (
                    <div
                      key={patient.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex-1 grid grid-cols-4 gap-4">
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Patient Name</p>
                          <p className="font-medium text-slate-900">{patient.name}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Age / Gender</p>
                          <p className="text-slate-900">{patient.age} / {patient.gender}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Total Scans</p>
                          <p className="font-mono text-slate-900">{scanCount}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Last Scan</p>
                          <p className="text-slate-900">
                            {lastScan ? format(lastScan, 'MMM dd, yyyy') : 'No scans'}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-4"
                      >
                        <Eye className="size-4 mr-2" />
                        View Profile
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
