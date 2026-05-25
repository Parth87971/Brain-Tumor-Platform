import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  notes?: string;
  createdAt: Date;
}

export interface Scan {
  id: string;
  patientId: string;
  patientName: string;
  date: Date;
  result: 'Tumor Detected' | 'No Tumor Detected';
  confidence: number;
  imageData?: string;
  tumorType?: string; // For future use
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'Doctor' | 'Patient';
}

interface AppContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  patients: Patient[];
  fetchPatients: (doctorId: string) => Promise<void>;
  addPatient: (patient: Omit<Patient, 'id' | 'createdAt'>) => void;
  scans: Scan[];
  addScan: (scan: Omit<Scan, 'id'>) => void;
  login: (user: User) => void;
  register: (user: User) => void;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);


export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() => {
    const stored = localStorage.getItem('user');
    return stored ? JSON.parse(stored) : null;
  });
  const [patients, setPatients] = useState<Patient[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);

  // Save user to localStorage on login/register
  const setUser = (user: User | null) => {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
    }
    setUserState(user);
  };

  const login = (user: User) => {
    setUser(user);
  };

  const register = (user: User) => {
    setUser(user);
  };

  const logout = () => {
    setUser(null);
  };

  const addPatient = (patient: Omit<Patient, 'id' | 'createdAt'>) => {
    const newPatient: Patient = {
      ...patient,
      id: 'p' + Date.now(),
      createdAt: new Date()
    };
    setPatients([...patients, newPatient]);
  };

  const fetchPatients = async (doctorId: string) => {
    try {
      const res = await fetch(`http://localhost:5000/api/patients?doctor_id=${doctorId}`);
      if (!res.ok) throw new Error('Failed to fetch patients');
      const data = await res.json();
      setPatients(data.map((p: any) => ({ ...p, id: String(p.id), createdAt: new Date() })));
    } catch (err) {
      setPatients([]);
    }
  };

  useEffect(() => {
    if (user && user.role === 'Doctor') {
      fetchPatients(String(user.id));
    }
  }, [user]);

  const addScan = (scan: Omit<Scan, 'id'>) => {
    const newScan: Scan = {
      ...scan,
      id: 's' + Date.now()
    };
    setScans([newScan, ...scans]);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        patients,
        fetchPatients,
        addPatient,
        scans,
        addScan,
        login,
        register,
        logout
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}