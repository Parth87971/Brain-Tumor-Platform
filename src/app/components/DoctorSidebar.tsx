import React from 'react';
import { NavLink } from 'react-router';
import { 
  LayoutDashboard, 
  Users, 
  Upload, 
  History, 
  LogOut,
  Brain
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export function DoctorSidebar() {
  const { user, logout } = useApp();

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/doctor' },
    { icon: Users, label: 'Patients', path: '/doctor/patients' },
    { icon: Upload, label: 'Upload Scan', path: '/doctor/upload' },
    { icon: History, label: 'History', path: '/doctor/history' }
  ];

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col h-screen fixed left-0 top-0">
      {/* Logo */}
      <div className="p-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg">
            <Brain className="size-6" />
          </div>
          <div>
            <h1 className="font-semibold">NeuroVision</h1>
            <p className="text-xs text-slate-400">Tumor Analysis</p>
          </div>
        </div>
      </div>

      {/* User Info */}
      <div className="px-6 py-4 border-b border-slate-800">
        <p className="text-sm text-slate-400">Logged in as</p>
        <p className="font-medium">{user?.name}</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6">
        <ul className="space-y-2">
          {navItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                end={item.path === '/doctor'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <item.icon className="size-5" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Logout */}
      <div className="p-4 border-t border-slate-800">
        <button
          onClick={logout}
          className="flex items-center gap-3 px-4 py-3 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors w-full"
        >
          <LogOut className="size-5" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}