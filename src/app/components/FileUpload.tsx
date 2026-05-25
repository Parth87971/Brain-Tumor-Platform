import React, { useState, useRef, DragEvent } from 'react';
import { Upload, FileImage, X } from 'lucide-react';
import { Card, CardContent } from './ui/card';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  selectedFile?: File | null;
  onClear?: () => void;
}

export function FileUpload({ onFileSelect, selectedFile, onClear }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFileSelect(files[0]);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  if (selectedFile) {
    return (
      <Card className="border-2 border-blue-200 bg-blue-50">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <FileImage className="size-6 text-blue-600" />
              </div>
              <div>
                <p className="font-medium text-blue-900">{selectedFile.name}</p>
                <p className="text-sm text-blue-600">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            </div>
            {onClear && (
              <button
                onClick={onClear}
                className="p-2 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <X className="size-5 text-blue-600" />
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.dcm,.nii"
        onChange={handleFileInput}
        className="hidden"
      />
      <Card
        className={`border-2 border-dashed cursor-pointer transition-all ${
          isDragging
            ? 'border-blue-500 bg-blue-50'
            : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <CardContent className="p-12">
          <div className="flex flex-col items-center text-center">
            <div className="p-4 bg-gray-100 rounded-full mb-4">
              <Upload className="size-8 text-gray-600" />
            </div>
            <h3 className="mb-2 text-gray-900">
              Drop MRI scan here or click to browse
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Drag and drop your MRI scan file
            </p>
            <p className="text-xs text-gray-500">
              Supported formats: JPG, PNG, DICOM (.dcm), NIfTI (.nii)
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}