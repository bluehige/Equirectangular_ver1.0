"use client";

import { useState, useRef } from "react";

export default function ImageUploader({ onImageSelect, disabled, label }) {
    const [preview, setPreview] = useState(null);
    const [fileName, setFileName] = useState("");
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef(null);

    const processFile = (file) => {
        if (!file || !file.type.startsWith("image/")) return;

        setFileName(file.name);
        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            setPreview(dataUrl);
            onImageSelect(dataUrl);
        };
        reader.readAsDataURL(file);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        processFile(file);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (disabled) return;
        const file = e.dataTransfer.files[0];
        processFile(file);
    };

    const handleClear = () => {
        setPreview(null);
        setFileName("");
        onImageSelect(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    return (
        <div className="image-uploader">
            {!preview ? (
                <div
                    className={`upload-dropzone ${isDragging ? "dragging" : ""} ${disabled ? "disabled" : ""}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => !disabled && fileInputRef.current?.click()}
                >
                    <div className="dropzone-content">
                        <span className="dropzone-icon">🖼️</span>
                        <p className="dropzone-text">
                            {label || "참고 이미지를 업로드하세요"}
                        </p>
                        <p className="dropzone-hint">
                            클릭하거나 이미지를 여기에 드래그하세요
                        </p>
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        disabled={disabled}
                        className="file-input-hidden"
                    />
                </div>
            ) : (
                <div className="upload-preview">
                    <div className="preview-image-wrapper">
                        <img src={preview} alt="업로드된 참고 이미지" />
                    </div>
                    <div className="preview-info">
                        <span className="preview-filename" title={fileName}>
                            📎 {fileName}
                        </span>
                        <button
                            type="button"
                            className="btn-clear-upload"
                            onClick={handleClear}
                            disabled={disabled}
                        >
                            ✕ 제거
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
