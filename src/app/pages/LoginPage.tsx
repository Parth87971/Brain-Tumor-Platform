import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { Brain, Mail, Lock, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';
import { useApp } from '../context/AppContext';
import ImageWithFallback from '../components/ImageWithFallback';
import { toast } from 'sonner';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login, fetchPatients } = useApp();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please fill in all fields');
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('http://localhost:5000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      // Store user in context
      login({ id: data.id, name: data.name, email: data.email, role: data.role });
      // If doctor, fetch patients
      if (data.role === 'Doctor' && fetchPatients) {
        fetchPatients(String(data.id));
      }
      toast.success('Login successful');
      navigate(data.role === 'Doctor' ? '/doctor' : '/patient');
    } catch (err: any) {
      toast.error(err.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid md:grid-cols-2 gap-8 items-center">
        {/* Left Side - Branding */}
        <div className="hidden md:flex flex-col justify-center space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-xl">
              <Brain className="size-10 text-white" />
            </div>
            <div>
              <h1 className="text-3xl text-slate-900">NeuroVision</h1>
              <p className="text-slate-600">Brain Tumor Analysis Platform</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <h2 className="text-2xl text-slate-900">
              AI-Powered Medical Diagnosis
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Advanced machine learning technology for accurate brain tumor detection 
              and analysis. Trusted by healthcare professionals worldwide.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <ImageWithFallback
              src="https://images.unsplash.com/photo-1559757175-5700dde675bc?w=800&q=80"
              alt="Medical brain scan"
              className="w-full h-64 object-cover rounded-lg"
            />
          </div>
        </div>

        {/* Right Side - Login Form */}
        <Card className="border-gray-200 shadow-xl">
          <CardHeader className="space-y-2">
            <div className="md:hidden flex items-center gap-2 mb-4">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Brain className="size-6 text-white" />
              </div>
              <h1 className="text-xl text-slate-900">NeuroVision</h1>
            </div>
            <CardTitle className="text-2xl">Welcome Back</CardTitle>
            <CardDescription>
              Sign in to access your medical dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 size-4 text-gray-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="doctor@hospital.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 size-4 text-gray-400" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full bg-blue-600 hover:bg-blue-700"
                disabled={isLoading}
              >
                {isLoading ? (
                  'Signing in...'
                ) : (
                  <>
                    Login Securely
                    <ArrowRight className="ml-2 size-4" />
                  </>
                )}
              </Button>

              <p className="text-sm text-gray-600 text-center pt-4">
                Don't have an account?{' '}
                <Link to="/register" className="text-blue-600 hover:underline">
                  Register here
                </Link>
              </p>

              <div className="pt-4 border-t border-gray-200">
                <p className="text-xs text-gray-500 text-center">
                  <strong>Tip:</strong> 
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}