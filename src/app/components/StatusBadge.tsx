import React from 'react';
import { Badge } from './ui/badge';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: 'Tumor Detected' | 'No Tumor Detected';
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const isHealthy = status === 'No Tumor Detected';
  
  return (
    <Badge 
      className={`inline-flex items-center gap-1.5 ${
        isHealthy 
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
          : 'bg-red-50 text-red-700 border-red-200'
      } ${className}`}
      variant="outline"
    >
      {isHealthy ? (
        <CheckCircle2 className="size-3.5" />
      ) : (
        <AlertCircle className="size-3.5" />
      )}
      {status}
    </Badge>
  );
}